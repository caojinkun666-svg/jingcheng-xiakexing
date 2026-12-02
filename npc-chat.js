import {createVoices} from './npc-voice.js?v=145';
import {replyTo} from './npc-lines.js?v=86';
const el=id=>document.getElementById(id);
export function createNpcChat({nearby,story,volume,clearKeys}){
 const talk=el('talk'),input=el('chat-input'),form=el('chat-form'),mic=el('chat-mic'),signal=el('chat-state'),log=el('street-log'),launch=el('street-chat');
 const voices=createVoices(volume,s=>signal.textContent=s);
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 let npc=null,current='',record=null,turn=0;
 const history=[];
 function remember(who,text){history.push([who,text]);if(history.length>40)history.shift();}
 function endMic(){const old=record;record=null;if(old){old.onresult=old.onend=old.onerror=null;old.abort();}mic.setAttribute('aria-pressed','false');}
 function line(person,text){
  endMic();npc=person;current=text;turn=0;input.value='';
  el('chat-last').hidden=true;el('chat-tools').hidden=person.prop;form.hidden=person.prop;
  remember(person.name,text);voices.say(person,text);
 }
 function choice(text){remember('我',text);}
 form.onsubmit=e=>{
  e.preventDefault();const text=input.value.trim();if(!npc||npc.prop||!text)return;
  endMic();input.value='';choice(text);const last=el('chat-last');last.textContent='我 · '+text;last.hidden=false;
  const s=story();current=replyTo(npc,text,s.state,turn++,s.guideTarget?el('quest-text').textContent:null);
  el('talk-text').textContent=current;remember(npc.name,current);voices.say(npc,current);
 };
 el('chat-replay').onclick=()=>{if(npc){endMic();voices.say(npc,current);}};
 mic.disabled=!Recognition;
 if(!Recognition)mic.title='当前浏览器不支持听写，可打字发送';
 mic.onclick=()=>{
  if(record){record.stop();return;}
  if(!Recognition){signal.textContent='当前浏览器不支持听写，可打字';input.focus();return;}
  voices.stop();const recognition=new Recognition();record=recognition;
  recognition.lang='zh-CN';recognition.continuous=false;recognition.interimResults=false;
  recognition.onresult=e=>{if(record!==recognition)return;input.value=(input.value+' '+e.results[0][0].transcript).trim().slice(0,160);signal.textContent='可修改后发送';input.focus();};
  recognition.onerror=e=>{if(record!==recognition)return;signal.textContent=({'not-allowed':'未获得麦克风权限，可打字','no-speech':'没有听清，请再试一次',network:'听写服务不可用，可打字'}[e.error]||'听写中断，可打字');};
  recognition.onend=()=>{if(record!==recognition)return;record=null;mic.setAttribute('aria-pressed','false');if(signal.textContent==='正在听写…')signal.textContent='';};
  try{mic.setAttribute('aria-pressed','true');signal.textContent='正在听写…';recognition.start();}catch{endMic();signal.textContent='无法开始听写，可打字';}
 };
 function recent(){
  const list=el('street-record');list.replaceChildren();
  for(const [name,text] of history.slice(-8)){const li=document.createElement('li'),b=document.createElement('b');b.textContent=name;li.append(b,document.createTextNode(text));list.append(li);}
  el('street-empty').hidden=!!history.length;log.showModal();list.scrollTop=list.scrollHeight;
 }
 launch.onclick=()=>{if(document.querySelector('dialog[open]'))return;clearKeys();const person=nearby();if(person&&!person.prop)story().talk(person);else recent();};
 el('chat-history').onclick=recent;el('street-log-close').onclick=()=>log.close();
 log.addEventListener('close',clearKeys);
 talk.addEventListener('close',()=>{if(talk.open)return;endMic();if(npc)voices.stop();npc=null;current='';input.value='';clearKeys();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){endMic();voices.stop();}});
 form.addEventListener('keydown',e=>{if(e.key!=='Escape')e.stopPropagation();});
 el('sound-toggle').addEventListener('click',()=>queueMicrotask(voices.syncVolume));
 el('game-settings').addEventListener('close',voices.syncVolume);
 return {line,choice,thanks(person,line){if(!person)return;remember(person.name,line);setTimeout(()=>{if(!talk.open&&!document.hidden)voices.say(person,line);},140);},accept(key){npc=null;current='';voices.accept(key);}};
}
