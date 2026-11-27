import {occupation,seedOf,spokenText} from './npc-lines.js?v=82';
import {questLines,responses} from './quest-voice-bank.js?v=141';
import {escortLines} from './escort-voice-bank.js?v=143';
import {paceSpeech,speechSpeed} from './speech-tempo.js?v=145';
const bank='assets/audio/voices82/';
export function voiceProfile(n){
 const canonical={'home-girl':'girl','council-witness':'south-resident-2','council-peer':'south-resident-15'};
 const seed=seedOf(canonical[n.id]||n.id),unit=shift=>((seed>>>shift)&255)/255;
 const child=n.name==='阿梨'||occupation(n)==='child',elder=/婆|长者|魏伯/.test(n.name);
 const feminine=child||n.url==='girl'||/娘|嫂|婆|姑娘|叶蓁|苏|陶琬|玉笙|梳双髻/.test(n.name)||n.url==='merchant'&&!/王掌柜|范泉|林掌柜/.test(n.name);
 const base=child?'Yaoyao':feminine?(seed%2?'Huihui':'Yaoyao'):'Kangkang';
 const register=child?1.16:elder?.87:n.id==='smith'?.82:occupation(n)==='guard'?.91:n.id==='official'?1.06:1;
 return {base,pitch:register*(.925+unit(0)*.15),pace:(elder?.87:child?1.06:1)*(.91+unit(8)*.18),
  warmth:elder?3.2:unit(16)*4-2,presence:1150+unit(24)*1950,color:unit(9)*5-2.5};
}
export function createVoices(volume,status){
 const index=fetch(bank+'lines.json').then(r=>r.ok?r.json():null).catch(()=>null);
 const clip=new Audio();
 clip.defaultPlaybackRate=speechSpeed;
 clip.preservesPitch=true;
 function syncVolume(){clip.volume=Math.min(1,volume()*.92);if(!clip.volume)stop();}
 let ticket=0,ctx=null,playing=null,loader=null,utterance=null;
 function stop(){
  ticket++;clip.pause();clip.onended=null;clip.onerror=null;loader?.abort();loader=null;
  if(playing){const prior=playing;playing=null;prior.stop();}
  if(utterance){utterance=null;window.speechSynthesis?.cancel();}
  status('');
 }
 function system(text,profile,token){
  const synth=window.speechSynthesis;if(!synth||!window.SpeechSynthesisUtterance){status('语音暂不可用');return;}
  const u=new SpeechSynthesisUtterance(text);utterance=u;u.lang='zh-CN';
  const chinese=synth.getVoices().filter(v=>/^zh/i.test(v.lang));
  u.voice=chinese.find(v=>v.name.toLowerCase().includes(profile.base.toLowerCase()))||chinese[0]||null;
  u.rate=profile.pace*speechSpeed;u.pitch=profile.pitch;u.volume=volume();
  u.onend=()=>{if(ticket===token){utterance=null;status('');}};
  u.onerror=()=>{if(ticket===token)status('语音暂不可用');};synth.speak(u);
 }
 function recorded(path,text,token,profile){
  clip.src='assets/audio/'+path+'.mp3';
  clip.playbackRate=speechSpeed;
  clip.volume=Math.min(1,volume()*.92);
  const failed=()=>{if(token!==ticket||!clip.onerror)return;clip.onerror=null;system(text,profile,token);};
  clip.onerror=failed;
  clip.onended=()=>{if(token===ticket)status('');};
  clip.play().catch(failed);
 }
 function accept(key){
  stop();if(!responses[key]||!volume()||document.hidden)return;
  recorded('quest142/ack-'+key,responses[key],ticket,{base:'Kangkang',pitch:1,pace:1});
 }
 async function say(n,body){
  stop();if(n.prop||!volume()||document.hidden)return;
  const token=ticket,profile=voiceProfile(n),text=spokenText(body);status('正在说话');
  if(Object.hasOwn(escortLines,text)){recorded('escort143/'+escortLines[text],text,token,profile);return;}
  if(Object.hasOwn(questLines,text)){recorded('quest141/'+questLines[text],text,token,profile);return;}
  try{
   ctx??=new AudioContext();await ctx.resume();
   const files=await index;if(token!==ticket)return;
   if(files?.[text]===undefined){system(text,profile,token);return;}
   loader=new AbortController();
   const r=await fetch(bank+profile.base+files[text]+'.mp3',{signal:loader.signal});
   if(!r.ok)throw Error('voice');const buffer=await ctx.decodeAudioData(await r.arrayBuffer());if(token!==ticket)return;
   const source=ctx.createBufferSource(),low=ctx.createBiquadFilter(),mid=ctx.createBiquadFilter(),gain=ctx.createGain();
   low.type='lowshelf';low.frequency.value=350;low.gain.value=profile.warmth;
   mid.type='peaking';mid.frequency.value=profile.presence;mid.Q.value=.85;mid.gain.value=profile.color;
   gain.gain.value=.86*volume();source.playbackRate.value=profile.pitch;
   source.buffer=paceSpeech(ctx,buffer,profile.pitch,profile.pace);source.connect(low).connect(mid).connect(gain).connect(ctx.destination);
   playing=source;source.onended=()=>{source.disconnect();low.disconnect();mid.disconnect();gain.disconnect();if(playing===source){playing=null;status('');}};source.start();
  }catch{if(token===ticket)system(text,profile,token);}
 }
 return {say,stop,accept,syncVolume};
}
