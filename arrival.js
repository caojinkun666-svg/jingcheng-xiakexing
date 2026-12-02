const roles={hero:'市井少年',white:'江湖侠客',guard:'城门士兵'};
const captions=[[0, "暮鼓响了。四面靠旗，还在城南。"], [5, "柳娘收好旗杆，轻轻合上戏箱。"], [9, "杜镖头备了十六文，在八角酒楼等你。"], [14, "城门将闭。听，马蹄声近了。"], [17.8, "你带着文牒，赶上了。"], [20.8, "先找南门左卫，再去酒楼，接你的第一趟镖吧。"]];
let prepared,stop;
function release(){
 if(!prepared)return;
 const player=prepared.player;prepared=null;
 player.pause();player.removeAttribute('src');player.load();player.remove();
}
export function cancelPreparedFilm(){if(!stop)release();}
export function prepareFilm(id){
 if(!Object.hasOwn(roles,id))return;
 if(prepared?.id===id&&!prepared.player.error)return prepared;
 release();
 const player=document.createElement('video');
 player.playsInline=true;player.disablePictureInPicture=true;player.preload='metadata';
 player.poster=new URL('assets/prologue163.webp',document.baseURI).href;
 player.src=new URL('assets/arrival-'+id+'163.mp4',document.baseURI).href;
 player.dataset.source=player.src;player.dataset.skin=id;
 player.setAttribute('aria-label','序章 · 暮鼓催镖，'+roles[id]+'入京');
 return prepared={player,id};
}
export function skipFilm(){stop?.('skipped');}
export function playFilm(id,{replay=false}={}){
 skipFilm();
 const cover=document.getElementById('opening'),box=document.getElementById('arrival-film');
 if(!cover||!box||!Object.hasOwn(roles,id))return Promise.resolve('unavailable');
 const {player}=prepareFilm(id),subtitle=document.getElementById('arrival-subtitle'),skip=document.getElementById('skip-arrival');
 const note=document.createElement('span'),resume=document.createElement('button');
 note.className=resume.className='arrival-buffering';note.setAttribute('role','status');note.hidden=resume.hidden=true;
 resume.type='button';resume.textContent='点击播放序章';
 player.preload='auto';
 try{
  player.muted=localStorage.getItem('jingcheng-sound')==='off';
  player.volume=Math.min(1,Math.max(0,(JSON.parse(localStorage.getItem('jingcheng.preferences'))?.volume??100)/100));
 }catch{}
 box.prepend(player,note,resume);cover.append(box);box.hidden=false;box.setAttribute('role','region');box.setAttribute('aria-label','暮鼓催镖 · 押镖故事序章');
 document.body.classList.add('in-prologue');subtitle.textContent='';skip.textContent=replay?'返回主菜单 · 空格':'跳过开场 · 空格';
 skip.focus({preventScroll:true});
 return new Promise(resolve=>{
  const ctrl=new AbortController(),opts={signal:ctrl.signal};
  let ended=false,last=performance.now(),at=-1,buffer=-1;
  function finish(result){
   if(ended)return;
   ended=true;clearInterval(watch);ctrl.abort();stop=null;box.hidden=true;
   document.body.classList.remove('in-prologue');note.remove();resume.remove();release();resolve(result);
  }
  function begin(){
   if(ended||document.hidden)return;
   resume.hidden=true;last=performance.now();
   player.play().catch(e=>{
    if(ended||document.hidden||e.name==='AbortError')return;
    if(e.name==='NotAllowedError'){note.hidden=true;resume.hidden=false;return;}
    finish('unavailable');
   });
  }
  function tick(){
   if(ended)return;
   if(document.hidden||!resume.hidden){last=performance.now();return;}
   const now=performance.now(),t=player.currentTime,b=player.buffered;
   const tail=b.length?b.end(b.length-1):0;
   if(t!==at||tail!==buffer){last=now;at=t;buffer=tail;}
   const line=captions.findLast(([start])=>t>=start)?.[1]??'';
   if(t>0&&subtitle.textContent!==line)subtitle.textContent=line;
   note.hidden=now-last<1500;
   if(!note.hidden){note.textContent=t>0?'正在缓冲，可按空格跳过':'正在准备序章，可按空格跳过';}
   if(now-last>22000)finish('unavailable');
  }
  const watch=setInterval(tick,220);stop=finish;
  player.addEventListener('timeupdate',tick,opts);
  player.addEventListener('ended',()=>finish('completed'),opts);
  player.addEventListener('error',()=>finish('unavailable'),opts);
  resume.addEventListener('click',begin,opts);skip.addEventListener('click',()=>finish('skipped'),opts);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){player.pause();last=performance.now();}else if(resume.hidden)begin();},opts);
  window.addEventListener('keydown',e=>{if(e.code==='Space'||e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();finish('skipped');}},{...opts,capture:true});
  if(player.error){finish('unavailable');return;}
  begin();
 });
}

