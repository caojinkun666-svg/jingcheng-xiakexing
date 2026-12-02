(()=>{
 const by=id=>document.getElementById(id),screen=by('opening'),meter=screen.querySelector('.intro-meter'),fill=screen.querySelector('.intro-fill'),percent=screen.querySelector('.intro-percent');
 const label=screen.querySelector('.intro-progress-heading [role=status]'),detail=screen.querySelector('.intro-detail'),retry=screen.querySelector('.intro-actions button'),enter=by('title-enter');
 let filmModule,resolveRuntime,replaying=false,choiceTimer;
 const runtimeReady=new Promise(resolve=>resolveRuntime=resolve);
 const filmmaker=()=>filmModule??=import('./arrival.js?v=163');
 function hasProgress(){
  try{const saved=JSON.parse(localStorage.getItem('jingcheng.campaign76'));return Boolean(saved?.place||(saved?.node&&saved.node!=='gate')||Number(localStorage.getItem('jingcheng-story03'))>0);}catch{return false;}
 }
 function seenOpening(){try{return localStorage.getItem('jingcheng.arrival163')==='seen';}catch{return false;}}
 function captureForEntry(){
  const canvas=by('world');
  if(!canvas?.requestPointerLock||!matchMedia('(pointer:fine)').matches||document.pointerLockElement)return;
  if(window.gameDebug){window.dispatchEvent(new Event('journey-capture'));return;}
  // A quick selection can precede the game module. Preserve this real click for pointer lock.
  try{canvas.requestPointerLock()?.catch(()=>{});}catch{}
 }
 function warmChoice(){
  clearTimeout(choiceTimer);
  const id=chosen;
  if(started||seenOpening())return;
  choiceTimer=setTimeout(()=>{void filmmaker().then(f=>{
   if(!started&&!joining&&phase==='choose'&&id===chosen)f.prepareFilm(id);
  }).catch(()=>{});},100);
 }
 let phase='home',started=false,failed=false,joining=false,percentDone=0,chosen='hero',resolveStart;
 let waitTimer;
 const waitTitle=document.createElement('h2'),waitTime=document.createElement('small');
 waitTitle.className='entry-wait-title';waitTitle.textContent='正在进入京城';waitTime.setAttribute('aria-hidden','true');
 waitTitle.append(waitTime);screen.querySelector('.intro-progress').prepend(waitTitle);
 function showWorldLoading(note){
  screen.classList.add('awaiting-city');progress(percentDone,'正在读取游戏程序',note);
  const since=performance.now();waitTime.textContent='';clearInterval(waitTimer);
  waitTimer=setInterval(()=>{const seconds=Math.floor((performance.now()-since)/1000);waitTime.textContent=seconds?'已等待 '+seconds+' 秒':'';},1000);
 }
 const options=['home','choose','options','rest'],buttons=[...screen.querySelectorAll('[data-traveller]')];
 const getPrefs=()=>{try{return JSON.parse(localStorage.getItem('jingcheng.preferences'))||{};}catch{return {};}};
 try{const saved=localStorage.getItem('jingcheng.playerSkin');if(buttons.some(b=>b.dataset.traveller===saved))chosen=saved;}catch{}
 function show(next){
  phase=next;screen.dataset.page=next;
  if(next!=='choose'){clearTimeout(choiceTimer);filmModule?.then(f=>f.cancelPreparedFilm()).catch(()=>{});}
  for(const key of options)by('title-'+key).hidden=key!==next;
  if(next==='choose'){for(const b of buttons)b.setAttribute('aria-pressed',String(chosen===b.dataset.traveller));}
  const focus=next==='choose'?buttons.find(b=>b.dataset.traveller===chosen):by('title-'+next).querySelector('button,input');
  focus?.focus({preventScroll:true});
 }
 window.journeyRequested=new Promise(resolve=>{resolveStart=resolve;});
 function progress(amount,title,note){
  if(failed)return;percentDone=Math.max(percentDone,amount);percent.textContent=percentDone+'%';meter.setAttribute('aria-valuenow',percentDone);
  fill.style.transform='scaleX('+percentDone/100+')';label.textContent=title;detail.textContent=note||'正在准备进城所需的资源';
 }
 function fail(message){
  if(failed||!screen.open)return;
  clearInterval(waitTimer);resolveRuntime(false);filmModule?.then(f=>f.skipFilm()).catch(()=>{});
  if(document.pointerLockElement)document.exitPointerLock?.();
  const stage=label.textContent;failed=true;joining=false;screen.classList.add('load-error');enter.disabled=true;retry.hidden=false;retry.textContent='重新载入';
  label.textContent='游戏载入失败';detail.textContent=stage+' · '+String(message||'资源未能读取').slice(0,200);
 }
 retry.hidden=true;retry.onclick=()=>location.reload();
 const replay=document.createElement('button');replay.id='title-replay';replay.className='title-replay';replay.type='button';replay.textContent='重看序章 · 暮鼓催镖';
 replay.hidden=!hasProgress()&&!seenOpening();by('title-home').append(replay);
 replay.onclick=async()=>{if(replaying||joining)return;replaying=true;replay.textContent='重看序章 · 暮鼓催镖';try{
  if(await(await filmmaker()).playFilm(chosen,{replay:true})==='unavailable')replay.textContent='片头暂不可用 · 点击重试';
 }catch{replay.textContent='片头暂不可用 · 点击重试';}finally{replaying=false;replay.focus({preventScroll:true});}};
 by('title-start').onclick=()=>{show('choose');warmChoice();enter.disabled=failed;};
 by('title-settings').onclick=()=>{const p=getPrefs();
  for(const [id,value] of [['look',p.look??150],['volume',p.volume??100]]){by('title-'+id).value=value;by('title-'+id+'-out').value=value+'%';}
  by('title-guide').checked=p.guideEnabled!==false;try{by('title-audio').checked=localStorage.getItem('jingcheng-sound')!=='off';}catch{by('title-audio').checked=true;}show('options');
 };
 for(const id of ['look','volume'])by('title-'+id).oninput=e=>{by('title-'+id+'-out').value=e.target.value+'%';};
 by('title-apply').onclick=()=>{
  const changed={look:by('title-look').valueAsNumber,volume:by('title-volume').valueAsNumber,guideEnabled:by('title-guide').checked},audio=by('title-audio').checked;
  try{localStorage.setItem('jingcheng.preferences',JSON.stringify({...getPrefs(),...changed}));localStorage.setItem('jingcheng-sound',audio?'on':'off');}catch{}
  window.dispatchEvent(new CustomEvent('title-preferences',{detail:{...changed,audio}}));show('home');
 };
 by('title-exit').onclick=()=>{show('rest');if(window.opener)window.close();};
 for(const back of screen.querySelectorAll('[data-title-back]'))back.onclick=()=>{if(!joining)show('home');};
 for(const b of buttons)b.onclick=()=>{if(joining)return;chosen=b.dataset.traveller;warmChoice();for(const c of buttons)c.setAttribute('aria-pressed',String(c===b));};
 enter.onclick=async()=>{
  if(failed||joining||replaying)return;joining=true;enter.disabled=true;screen.dataset.entering='';
  const showFilm=!started&&!seenOpening();
  captureForEntry();
  enter.textContent='正在入城…';
  try{
   // The game module creates its WebGL renderer on import. Keep that import behind the film.
   const result=showFilm?await filmmaker().then(f=>f.playFilm(chosen)).catch(()=>'unavailable'):null;
   if(failed)return;
   showWorldLoading(result==='unavailable'?'片头暂时无法播放，正在准备街景。':'正在准备街景与任务人物。');
   if(!started){
    started=true;
    // Give the loading card one painted frame before any synchronous scene building can run.
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    resolveStart();
   }
   if(!await runtimeReady||failed)return;
   if(!await window.gameEntry.select(chosen))throw Error('角色未能载入，请重试或选择其他角色');
   progress(99,'正在准备所选角色','正在确认街景首帧');
   await window.gameEntry.warm();clearInterval(waitTimer);progress(100,'京城已就绪','正在入城');
   window.gameEntry.enter();
   if(result==='completed'||result==='skipped'){try{localStorage.setItem('jingcheng.arrival163','seen');}catch{}}
   screen.close();screen.remove();document.body.classList.remove('at-title');document.body.classList.toggle('play-captured',document.pointerLockElement===by('world'));
   window.dispatchEvent(new Event('journey-capture'));window.dispatchEvent(new Event('journey-entered'));
  }catch(e){if(failed)return;joining=false;clearInterval(waitTimer);screen.classList.remove('awaiting-city');delete screen.dataset.entering;enter.textContent='进入京城';enter.disabled=false;document.exitPointerLock?.();detail.textContent=e.message;buttons[0].focus();}
 };
 screen.addEventListener('cancel',e=>{e.preventDefault();if(!failed&&!joining&&!replaying&&phase!=='home')show('home');});
 window.addEventListener('opening-progress',e=>progress(Math.min(99,e.detail.value),e.detail.label,e.detail.note));
 window.addEventListener('opening-ready',()=>{enter.disabled=joining;resolveRuntime(true);progress(99,'城中街景已就绪','正在准备所选角色');},{once:true});
 window.addEventListener('opening-error',e=>fail(e.detail?.message));
 window.addEventListener('webglcontextcreationerror',e=>fail(e.statusMessage||'无法创建 3D 画面'),true);
 window.addEventListener('webglcontextlost',()=>fail('3D 画面被中断，可以重新载入'),true);
 screen.showModal();show('home');
})();
