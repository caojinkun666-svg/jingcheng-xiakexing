const clips={
 hero:{name:'市井少年',bytes:4792995},
 white:{name:'江湖侠客',bytes:4815889},
 guard:{name:'城门士兵',bytes:4794393}
};
const captions=[
 [
  0,
  "暮鼓三响，戏台催场。今晚的四面靠旗，却还在城南。"
 ],
 [
  5,
  "柳娘裹紧旗杆，轻轻合上箱盖。"
 ],
 [
  9,
  "八角酒楼里，杜镖头备下十六文，等一个送镖的人。"
 ],
 [
  14,
  "南门将闭，街上传来一阵蹄声。"
 ],
 [
  18,
  "你带着文牒赶到了。"
 ],
 [
  20.7,
  "先找南门左卫验过文牒，再去酒楼，接下你的第一趟镖。"
 ]
];
let prepared,stopFilm;
function asset(id,extension){return new URL('assets/arrival-'+id+'162.'+extension,document.baseURI).href;}
function release(record){
 if(!record)return;
 record.controller.abort();
 if(record.url)URL.revokeObjectURL(record.url);
 if(prepared===record)prepared=null;
}
export function cancelPreparedFilm(){if(!stopFilm)release(prepared);}
async function readFilm(record){
 const response=await fetch(asset(record.id,'mp4'),{signal:record.controller.signal});
 if(!response.ok)throw Error('片头读取失败');
 let blob;
 if(response.body){
  const reader=response.body.getReader(),chunks=[];
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   chunks.push(value);record.loaded+=value.byteLength;
  }
  blob=new Blob(chunks,{type:'video/mp4'});
 }else{
  blob=new Blob([await response.arrayBuffer()],{type:'video/mp4'});record.loaded=blob.size;
 }
 // The versioned clips ship as self-contained files. Avoid playing a truncated success response.
 if(blob.size!==clips[record.id].bytes||await blob.slice(4,8).text()!=='ftyp')throw Error('片头文件不完整');
 if(record.controller.signal.aborted)return;
 record.url=URL.createObjectURL(blob);
}
export function prepareFilm(id){
 if(!Object.hasOwn(clips,id))return;
 if(prepared?.id===id&&!prepared.failed)return prepared;
 release(prepared);
 const record={id,controller:new AbortController(),loaded:0};
 prepared=record;
 record.done=readFilm(record).catch(()=>{record.failed=true;});
 return record;
}
export function skipFilm(){stopFilm?.('skipped');}
export function playFilm(id,{replay=false}={}){
 skipFilm();
 const cover=document.getElementById('opening'),box=document.getElementById('arrival-film'),subtitle=document.getElementById('arrival-subtitle'),skip=document.getElementById('skip-arrival');
 if(!clips[id]||!cover||!box)return Promise.resolve('unavailable');
 const record=prepareFilm(id),player=document.createElement('video'),notice=document.createElement('span');
 player.preload='auto';player.playsInline=true;player.disablePictureInPicture=true;
 player.poster=new URL('assets/prologue162.webp',document.baseURI).href;player.dataset.source=asset(id,'mp4');player.dataset.skin=id;
 player.setAttribute('aria-label','序章 · 暮鼓催镖，'+clips[id].name+'入京');
 notice.className='arrival-buffering';notice.setAttribute('role','status');
 box.prepend(player,notice);cover.append(box);box.hidden=false;
 box.setAttribute('role','region');box.setAttribute('aria-label','暮鼓催镖 · 押镖故事序章');
 document.body.classList.add('in-prologue');
 subtitle.textContent='';skip.textContent=replay?'返回主菜单 · 空格':'跳过开场 · 空格';skip.focus({preventScroll:true});
 let volume=1,muted=false;
 try{muted=localStorage.getItem('jingcheng-sound')==='off';volume=(JSON.parse(localStorage.getItem('jingcheng.preferences'))?.volume??100)/100;}catch{}
 player.volume=Math.min(1,Math.max(0,volume));player.muted=muted;
 return new Promise(resolve=>{
  const listeners=new AbortController(),opts={signal:listeners.signal};let ended=false,attached=false,lastValue=-1,lastAdvance=performance.now(),retryAt=0;
  function end(reason){
   if(ended)return;
   ended=true;clearInterval(watch);listeners.abort();stopFilm=null;player.pause();
   box.hidden=true;document.body.classList.remove('in-prologue');
   player.removeAttribute('src');player.load();player.remove();notice.remove();release(record);
   resolve(reason);
  }
  function message(value){if(notice.textContent!==value)notice.textContent=value;notice.hidden=!value;}
  function begin(){
   if(!attached||ended||document.hidden)return;
   player.play().catch(error=>{
    if(ended||document.hidden||error.name==='AbortError')return;
    if(error.name==='NotAllowedError'&&!player.muted){player.muted=true;player.play().catch(()=>{if(!ended&&!document.hidden)end('unavailable');});}
    else end('unavailable');
   });
  }
  function tick(){
   const now=performance.now(),value=attached?player.currentTime:record.loaded;
   if(document.hidden){lastAdvance=now;return;}
   if(value!==lastValue){lastValue=value;lastAdvance=now;retryAt=0;}
   const stalled=now-lastAdvance;
   if(!attached){
    const pct=Math.min(99,Math.floor(100*record.loaded/clips[id].bytes));
    message('正在准备序章《暮鼓催镖》　'+pct+'%');
    if(stalled>12000)end('unavailable');
   }else if(player.currentTime>0&&stalled<1250){
    message('');let line=captions[0][1];
    for(const [start,text] of captions){if(player.currentTime<start)break;line=text;}
    if(subtitle.textContent!==line)subtitle.textContent=line;
   }else{
    message(stalled<1500?'正在打开片头…':'片头暂缓，可按空格跳过');
    if(stalled>2900&&!retryAt){retryAt=now;begin();}
    if(stalled>8500)end('unavailable');
   }
  }
  const watch=setInterval(tick,200);stopFilm=end;tick();
  skip.addEventListener('click',()=>end('skipped'),opts);
  document.addEventListener('keydown',e=>{if(['Space','Enter','Escape'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();end('skipped');}},{...opts,capture:true});
  document.addEventListener('pointerdown',e=>{if(document.pointerLockElement&&e.button===0)end('skipped');},opts);
  player.addEventListener('ended',()=>end('completed'),opts);
  player.addEventListener('error',()=>end('unavailable'),opts);
  player.addEventListener('timeupdate',tick,opts);
  document.addEventListener('visibilitychange',()=>{lastAdvance=performance.now();if(document.hidden)player.pause();else begin();},opts);
  record.done.then(()=>{
   if(ended)return;
   if(record.failed||!record.url){end('unavailable');return;}
   attached=true;lastAdvance=performance.now();lastValue=-1;player.src=record.url;tick();begin();
  });
 });
}

