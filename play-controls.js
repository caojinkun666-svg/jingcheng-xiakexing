import * as T from 'three';

export function cityMouse(view,canCapture,turn){
 const fine=matchMedia('(any-pointer:fine)');
 let ctrl=false,paused=false,pending=false,denied=false,wasLocked=false,expectedRelease=false;
 let drag=null,edgeX=0,edgeY=0,frame=0,last=0;
 const locked=()=>document.pointerLockElement===view;
 const entering=()=>Boolean(document.querySelector('#opening[data-entering]:not(.load-error)'));
 const active=()=>!ctrl&&!paused&&!document.hidden&&fine.matches&&canCapture();
 function clearEdge(){edgeX=edgeY=last=0;cancelAnimationFrame(frame);frame=0;}
 function refresh(){
  const fallback=active()&&!locked();
  document.body.classList.toggle('play-captured',locked());
  document.body.classList.toggle('play-look-fallback',fallback);
  if(!fallback)clearEdge();
 }
 function capture(){
  paused=false;refresh();
  if(denied||!view.requestPointerLock||!fine.matches||ctrl||pending||locked()||document.hidden||
    (!canCapture()&&!entering())||navigator.userActivation?.isActive===false)return;
  pending=true;
  try{view.requestPointerLock()?.catch(failed);}catch{failed();}
 }
 function failed(){pending=false;denied=true;refresh();}
 function release(){clearEdge();drag=null;if(locked()){expectedRelease=true;document.exitPointerLock();}refresh();}
 document.addEventListener('pointerlockchange',()=>{
  pending=false;
  if(locked()){
   denied=false;paused=false;
   if(ctrl||document.hidden||(!canCapture()&&!entering()))release();
  }else if(wasLocked&&!expectedRelease&&canCapture())paused=true;
  wasLocked=locked();expectedRelease=false;refresh();
 });
 document.addEventListener('pointerlockerror',failed);
 document.addEventListener('mousemove',e=>{if(locked()&&active())turn(e.movementX,e.movementY);});
 function edgeRate(position,size){
  const band=Math.min(32,size*.045);
  return Math.max(0,Math.min(1,(position-size+band)/band))-Math.max(0,Math.min(1,(band-position)/band));
 }
 function edgeTurn(now){
  frame=0;if(!active()||locked()||!(edgeX||edgeY)){clearEdge();return;}
  const dt=last?Math.min(40,now-last)/1000:0;last=now;
  if(dt)turn(edgeX*365*dt,edgeY*235*dt);frame=requestAnimationFrame(edgeTurn);
 }
 view.addEventListener('pointermove',e=>{
  if(!canCapture()||locked()||ctrl||paused)return;
  if(e.pointerType==='mouse'&&fine.matches){
   turn(e.movementX,e.movementY);
   const rect=view.getBoundingClientRect();edgeX=edgeRate(e.clientX-rect.left,rect.width);edgeY=edgeRate(e.clientY-rect.top,rect.height);
   if(edgeX||edgeY){if(!frame)frame=requestAnimationFrame(edgeTurn);}else clearEdge();
  }else if(drag?.id===e.pointerId){
   turn(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;
  }
 });
 view.addEventListener('pointerleave',clearEdge);
 view.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||ctrl||e.ctrlKey||!canCapture()||locked())return;
  if(e.pointerType==='mouse'){
   if(e.button!==0)return;
   const resuming=paused;capture();
   if(resuming){e.preventDefault();e.stopImmediatePropagation();}
  }else{view.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};}
 },true);
 view.addEventListener('lostpointercapture',()=>{drag=null;});
 view.addEventListener('contextmenu',e=>{if(canCapture()&&!ctrl&&!paused)e.preventDefault();});
 window.addEventListener('keydown',e=>{
  if(e.key==='Control'){ctrl=true;document.body.classList.add('free-cursor');release();}
  else if(e.key==='Escape'&&canCapture()){paused=true;release();}
 },true);
 window.addEventListener('keyup',e=>{
  if(e.key==='Control'){ctrl=false;document.body.classList.remove('free-cursor');if(canCapture())capture();else refresh();}
 },true);
 window.addEventListener('blur',()=>{paused=true;ctrl=false;document.body.classList.remove('free-cursor');release();});
 window.addEventListener('focus',refresh);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)release();else refresh();});
 new MutationObserver(()=>{if(!canCapture()&&!entering())release();else refresh();}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
 document.addEventListener('close',e=>{if(e.target.matches('dialog:not(#opening)')&&canCapture())capture();},true);
 window.addEventListener('journey-capture',capture);
 window.addEventListener('journey-entered',()=>{paused=false;refresh();});
 fine.addEventListener('change',refresh);refresh();return {locked,capture,release,refresh};
}


export function indoorView(room,anchor,yaw,pitch,distance){
 const range=Math.min(distance,3.45),aim=anchor.clone(),direction=new T.Vector3();
 function probe(from,dir,len){
  const end=from.clone().addScaledVector(dir,len);
  return Math.max(0,Math.min(len,room.safeCamera(from,end).distanceTo(from))-.13);
 }
 function solve(height){
  const dir=direction.set(Math.sin(yaw)*range,height,Math.cos(yaw)*range).normalize().clone();
  const desired=Math.hypot(range,height),perp=new T.Vector3(dir.z,0,-dir.x).multiplyScalar(.105);
  let allowed=probe(aim,dir,desired);
  for(const s of [-1,1]){
   const shoulder=aim.clone().addScaledVector(perp,s);allowed=Math.min(allowed,probe(shoulder,dir,desired));
  }
  return {dir,allowed};
 }
 let out=solve(.22+Math.sin(pitch)*range);
 if(out.allowed<.78){const high=solve(1.6);if(high.allowed>out.allowed+.25)out=high;}
 return out;
}

