(()=>{
 const screen=document.querySelector('#opening'),film=screen.querySelector('video');
 const button=screen.querySelector('.intro-actions button'),status=screen.querySelector('.intro-actions [role=status]');
 const still='assets/opening69.webp',reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let ready=false,finished=false,leaving=false,failed=false,watchdog;
 screen.showModal();
 function finish(){
  finished=true;clearTimeout(watchdog);
  if(leaving||failed)return;
  film.pause();film.hidden=true;screen.classList.add('still');
  if(ready)screen.classList.add('presenting');
 }
 function reveal(){
  if(!screen.open||!ready||!finished||leaving||failed)return;
  leaving=true;screen.classList.add('leaving');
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
  if(e.type==='error'&&e.target!==window&&e.target.tagName!=='SCRIPT')return;
  failed=true;screen.classList.remove('presenting');film.pause();film.hidden=true;screen.classList.add('still');clearTimeout(watchdog);status.textContent='游戏载入失败';button.textContent='重新载入';button.hidden=false;
 }
 function armWatchdog(){clearTimeout(watchdog);if(!finished&&!document.hidden)watchdog=setTimeout(showStill,7000);}
 window.addEventListener('keydown',key,true);screen.addEventListener('cancel',e=>{e.preventDefault();skip();});
 window.addEventListener('error',error,true);window.addEventListener('unhandledrejection',error);
 window.addEventListener('opening-error',error,{once:true});button.onclick=skip;
 window.addEventListener('opening-ready',()=>{if(failed)return;ready=true;status.textContent='';button.textContent='进入京城';if(finished)finish();},{once:true});
 window.addEventListener('opening-first-frame',()=>requestAnimationFrame(reveal),{once:true});
 film.addEventListener('ended',finish);film.addEventListener('error',showStill);
 film.addEventListener('timeupdate',armWatchdog);
 if(reduced.matches){film.poster=still;showStill();}
 else{film.src='assets/opening69.mp4';armWatchdog();film.play().catch(showStill);}
})();