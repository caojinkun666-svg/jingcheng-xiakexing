(()=>{
 const screen=document.querySelector('#opening'),film=screen.querySelector('video');
 const button=screen.querySelector('.intro-actions button'),status=screen.querySelector('.intro-actions [role=status]');
 const still='assets/opening69.webp',reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let ready=false,finished=false,leaving=false,failed=false,watchdog;
 const meter=screen.querySelector('.intro-meter'),fill=screen.querySelector('.intro-fill');
 const percent=screen.querySelector('.intro-percent'),detail=screen.querySelector('.intro-detail');
 let amount=0,resourceCount=0,resourceBytes=0,extra='',resources;
 function showDetail(){
  if(leaving||failed)return;
  const summary=resourceCount?'已读取 '+resourceCount+' 项资源'+(resourceBytes?' · '+(resourceBytes/1048576).toFixed(1)+' MiB':''):'首次进入需要读取城市场景';
  detail.textContent=extra||summary;
 }
 // Resource Timing also sees the actual chunk requests on the cloud-hosted edition.
 if(window.PerformanceObserver&&PerformanceObserver.supportedEntryTypes.includes('resource')){
  resources=new PerformanceObserver(list=>{
   for(const entry of list.getEntries()){
    if(!entry.name.startsWith(location.origin+'/')||entry.initiatorType==='video')continue;
    resourceCount++;resourceBytes+=entry.decodedBodySize||0;
   }
   showDetail();
  });
  resources.observe({type:'resource',buffered:true});
 }
 function progress(value,label,note=''){
  if(leaving||failed)return;
  amount=Math.max(amount,value);
  const valueText=String(amount);
  if(meter.getAttribute('aria-valuenow')!==valueText){
   percent.textContent=valueText+'%';meter.setAttribute('aria-valuenow',valueText);
   fill.style.transform='scaleX('+amount/100+')';
  }
  if(status.textContent!==label)status.textContent=label;
  extra=note;showDetail();
 }
 function onProgress(event){
  const {value,label,note}=event.detail;progress(Math.min(99,value),label,note);
 }
 window.addEventListener('opening-progress',onProgress);
 screen.showModal();
 window.addEventListener('webglcontextcreationerror',e=>error({type:'opening-error',detail:{message:e.statusMessage||'浏览器未能创建 3D 绘图环境'}}),true);
 function finish(){
  finished=true;clearTimeout(watchdog);
  if(leaving||failed)return;
  film.pause();film.hidden=true;screen.classList.add('still');
  if(ready)screen.classList.add('presenting');
 }
 function reveal(){
  if(!screen.open||!ready||!finished||leaving||failed)return;
  progress(100,'京城已就绪','加载完成');leaving=true;resources?.disconnect();
  window.removeEventListener('opening-progress',onProgress);screen.classList.add('leaving');
  setTimeout(()=>{
   screen.close();screen.remove();film.removeAttribute('src');film.load();
   window.removeEventListener('keydown',key,true);window.removeEventListener('error',error,true);
   window.removeEventListener('unhandledrejection',error);
  },reduced.matches?0:650);
 }
 function showStill(){
  if(leaving||failed||finished)return;
  finish();
 }
 function skip(){if(failed){location.reload();return;}button.hidden=true;finish();}
 function key(e){
  if(!screen.open)return;
  if(e.target.closest?.('#cover-fullscreen')&&['Enter',' '].includes(e.key)){e.stopImmediatePropagation();return;}
  if(['Escape','Enter',' '].includes(e.key)){e.preventDefault();if(!e.repeat)skip();}
  if(e.key!=='Tab')e.stopImmediatePropagation();
 }
 function error(e){
  if(e.target===film||leaving||failed)return;
  if(e.type==='error'&&(e.target!==window||!ready||!finished))return;
  failed=true;resources?.disconnect();screen.classList.add('load-error');const stage=status.textContent;const reason=e.detail?.message||e.reason?.message||e.message||(e.target?.src?'脚本读取失败 '+e.target.src.split('/').pop():'未能完成场景初始化');detail.textContent=stage+' · '+String(reason).slice(0,210);screen.classList.remove('presenting');film.pause();film.hidden=true;screen.classList.add('still');clearTimeout(watchdog);status.textContent='游戏载入失败';button.textContent='重新载入';button.hidden=false;
 }
 function armWatchdog(){clearTimeout(watchdog);if(!finished&&!document.hidden)watchdog=setTimeout(showStill,7000);}
 window.addEventListener('keydown',key,true);screen.addEventListener('cancel',e=>{e.preventDefault();skip();});
 window.addEventListener('error',error,true);window.addEventListener('webglcontextlost',()=>{if(screen.open)error({type:'opening-error',detail:{message:'浏览器中断了 3D 图形绘制。可关闭其他占用显存的标签页后重新载入。'}});},true);
 window.addEventListener('opening-error',error,{once:true});button.onclick=skip;
 window.addEventListener('opening-ready',()=>{if(failed)return;ready=true;progress(99,'正在呈现京城','场景准备完毕，等待首帧画面');button.textContent='进入京城';finish();},{once:true});
 window.addEventListener('opening-first-frame',()=>requestAnimationFrame(reveal),{once:true});
 film.addEventListener('ended',finish);film.addEventListener('error',showStill);
 film.addEventListener('timeupdate',armWatchdog);
 if(reduced.matches){film.poster=still;showStill();}
 else{film.src='assets/opening69.mp4';armWatchdog();film.play().catch(showStill);}
})();