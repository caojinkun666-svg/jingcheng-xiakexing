import * as T from 'three';
import {closePunchHands} from './punch-hand.js?v=139';
import {makeWeapon,makeTrail} from './weapon-art.js?v=139';
import {createWeaponContact} from './weapon-contact.js?v=140';
import {spearGrips,stancePoses,footwork,facingTrack,travelTrack,beats,formDuration,motionTrack} from './spear-form.js?v=105';

import * as normal from './jian-ordinary.js?v=135';
import * as sword from './jian-form.js?v=107';

function makeForm(name,duration,beats,grips,stance,steps,facing,travel,blade,playbackRate=1){
 return {name,duration,beats,playbackRate,grip:motionTrack(grips),stance:motionTrack(stance),steps:motionTrack(steps),
  facing:motionTrack(facing),travel:motionTrack(travel),blade:blade&&motionTrack(blade)};
}
const spearForm=makeForm('回风穿云',formDuration,beats,spearGrips,stancePoses,footwork,facingTrack,travelTrack,null,formDuration/2.8);
const swordForm=makeForm('流云照水',sword.duration,sword.beats,sword.grips,sword.stance,sword.steps,sword.facing,sword.travel,sword.bladeGuide,sword.duration/1.30);
const swordNormal=makeForm('拂云',normal.duration,normal.beats,normal.grips,normal.stance,normal.steps,normal.facing,normal.travel,normal.blade,2.35);
const arms={
 jian:{name:'照水',type:'长剑',move:'拂云',description:'青丝绕柄，云纹护手嵌一枚浅玉。左键斜斩、回身横扫，按 Q 施展「流云照水」。',duration:.79},
 spear:{name:'朱缨',type:'长枪',move:'流星点',description:'一点寒芒藏在朱缨之上。双手送枪，枪尖划出一道细长的金红残影。',duration:.69}
};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const smooth=t=>t*t*(3-2*t);
function curve(t,keys){
 for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){
  const a=keys[i-1],b=keys[i],f=smooth((t-a[0])/(b[0]-a[0]));
  return a.slice(1).map((n,j)=>n+(b[j+1]-n)*f);
 }
 return keys.at(-1).slice(1);
}
// Normalized animation poses: hand position relative to the chest and the weapon's heading.
const slash=[[0,.32,-.28,.21,.33,.68],[.30,.45,-.035,.13,1.43,.87],[.40,.48,-.025,.18,1.58,.83],[.66,-.07,-.12,.49,-.87,.06],[.76,-.16,-.20,.38,-1.25,-.16],[1,.32,-.28,.21,.33,.68]];
const thrust=[[0,.20,-.29,.04,-.38,.48],[.31,.32,-.32,-.15,-.37,.18],[.42,.32,-.31,-.15,-.37,.15],[.63,.21,-.18,.24,-.29,.11],[.72,.20,-.18,.24,-.29,.115],[1,.20,-.29,.04,-.38,.48]];

