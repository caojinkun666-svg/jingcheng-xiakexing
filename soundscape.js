import {paceSpeech} from './speech-tempo.js?v=145';

// One local sound bank keeps action sounds ready for immediate playback after the first input.
export function createSoundscape(button){
 let context,master,limiter,bank,clips,loading,enabled=true,masterVolume=1,indoor=false,paused=false,cameraYaw=0;
 let market,water,nextVendor=0,nextBird=0,nextBell=0,vendorIndex=0;
 let impacts,impactLoading;
 const swordSamples=new Map(),vendorCalls=new Map();
 const timbres={fist:0,jian:1,spear:2};
 let neighBuffer,neighLoading,lastNeigh=-Infinity;
 const previous=new Map();
 const coords={x:0,z:0};
 try{enabled=localStorage.getItem('jingcheng-sound')!=='off';}catch{}
 const refresh=()=>{button.querySelector('span').textContent=enabled?'声音开':'声音关';button.setAttribute('aria-pressed',String(enabled));};
 refresh();
 async function unlock(){
  if(!enabled||document.hidden)return;
  try{
   if(!context){
    context=new AudioContext();master=context.createGain();limiter=context.createDynamicsCompressor();
    limiter.threshold.value=-14;limiter.ratio.value=4;master.gain.value=.72*masterVolume;master.connect(limiter).connect(context.destination);
   }
   if(context.state!=='running')await context.resume();
   for(const kind of ['jian-first','jian-return']){
    if(swordSamples.has(kind))continue;
    const sample=fetch('assets/audio/'+kind+'135.wav').then(r=>{if(!r.ok)throw Error(kind);return r.arrayBuffer();}).then(b=>context.decodeAudioData(b));
    swordSamples.set(kind,sample);sample.catch(()=>swordSamples.delete(kind));
   }
   if(!impactLoading)impactLoading=fetch('assets/audio/contact100.wav').then(r=>{
    if(!r.ok)throw Error('击打音效载入失败');return r.arrayBuffer();
   }).then(b=>context.decodeAudioData(b)).then(b=>{impacts=b;}).catch(e=>{impactLoading=null;console.warn(e);});
   if(!loading)loading=Promise.all(['json','wav'].map(async ext=>{
    const response=await fetch('assets/audio/capital-market40.'+ext);
    if(!response.ok)throw Error('声音资源载入失败');
    return ext==='json'?response.json():context.decodeAudioData(await response.arrayBuffer());
   })).then(([index,buffer])=>{clips=index;bank=buffer;}).catch(error=>{loading=null;console.warn(error);});
   await loading;
  }catch(error){console.warn('游戏声音暂不可用',error);}
 }
 const gesture=()=>{if(!bank||!impacts||context.state!=='running')void unlock();};
 window.addEventListener('pointerdown',gesture,{capture:true,passive:true});window.addEventListener('keydown',gesture,true);
 function setMix(){
  if(!context)return;
  master.gain.setTargetAtTime((enabled&&!document.hidden) ? .72*masterVolume : 0,context.currentTime,.025);
 }
 button.onclick=()=>{
  enabled=!enabled;refresh();try{localStorage.setItem('jingcheng-sound',enabled?'on':'off');}catch{}
  if(enabled)void unlock();setMix();button.blur();
 };
 document.addEventListener('visibilitychange',()=>{
  setMix();if(document.hidden)context?.suspend().catch(()=>{});else if(enabled&&context)void unlock();
 });
 function vendorCall(name){
  if(vendorCalls.has(name))return vendorCalls.get(name);
  const [offset,duration]=clips[name],sr=bank.sampleRate;
  const clip=context.createBuffer(1,Math.round(duration*sr),sr);
  bank.copyFromChannel(clip.getChannelData(0),0,Math.round(offset*sr));
  const call=paceSpeech(context,clip);
  vendorCalls.set(name,call);
  return call;
 }
 function source(name,gain,pan,rate,loop=false,call=null){
  if(!bank||!enabled||document.hidden||context.state!=='running')return null;
  const node=context.createBufferSource(),volume=context.createGain(),balance=context.createStereoPanner();
  const [offset,duration]=call?[0,call.duration]:clips[name];node.buffer=call??bank;node.playbackRate.value=rate;volume.gain.value=gain;balance.pan.value=pan;
  node.connect(volume).connect(balance).connect(master);
  node.onended=()=>{node.disconnect();volume.disconnect();balance.disconnect();};
  if(loop){node.loop=true;node.loopStart=offset;node.loopEnd=offset+duration;node.start(0,offset);}
  else{node.start(0,offset,duration);}
  return volume;
 }
 function vary(group,level,pan=0){
  const last=previous.get(group),i=last===undefined?Math.floor(Math.random()*3):(last+1+Math.floor(Math.random()*2))%3;
  previous.set(group,i);source(group+i,level,pan,.94+Math.random()*.12);
 }
 // Atlas order is three air swishes, then a cloth/armor pair for each attack.
 // Each row has four takes in fixed 0.40-second slots with silent end padding.
 function playContact(row,level,pan){
  if(!enabled||paused||document.hidden||!impacts||context.state!=='running')return;
  const last=previous.get(row);
  const take=last===undefined?Math.floor(Math.random()*4):(last+1+Math.floor(Math.random()*3))%4;
  previous.set(row,take);
  const voice=context.createBufferSource(),volume=context.createGain(),balance=context.createStereoPanner();
  voice.buffer=impacts;voice.playbackRate.value=.97+Math.random()*.06;
  volume.gain.value=level;balance.pan.value=pan;
  voice.connect(volume).connect(balance).connect(master);
  voice.onended=()=>{voice.disconnect();volume.disconnect();balance.disconnect();};
  voice.start(0,(row*4+take)*.4,.38);
 }
 const falloff=(d,r)=>Math.max(0,1-d/r)**2;
 function area(x,z,cx,cz,r){return falloff(Math.hypot(x-cx,z-cz),r);}
 function surface(){
  if(indoor&&coords.z< -16)return 'wood';
  return !indoor&&Math.abs(coords.x+55.9)<7&&Math.abs(coords.z-104)<6?'wood':'stone';
 }
 function update(x,z,inside,dusk,modal,yaw){
  cameraYaw=yaw;
  coords.x=x;coords.z=z;indoor=inside;paused=modal;
  if(!bank||!enabled||document.hidden||context.state!=='running')return;
  const now=context.currentTime;
  const crowd=inside?0:Math.max(area(x,z,0,95,84),area(x,z,-43,78,42),area(x,z,52,94,48),area(x,z,0,199,62),area(x,z,0,388,105),area(x,z,94,386,45),area(x,z,-92,388,48));
  const lakeside=inside?0:area(x,z,-153,-95,57),quiet=modal?.32:1;
  market??=source('market',0,-.23,1,true);water??=source('water',0,.22,1,true);
  market.gain.setTargetAtTime(crowd*(dusk?.79:.70)*quiet,now,.7);water.gain.setTargetAtTime(lakeside*.13*quiet,now,.7);
  if(modal)return;
  if(crowd>.13&&now>nextVendor){
   const name='vendor'+vendorIndex;
   source(name,Math.min(.34,crowd*.40),Math.sin(vendorIndex*2+.6)*.65,.97+Math.random()*.06,false,vendorCall(name));
   vendorIndex=(vendorIndex+1+Math.floor(Math.random()*2))%4;nextVendor=now+(dusk?5.2:7)+Math.random()*(dusk?5.8:7);
  }
  if(lakeside>.09&&!dusk&&now>nextBird){
   source('bird',.12*lakeside,Math.random()*1.4-.7,.91+Math.random()*.2);nextBird=now+5+Math.random()*7;
  }
  if(!inside&&dusk&&crowd>.20&&now>nextBell){source('chime',crowd*.09,.6,.82);nextBell=now+12+Math.random()*9;}
 }
 async function neigh(distance=0){
  if(!enabled||paused||document.hidden||performance.now()-lastNeigh<3600)return;
  lastNeigh=performance.now();
  await unlock();
  if(!context)return;
  try{
   // Field recording by Hü., public domain, Wikimedia Commons: File:Wiehern.ogg.
   neighLoading??=fetch('assets/audio/horse-neigh.ogg').then(r=>{
    if(!r.ok)throw Error('马嘶录音载入失败');return r.arrayBuffer();
   }).then(bytes=>context.decodeAudioData(bytes));
   neighBuffer=await neighLoading;
   if(!enabled||paused||document.hidden||context.state!=='running')return;
   const voice=context.createBufferSource(),gain=context.createGain();
   voice.buffer=neighBuffer;voice.playbackRate.value=.96+Math.random()*.08;
   gain.gain.value=.61*falloff(distance,23);voice.connect(gain).connect(master);
   voice.onended=()=>{voice.disconnect();gain.disconnect();};voice.start();
  }catch(e){neighLoading=null;console.warn(e);}
 }
 function reward(money){
  if(!enabled||!context||context.state!=='running'||document.hidden)return;
  function note(t,hz,duration,volume,type){
   const osc=context.createOscillator(),gain=context.createGain();osc.type=type;osc.frequency.value=hz;
   const at=context.currentTime+t;gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(volume,at+.008);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
   osc.connect(gain).connect(master);osc.start(at);osc.stop(at+duration+.02);osc.onended=()=>{osc.disconnect();gain.disconnect();};
  }
  for(const [i,hz] of [392,493.88,587.33].entries())note(i*.115,hz,.38,.12,'triangle');
  if(money>0)for(const [i,hz] of [1680,2060,1780,2340,1940].entries()){note(.32+i*.066,hz,.15,.085,'sine');note(.32+i*.066,hz*1.56,.08,.029,'sine');}
 }
 return {update,neigh,reward,setVolume(fraction){masterVolume=fraction;setMix();},neighbour:(dx,dz,distance)=>{
   if(paused||indoor)return;
   const pan=Math.max(-1,Math.min(1,(dx*Math.cos(cameraYaw)-dz*Math.sin(cameraYaw))/Math.max(1,distance)));
   vary('step-stone',.17*falloff(distance,7),pan*.82);
  },foot:(run,side)=>{if(!paused)vary((run?'run-':'step-')+surface(),run?.49:.34,side*.12);},
  hoof:(run,side)=>{if(!paused)vary(run?'gallop':'hoof-'+surface(),run?.72:.46,side*.17);},
  punch:side=>playContact(timbres.fist,.29,side*.12),
  async weapon(kind,offset=0){
   if(kind==='jian-first'||kind==='jian-return'){
    if(!enabled||paused||document.hidden||context?.state!=='running')return;
    const start=context.currentTime;
    try{
     const buffer=await swordSamples.get(kind);
     if(!buffer||!enabled||paused||document.hidden)return;
     const seek=Math.max(0,offset+context.currentTime-start);if(seek>=buffer.duration)return;
     const node=context.createBufferSource(),level=context.createGain();
     node.buffer=buffer;level.gain.value=.92;node.connect(level).connect(master);
     node.onended=()=>{node.disconnect();level.disconnect();};node.start(0,seek);
    }catch{playContact(timbres.jian,.36,.20);}
    return;
   }
   playContact(timbres[kind],kind==='jian'?.36:.32,kind==='jian'?.20:.03);},
  impact(armor,dx,dz,kind='fist'){
   const distance=Math.hypot(dx,dz);
   const pan=(dx*Math.cos(cameraYaw)-dz*Math.sin(cameraYaw))/Math.max(1,distance);
   const level=(armor?.78:.87)/(1+.09*distance);
   playContact(3+2*timbres[kind]+Number(Boolean(armor)),level,Math.max(-.7,Math.min(.7,pan)));
  },
  jump:()=>source('jump',.28,0,1),land:()=>source('land',.53,0,.96+Math.random()*.08),
  tack:()=>source('tack',.32,.12,1),
  travel:()=>{if(!enabled)return;if(bank)source('travel',.47,0,1);else if(loading){const at=performance.now();loading.then(()=>{if(performance.now()-at<900)source('travel',.47,0,1);});}}
 };
}