export function createEquipment({getActor,contact,swing,clearKeys,groundAt}){
 const dialog=document.querySelector('#equipment'),open=document.querySelector('#open-equipment');
 const name=dialog.querySelector('[data-title]'),desc=dialog.querySelector('[data-description]'),status=dialog.querySelector('[role=status]'),apply=dialog.querySelector('[data-apply]'),remove=dialog.querySelector('[data-remove]');
 let equipped=null,selected='jian',phase=-1,queued=false,hit=false,sounded=false,current=null,bound=null,gripMesh=null;
 const selfContact=createWeaponContact(aim,remember);
 const spearHands=new WeakMap(),swordHands=new WeakMap();let drawnGrip=null;
 const cache=new Map(),trail=makeTrail(),saved=[],prevTip=V(),prevHeel=V();
 // Capture the visible grip before switching from the equipped weapon to the form.
 let activeForm=spearForm,entryArms=null,openingYaw=0;
 const armSeed=[null,null],support=[null,null],clothOffsets=[];
 const armNames=['R_Upperarm','R_Forearm','R_Hand','L_Upperarm','L_Forearm','L_Hand'];
 let traceReady=false,formTime=-1,beat=-1,visualOffset=null;
 function restore(){
  if(drawnGrip){for(const part of drawnGrip.parts)part.mesh.geometry=part.original;drawnGrip=null;}
  for(let i=saved.length-1;i>=0;i--)saved[i][0].quaternion.copy(saved[i][1]);saved.length=0;
  for(const [bone,pos,scale] of clothOffsets){bone.position.copy(pos);bone.scale.copy(scale);}clothOffsets.length=0;
  if(visualOffset){visualOffset.node.position.copy(visualOffset.position);visualOffset=null;}
  if(gripMesh){gripMesh.mesh.morphTargetInfluences[gripMesh.index]=gripMesh.before;gripMesh=null;}
 }
 function cancel(){selfContact.reset();restore();phase=-1;queued=hit=sounded=traceReady=false;trail.clear();if(current)current.group.visible=false;
  if(formTime>=0){formTime=beat=-1;entryArms=null;armSeed.fill(null);support.fill(null);current=cache.get(equipped)||null;bound=null;}
 }
 function refresh(){
  const item=arms[selected];name.textContent=item.move;desc.textContent=item.description;
  for(const b of dialog.querySelectorAll('[data-weapon]')){
   b.setAttribute('aria-pressed',String(selected===b.dataset.weapon));b.querySelector('small').textContent=b.dataset.weapon===equipped?'已装备':arms[b.dataset.weapon].type;
  }
  status.textContent=equipped?'手持 · '+arms[equipped].name:'当前空手';
  apply.textContent=selected===equipped?'已装备':'装备'+item.type;apply.disabled=selected===equipped;remove.disabled=!equipped;
  document.querySelector('#form-hint').textContent='Q '+(equipped==='jian'?swordForm.name:spearForm.name);
  document.querySelector('#attack-hint').textContent=equipped?'左键'+arms[equipped].move:'左键出拳';
 }
 function set(id){
  getActor()?.cancelPunch();cancel();current?.group.removeFromParent();bound=null;equipped=id;if(id)selected=id;
  if(id&&!cache.has(id))cache.set(id,makeWeapon(id));
  current=cache.get(id)||null;
  try{localStorage.setItem('jingcheng.weapon',id||'');if(id)localStorage.setItem('jingcheng.lastWeapon',id);}catch{}
  refresh();
 }
 open.onclick=()=>{if(!document.querySelector('dialog[open]')){clearKeys();refresh();dialog.showModal();}};
 for(const b of dialog.querySelectorAll('[data-weapon]'))b.onclick=()=>{selected=b.dataset.weapon;refresh();};
 function toggleWeapon(){
  if(open.disabled)return;
  if(equipped&&(!dialog.open||selected===equipped)){
   const name=arms[equipped].name;
   selected=equipped;
   set(null);
   return '已收回 · '+name;
  }
  if(formTime>=0)return;
  set(selected);
  return '已装备 · '+arms[selected].name;
 }
 apply.onclick=()=>set(selected);remove.onclick=()=>set(null);
 let stored;try{stored=localStorage.getItem('jingcheng.weapon');const last=localStorage.getItem('jingcheng.lastWeapon');if(Object.hasOwn(arms,last))selected=last;}catch{}
 set(stored==='dao'?'jian':Object.hasOwn(arms,stored)?stored:null);
 function beginForm(form){
  const actor=getActor();if(!actor||formTime>=0)return false;
  const startPose=armNames.map(name=>actor.bones[name].bone.quaternion.clone());
  actor.cancelPunch();cancel();entryArms=startPose;openingYaw=actor.root.rotation.y;
  const weaponId=form===spearForm?'spear':'jian';
  activeForm=form;
  if(!cache.has(weaponId))cache.set(weaponId,makeWeapon(weaponId));
  current=cache.get(weaponId);bound=null;formTime=0;beat=-1;
  return activeForm.name;
 }
 function startForm(){return beginForm(equipped==='jian'?swordForm:spearForm);}
 function formStep(dt,out){
  const next=Math.min(formTime+dt*activeForm.playbackRate,activeForm.duration);
  const distance=activeForm.travel(next)[0]-activeForm.travel(formTime)[0];
  getActor().root.rotation.y=openingYaw+activeForm.facing(next)[0];
  out.set(Math.sin(openingYaw)*distance,0,Math.cos(openingYaw)*distance);
 }
 function attack(){
  if(formTime>=0){if(activeForm===swordNormal)queued=true;return true;}
  if(!equipped)return false;
  if(equipped==='jian')return Boolean(beginForm(swordNormal));
  if(phase>=0)queued=true;else{phase=0;hit=sounded=traceReady=false;}
  return true;
 }
 function remember(b){saved.push([b,b.quaternion.clone()]);}
 function aim(b,end,goal){
  const origin=b.getWorldPosition(V()),dir=end.getWorldPosition(V()).sub(origin).normalize(),wanted=goal.clone().sub(origin).normalize();
  const q=new T.Quaternion().setFromUnitVectors(dir,wanted).multiply(b.getWorldQuaternion(new T.Quaternion()));
  remember(b);b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));
 }
 function arm(actor,side,goal,elbowOut){
  const joints=actor.bones,upper=joints[side+'_Upperarm'].bone,lower=joints[side+'_Forearm'].bone,hand=joints[side+'_Hand'].bone;
  if(!actor.bones.R_Finger2_0)return solve(upper,lower,hand,goal,elbowOut);
  solve(upper,lower,hand,goal,elbowOut);
  const lowerWorld=lower.getWorldQuaternion(new T.Quaternion());
  restrictRoll(upper,lower,joints[side+'_Upperarm'].rest);
  lower.quaternion.copy(lower.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(lowerWorld));
  restrictRoll(lower,hand,joints[side+'_Forearm'].rest);
  const wrist=hand.getWorldPosition(V());
  return wrist.addScaledVector(wrist.clone().sub(lower.getWorldPosition(V())).normalize(),.045);
 }
 function solve(upper,lower,hand,goal,elbowOut){
  const a=upper.getWorldPosition(V()),b=lower.getWorldPosition(V()),c=hand.getWorldPosition(V());
  const l1=a.distanceTo(b),l2=b.distanceTo(c),dir=goal.clone().sub(a).normalize(),d=T.MathUtils.clamp(a.distanceTo(goal),Math.abs(l1-l2)+.005,l1+l2-.004);
  const pole=elbowOut.clone().addScaledVector(dir,-elbowOut.dot(dir)).normalize(),along=(l1*l1-l2*l2+d*d)/(2*d);
  aim(upper,lower,a.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along))));
  aim(lower,hand,a.clone().addScaledVector(dir,d));
  const wrist=hand.getWorldPosition(V());
  return wrist.addScaledVector(wrist.clone().sub(lower.getWorldPosition(V())).normalize(),.045);
 }
 function rotate(b,axis,angle){
  remember(b);
  const local=axis.clone().applyQuaternion(b.parent.getWorldQuaternion(new T.Quaternion()).invert());
  b.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(local,angle));
 }
 // Map a panel between two moving points. In these rigs local Y runs down the cloth.
 function panelSegment(bone,start,end,toStart,toEnd){
  const from=end.clone().sub(start),to=toEnd.clone().sub(toStart);
  if(from.lengthSq()<1e-6||to.lengthSq()<1e-6)return;
  const factor=T.MathUtils.clamp(to.length()/from.length(),.60,1.12);
  const rotation=new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize());
  const worldQ=bone.getWorldQuaternion(new T.Quaternion());
  clothOffsets.push([bone,bone.position.clone(),bone.scale.clone()]);remember(bone);
  bone.position.copy(bone.parent.worldToLocal(toStart.clone()));
  bone.quaternion.copy(bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(rotation).multiply(worldQ));
  bone.scale.y*=factor;
 }
 function drape(actor,side,kneeShift,ankleShift,forward){
  for(const panel of ['Front','Back']){
   const name=side+'_Skirt_'+panel,top=actor.bones[name]?.bone;
   if(!top)continue;
   const lower=actor.bones[name+'_Lower']?.bone;
   const outward=panel==='Front'?1:-1;
   const start=top.getWorldPosition(V());
   if(!lower){
    // Short jacket flaps only need to clear the raised thigh.
    const pitch=T.MathUtils.clamp(kneeShift.dot(forward)*1.6,-.30,.52);
    rotate(top,V().crossVectors(V(0,1,0),forward),-outward*Math.max(0,outward*pitch));
    continue;
   }
   const mid=lower.getWorldPosition(V());
   const targetMid=mid.clone().addScaledVector(kneeShift,.83);
   targetMid.addScaledVector(forward,outward*.30*Math.abs(kneeShift.dot(forward)));
   panelSegment(top,start,mid,start,targetMid);
   // Correct the bottom half after the parent's transform, taking inherited scale into account.
   const now=lower.getWorldPosition(V()),length=start.distanceTo(mid)*1.10;
   const tip=lower.localToWorld(V(0,length/Math.max(.001,lower.getWorldScale(V()).y),0));
   const end=mid.clone().addScaledVector(mid.clone().sub(start).normalize(),length);
   const targetEnd=end.addScaledVector(ankleShift,.93).addScaledVector(forward,outward*.06*Math.min(1,kneeShift.length()*4));
   panelSegment(lower,now,tip,targetMid,targetEnd);
  }
 }
 function restrictRoll(bone,child,neutral){
  // Strip excess twist about the long axis without changing the limb's direction.
  const axis=bone.worldToLocal(child.getWorldPosition(V())).normalize();
  const delta=neutral.clone().invert().multiply(bone.quaternion);
  const component=delta.x*axis.x+delta.y*axis.y+delta.z*axis.z;
  const n=Math.hypot(component,delta.w);if(n<1e-6)return;
  const twist=new T.Quaternion(axis.x*component/n,axis.y*component/n,axis.z*component/n,delta.w/n);
  const bounded=.68*2*component*delta.w/(n*n);
  bone.quaternion.copy(neutral).multiply(delta.multiply(twist.invert())).multiply(new T.Quaternion().setFromAxisAngle(axis,bounded));
 }
 function poseFootwork(actor,time,headroom,weight){
  const [drop,travel,lift,turn,lean]=activeForm.stance(time),steps=activeForm.steps(time),j=actor.bones;
  const forward=V(0,0,1).applyQuaternion(actor.root.quaternion),across=V(1,0,0).applyQuaternion(actor.root.quaternion);
  const sideShift=turn*.10;
  const originals=weight<1?['L','R'].flatMap(side=>['Thigh','Calf','Foot'].map(part=>{const b=j[side+'_'+part].bone;return [b,b.quaternion.clone()];})):[];
  visualOffset={node:actor.visual,position:actor.visual.position.clone()};
  actor.visual.position.add(V(sideShift,Math.min(headroom,lift*.82)-drop*.82,travel));
  for(const [i,side] of ['L','R'].entries()){
   const hip=j[side+'_Thigh'].bone,knee=j[side+'_Calf'].bone,foot=j[side+'_Foot'].bone;
   const orientation=foot.getWorldQuaternion(new T.Quaternion());
   const oldKnee=knee.getWorldPosition(V()),oldFoot=foot.getWorldPosition(V());
   const liftY=Math.min(headroom,lift*.82),swingY=steps[2*i+1],clearance=liftY+swingY;
   const goal=oldFoot.clone().addScaledVector(forward,steps[2*i]-travel).addScaledVector(across,-sideShift);
   const slack=.12;
   if(clearance<.025){
    support[i]??=goal.clone();
    const drift=V(goal.x-support[i].x,0,goal.z-support[i].z);
    if(drift.length()>slack)support[i].addScaledVector(drift,1-slack/drift.length());
    goal.lerp(support[i],1-T.MathUtils.smoothstep(clearance,0,.025));
   }else support[i]=null;
   const base=actor.root.position.y-.01;
   const sole=actor.soleHeights[side];
   const surface=groundAt(goal.x,goal.z,base);
   const floor=Math.abs(surface-base)<.46?surface:base;
   const weight=T.MathUtils.smoothstep(time,0,.18)*(1-T.MathUtils.smoothstep(time,activeForm.duration-.23,activeForm.duration));
   const localY=oldFoot.y+drop*.82+swingY;
   goal.y=T.MathUtils.lerp(localY,floor+sole+.008+clearance,weight);
   solve(hip,knee,foot,goal,forward);
   remember(foot);
   const anklePitch=Math.min(.26,clearance*.75);
   orientation.premultiply(new T.Quaternion().setFromAxisAngle(across,anklePitch));
   foot.quaternion.copy(foot.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(orientation));
   const kneeShift=knee.getWorldPosition(V()).sub(oldKnee),ankleShift=foot.getWorldPosition(V()).sub(oldFoot);
   drape(actor,side,kneeShift,ankleShift,forward);
  }
  for(const [bone,original] of originals)bone.quaternion.slerp(original,1-weight);
  actor.visual.position.lerp(visualOffset.position,1-weight);
 }
 function poseStance(actor,time,headroom){
  const j=actor.bones,[,,,turn,lean]=activeForm.stance(time);
  const across=V(1,0,0).applyQuaternion(actor.root.quaternion);
  const footwork=activeForm===spearForm?1:1-T.MathUtils.smoothstep(actor.getState().blend,.015,.60);
  if(footwork>.001)poseFootwork(actor,time,headroom,footwork);
  else support.fill(null);
  const upper=activeForm.stance(Math.max(0,time-.038));
  const up=V(0,1,0);
  rotate(j.Spine01.bone,up,turn*.35);
  rotate(j.Spine01.bone,across,lean*.37);
  rotate(j.Spine02.bone,up,upper[3]*.43);
  rotate(j.Spine02.bone,across,upper[4]*.39);
  rotate(j.Head.bone,up,-upper[3]*.28);
  rotate(j.Head.bone,across,-upper[4]*.32);
 }
 function formGrip(actor,right,forward,time,dt){
  const rear=activeForm.grip(time),lead=activeForm.grip(time-.024),palms=[];
  const enter=T.MathUtils.smoothstep(time,0,.21),release=T.MathUtils.smoothstep(time,activeForm.duration-.25,activeForm.duration);
  for(const [index,side] of ['R','L'].entries()){
   const hands=index===0?rear:lead;
   const offset=index*3,j=actor.bones,upper=j[side+'_Upperarm'].bone,lower=j[side+'_Forearm'].bone,hand=j[side+'_Hand'].bone;
   const shoulder=upper.getWorldPosition(V()),elbow=lower.getWorldPosition(V()),wrist=hand.getWorldPosition(V());
   const length=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist);
   const target=right.clone().multiplyScalar(hands[offset]).addScaledVector(forward,hands[offset+2]);
   target.y+=hands[offset+1];
   if(j.R_Finger2_0){
    const reachAcross=hands[offset]*(side==='R'?-1:1);
    const front=.22+.31*T.MathUtils.smoothstep(reachAcross,0,.54);
    target.addScaledVector(forward,Math.max(0,front-target.dot(forward)));
   }
   target.clampLength(.51,.89).multiplyScalar(length).add(shoulder);
   // An outward pole remains transverse as the hands travel above the head.
   const pole=right.clone().multiplyScalar(side==='R'?1:-1).addScaledVector(forward,-.10);pole.y=-.10;
   const neutral=[upper.quaternion.clone(),lower.quaternion.clone(),hand.quaternion.clone()];
   // Transport the previous bend plane through the overhead turn. Re-aiming from
   // the idle arm every frame can choose opposite rolls near a half turn.
   if(armSeed[index]){
    remember(upper);remember(lower);
    upper.quaternion.copy(armSeed[index][0]);lower.quaternion.copy(armSeed[index][1]);
   }
   solve(upper,lower,hand,target,pole);
   const lowerWorld=lower.getWorldQuaternion(new T.Quaternion());
   restrictRoll(upper,lower,neutral[0]);
   lower.quaternion.copy(lower.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(lowerWorld));
   restrictRoll(lower,hand,neutral[1]);
   if(armSeed[index]){
    for(const [i,bone] of [upper,lower].entries()){
     const prior=armSeed[index][i],angle=prior.angleTo(bone.quaternion);
     if(angle>dt*14)bone.quaternion.slerp(prior,1-dt*14/angle);
    }
   }
   armSeed[index]=[upper.quaternion.clone(),lower.quaternion.clone()];

   remember(hand);hand.quaternion.slerp(j[side+'_Hand'].rest,.75);
   for(const [k,bone] of [upper,lower,hand].entries()){
    const entry=entryArms[offset+k],exit=equipped?entry:neutral[k];
    if(enter<1)bone.quaternion.slerp(entry,1-enter);
    if(release>0)bone.quaternion.slerp(exit,release);
   }
   const palm=hand.getWorldPosition(V());
   palms.push(palm.addScaledVector(palm.clone().sub(lower.getWorldPosition(V())).normalize(),.045));
  }
  return palms;
 }
 // The supplied hands are already cupped. Close their own finger joints along
 // each finger's natural bend plane, leaving the thumb opposed to the grip.
 const fingerCurls=new WeakMap();
 function closeFingers(actor,side){
  const hand=actor.bones[side+'_Hand'].bone;
  let curls=fingerCurls.get(hand);
  if(!curls){
   curls=[];
   for(let digit=0;digit<5;digit++){
    const bones=[0,1,2].map(i=>actor.bones[side+'_Finger'+digit+'_'+i].bone);
    const [a,b,c]=bones.map(bone=>bone.getWorldPosition(V()));
    const normal=b.sub(a).cross(c.sub(bones[1].getWorldPosition(V()))).normalize();
    for(const [index,angle] of (digit===0?[[0,.20],[1,.18]]:[[0,.54],[1,.43],[2,.22]])){
     const bone=bones[index],axis=normal.clone().applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert());
     curls.push([bone,new T.Quaternion().setFromAxisAngle(axis,angle)]);
    }
   }
   fingerCurls.set(hand,curls);
  }
  for(const [bone,q] of curls){remember(bone);bone.quaternion.multiply(q);}
 }
 // A shaft goes through the opening formed by the fingers, across the knuckles.
 function fingerGrip(actor,side){
  const hand=actor.bones[side+'_Hand'].bone;
  const finger=(i,segment)=>hand.worldToLocal(actor.bones[side+'_Finger'+i+'_'+segment].bone.getWorldPosition(V()));
  const center=finger(2,0).add(finger(2,1)).add(finger(2,2)).multiplyScalar(1/3);
  return {hand,center,axis:finger(4,0).sub(finger(1,0)).normalize()};
 }
 function gripFor(actor,isSword){
  const cache=isSword?swordHands:spearHands;
  let grip=cache.get(actor.model);
  if(!grip){
   grip={parts:[]};
   if(actor.bones.L_Finger2_0){
    for(const side of ['L','R']){
     grip[side]=fingerGrip(actor,side);
    }
   }else actor.model.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const src=mesh.geometry,geo=new T.BufferGeometry();
    geo.attributes={...src.attributes};geo.setIndex(src.index);geo.groups=src.groups;
    geo.morphAttributes=src.morphAttributes;geo.morphTargetsRelative=src.morphTargetsRelative;
    closePunchHands(mesh,geo,grip,isSword?['R']:['L','R']);
    grip.parts.push({mesh,original:src,geo});
   });
   cache.set(actor.model,grip);
  }
  drawnGrip=grip;for(const part of grip.parts)part.mesh.geometry=part.geo;
  return grip;
 }
 function spearGrip(actor,axis){
  const grip=gripFor(actor,false);
  const hands=[grip.R,grip.L],wrists=hands.map(p=>p.hand.getWorldPosition(V()));
  const baseline=wrists[1].clone().sub(wrists[0]);
  // Keep room for both hands when an entry pose draws the wrists together.
  if(baseline.length()<.18){
   const forward=V(0,0,1).applyQuaternion(actor.root.quaternion);
   const outward=actor.bones.L_Upperarm.bone.getWorldPosition(V()).sub(actor.bones.R_Upperarm.bone.getWorldPosition(V())).normalize();
   arm(actor,'L',wrists[0].clone().addScaledVector(axis,.23),outward.addScaledVector(forward,-.2));
   hands[1].hand.getWorldPosition(wrists[1]);baseline.copy(wrists[1]).sub(wrists[0]);
  }
  const span=baseline.length(),line=baseline.clone().normalize();
  const rootQ=actor.bones.R_Finger2_0 ? actor.root.getWorldQuaternion(new T.Quaternion()) : null;
  const ready=formTime<0&&phase<0;
  const frames=hands.map(({hand,center,axis:local},i)=>{
   remember(hand);
   const q=hand.getWorldQuaternion(new T.Quaternion()).normalize();
   const direction=local.clone().applyQuaternion(q);
   if(direction.dot(line)<0)direction.negate();
   let held;
   if(rootQ){
    // Use the same side of the curled fingers throughout a swing. The animated
    // forearm can roll past 90 degrees without changing how the palm holds the shaft.
    if(!hands[i].holdFrame||(ready&&!hands[i].holdFrame.ready)){
     const inverse=rootQ.clone().invert();
     hands[i].holdFrame={ready,axis:line.clone().applyQuaternion(inverse),
      wrist:inverse.multiply(new T.Quaternion().setFromUnitVectors(direction,line)).multiply(q)};
    }
    const ref=hands[i].holdFrame;
    const turn=new T.Quaternion().setFromUnitVectors(ref.axis.clone().applyQuaternion(rootQ),line);
    held=turn.multiply(rootQ).multiply(ref.wrist);
   }else held=new T.Quaternion().setFromUnitVectors(direction,line).multiply(q);
   const offset=hand.localToWorld(center.clone()).sub(wrists[i]).applyQuaternion(q.invert()).applyQuaternion(held);
   return {q:held,offset};
  });
  // In a frame parallel to the shaft only the transverse offsets separate the
  // wrists. Rotate that wrist-to-wrist segment onto the posed skeleton.
  const radial=frames.map(f=>f.offset.clone().addScaledVector(line,-f.offset.dot(line)));
  const maxGap=.86*span;
  if(radial[0].distanceTo(radial[1])>maxGap){
   const [a,b]=radial.map(v=>v.length());
   const limit=Math.acos(T.MathUtils.clamp((a*a+b*b-maxGap*maxGap)/(2*a*b),-1,1));
   const angle=Math.atan2(V().crossVectors(...radial).dot(line),radial[0].dot(radial[1]));
   const correction=(angle-T.MathUtils.clamp(angle,-limit,limit))/2;
   frames.forEach((f,i)=>{
    const roll=new T.Quaternion().setFromAxisAngle(line,i===0?correction:-correction);
    f.q.premultiply(roll);f.offset.applyQuaternion(roll);
   });
  }
  const transverse=frames[0].offset.clone().sub(frames[1].offset);
  transverse.addScaledVector(line,-transverse.dot(line));
  const axial=Math.sqrt(Math.max(0,span*span-transverse.lengthSq()));
  const segment=transverse.addScaledVector(line,axial).normalize();
  const align=new T.Quaternion().setFromUnitVectors(segment,line);
  for(const [i,{hand}] of hands.entries()){
   hand.quaternion.copy(hand.parent.getWorldQuaternion(new T.Quaternion()).invert()).multiply(align).multiply(frames[i].q).normalize();
  }
  const rear=hands[0].hand.localToWorld(hands[0].center.clone());
  axis.copy(hands[1].hand.localToWorld(hands[1].center.clone()).sub(rear)).normalize();
  return rear;
 }
 function update(dt,world,stowed,headroom=Infinity){
  if(!current)return;
  const actor=getActor();if(!actor)return;
  if(stowed){cancel();return;}
  if(bound!==actor.root){
   bound=actor.root;selfContact.reset();
   const fist=actor.model.getObjectByProperty('isSkinnedMesh',true);
   current.fist=fist?.morphTargetDictionary?.Fist===undefined?null:fist;
  }
  if(current.group.parent!==world)world.add(current.group);
  current.group.visible=true;
  const form=formTime>=0;
  if(form){
   const previousTime=formTime;
   formTime+=dt*activeForm.playbackRate;
   if(formTime>=activeForm.duration-1e-8){const repeat=activeForm===swordNormal&&queued;cancel();if(current)update(0,world,false);if(repeat)beginForm(swordNormal);return;}
   poseStance(actor,formTime,headroom);
   const active=activeForm.beats.findIndex(([start,end])=>formTime>=start&&(formTime<=end||previousTime<start));
   if(active!==beat){beat=active;hit=sounded=false;}
  }
  if(phase>=0){
   phase+=dt/arms[equipped].duration;
   if(phase>=1){phase=queued?phase-1:-1;queued=hit=sounded=traceReady=false;}
  }
  const t=Math.max(0,phase),isSword=equipped==='jian',root=actor.root;

  const spine=actor.bones.Spine01.bone;
  if(phase>=0){
   const twist=curve(t,isSword?[[0,0],[.34,.13],[.67,-.19],[1,0]]:[[0,0],[.38,.05],[.67,-.09],[1,0]])[0];
   remember(spine);
   const vertical=V(0,1,0).applyQuaternion(spine.parent.getWorldQuaternion(new T.Quaternion()).invert());
   spine.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(vertical,twist));
  }
  const a=actor.bones.R_Upperarm.bone.getWorldPosition(V()),b=actor.bones.L_Upperarm.bone.getWorldPosition(V());
  const forward=V(0,0,1).applyQuaternion(root.quaternion),right=V(1,0,0).applyQuaternion(root.quaternion);
  if(a.clone().sub(b).dot(right)<0)right.negate();
  const chest=a.clone().lerp(b,.5),size=a.distanceTo(b);
  const armored=!!actor.bones.R_Finger2_0;
  const reach=T.MathUtils.clamp(size/.34,.88,1.12);
  let r,axis;
  if(form){
   // The grip frame follows the shoulders as the chest turns.
   const lateral=a.clone().sub(b);lateral.y=0;lateral.normalize();
   const facing=V().crossVectors(lateral,V(0,1,0)).normalize();
   if(facing.dot(forward)<0)facing.negate();
   const [rear,lead]=formGrip(actor,lateral,facing,formTime,dt*activeForm.playbackRate);
   r=rear;
   if(activeForm.blade){
    const [az,el]=activeForm.blade(formTime);
    axis=facing.clone().multiplyScalar(Math.cos(az)*Math.cos(el)).addScaledVector(lateral,Math.sin(az)*Math.cos(el));axis.y=Math.sin(el);
   }else if(armored){
    // Both wrists work on one rigid shaft. Use the keyed lift and sweep for its
    // direction even when a retargeted overhead pose brings the wrists together.
    const grip=activeForm.grip(formTime);
    const leadWrist=actor.bones.L_Hand.bone.getWorldPosition(V());
    const leadElbow=actor.bones.L_Forearm.bone.getWorldPosition(V());
    const length=b.distanceTo(leadElbow)+leadElbow.distanceTo(leadWrist);
    axis=lateral.clone().multiplyScalar((grip[3]-grip[0])*length-size)
     .addScaledVector(facing,Math.max(.24*reach,(grip[5]-grip[2])*length));
    axis.y=(grip[4]-grip[1])*length;
    axis.normalize();
    const slide=T.MathUtils.smoothstep(formTime,0,.30)*(1-T.MathUtils.smoothstep(formTime,activeForm.duration-.35,activeForm.duration));
    const rearWrist=actor.bones.R_Hand.bone.getWorldPosition(V());
    const guide=leadWrist.lerp(rearWrist.addScaledVector(axis,.37*reach),slide);
    arm(actor,'L',guide,lateral.clone().negate().add(V(0,-.65,0)));
   }else axis=lead.sub(rear).normalize();
  }else{
   const [x,y,z,az,el]=curve(t,isSword?slash:thrust);
   const gripClearance=armored&&!isSword ? .075*reach : 0;
   const goal=chest.clone().addScaledVector(right,x*reach+gripClearance).addScaledVector(forward,z*reach+(armored?.10:0)+gripClearance);goal.y+=y*reach;
   axis=forward.clone().multiplyScalar(Math.cos(az)*Math.cos(el)).addScaledVector(right,Math.sin(az)*Math.cos(el));axis.y=Math.sin(el);
   r=arm(actor,'R',goal,right.clone().add(V(0,-1,0)));
   if(isSword){
    const guard=chest.clone().addScaledVector(right,-.23*reach).addScaledVector(forward,(.19+.045*Math.sin(t*Math.PI))*reach);guard.y-=.25*reach;
    arm(actor,'L',guard,right.clone().negate().add(V(0,-1,0)));
   }else{
    const guide=r.clone().addScaledVector(axis,.43*reach);
    const l=arm(actor,'L',guide,right.clone().negate().add(V(0,-1,0)));
    axis.copy(l.sub(r)).normalize();
   }
  }
  if(armored){
   closeFingers(actor,'R');
   if(!isSword)closeFingers(actor,'L');
  }
  if(!isSword)r=spearGrip(actor,axis);
  else{
   const grip=gripFor(actor,true).R;
   const {hand,center}=grip,channel=grip.axis.clone();
   const q=hand.getWorldQuaternion(new T.Quaternion()),from=channel.clone().applyQuaternion(q);
   if(from.dot(axis)<0)from.negate();
   remember(hand);
   const turned=hand.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(new T.Quaternion().setFromUnitVectors(from,axis)).multiply(q).normalize();
   const neutral=actor.bones.R_Hand.rest,angle=neutral.angleTo(turned);
   hand.quaternion.copy(neutral).slerp(turned,Math.min(1,.95/Math.max(.001,angle)));
   const held=channel.applyQuaternion(hand.getWorldQuaternion(new T.Quaternion()));
   if(held.dot(axis)<0)held.negate();
   const correction=new T.Quaternion().setFromUnitVectors(held,axis);
   const margin=Math.min(1,.13/Math.max(.001,held.angleTo(axis)));
   axis.copy(held.applyQuaternion(new T.Quaternion().slerp(correction,margin))).normalize();
   r=hand.localToWorld(center.clone());
  }
  if(isSword&&armored&&current.fist){const mesh=current.fist,index=mesh.morphTargetDictionary.Fist;gripMesh={mesh,index,before:mesh.morphTargetInfluences[index]};mesh.morphTargetInfluences[index]=.85;}
  const leadGrip=isSword?null:drawnGrip.L.hand.localToWorld(drawnGrip.L.center.clone());
  const across=selfContact.resolve(actor,r,axis,right,forward,current.contactShape,leadGrip,dt);
  current.group.position.copy(r);
  // The cutting edge lies in the sweep plane. The tassel follows the acceleration.
  current.group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(across,axis,across.clone().cross(axis)));
  current.cords.rotation.z=form?.68*Math.sin(formTime*13)*Math.min(1,formTime*7,(activeForm.duration-formTime)*6):(isSword?.43:.64)*Math.sin(t*Math.PI*2)*Math.sin(t*Math.PI);
  current.group.updateMatrixWorld(true);
  const tip=current.group.localToWorld(current.tip.clone()),heel=current.group.localToWorld(current.heel.clone());
  const live=form?beat>=0:phase>=(isSword?.39:.41)&&phase<=(isSword?.76:.72);
  if(live&&!sounded){
   sounded=true;
   if(form&&activeForm===swordNormal)swing(beat===0?'jian-first':'jian-return',(formTime-activeForm.beats[beat][0])/activeForm.playbackRate);
   else swing(isSword?'jian':'spear');
  }
  if(live&&traceReady&&!hit){
   // Test the moving edge and the current blade segment, including low frame rates.
   const kind=form&&activeForm!==swordNormal?(isSword?'combo-jian':'combo-spear'):equipped,side=form&&beat===0?-1:1,range=isSword?2.1:2.7;
   const edgeStart=form?r.clone().lerp(heel,.42):heel;
   hit=contact(edgeStart,tip,side,range,kind)||contact(prevTip,tip,side,range,kind)||contact(prevHeel,heel,side,range,kind);
  }
  trail.update(world,form?(activeForm===swordNormal?'sword-normal':isSword?'sword-form':'combo'):equipped,dt,live||(form&&!isSword&&((formTime>1.26&&formTime<1.72)||(formTime>5.09&&formTime<5.67))),tip,heel,right);
  prevTip.copy(tip);prevHeel.copy(heel);traceReady=form||phase>=0;
 }
 return {restore,cancel,attack,startForm,formStep,update,toggleWeapon,get visibleWeapon(){return !!current?.group.visible;},get inForm(){return formTime>=0;},get mobileForm(){return formTime>=0&&activeForm!==spearForm;},
  followHeading(yaw){openingYaw=yaw-activeForm.facing(formTime)[0];}};
}
