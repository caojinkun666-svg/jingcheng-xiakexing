import * as T from 'three';

const vec=()=>new T.Vector3();
const clamp=T.MathUtils.clamp;
const nearZero=1e-10;

// Closest points on finite segments, including parallel segments and sphere end caps.
function segmentContact(a,b,c,d,weaponPoint,bodyPoint){
 const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=d.x-c.x,vy=d.y-c.y,vz=d.z-c.z;
 const wx=a.x-c.x,wy=a.y-c.y,wz=a.z-c.z;
 const aa=ux*ux+uy*uy+uz*uz,bb=ux*vx+uy*vy+uz*vz,cc=vx*vx+vy*vy+vz*vz;
 const dd=ux*wx+uy*wy+uz*wz,ee=vx*wx+vy*wy+vz*wz,den=aa*cc-bb*bb;
 let s=den>nearZero?clamp((bb*ee-cc*dd)/den,0,1):0;
 const t=cc>nearZero?clamp((bb*s+ee)/cc,0,1):0;
 s=aa>nearZero?clamp((bb*t-dd)/aa,0,1):0;
 weaponPoint.set(a.x+ux*s,a.y+uy*s,a.z+uz*s);
 bodyPoint.set(c.x+vx*t,c.y+vy*t,c.z+vz*t);
}

export function createWeaponContact(aim,remember){
 const normal=vec(),lever=vec(),turn=vec(),u=vec(),v=vec(),w=vec();
 const point=vec(),onWeapon=vec(),onBody=vec(),rotation=new T.Quaternion(),dq=new T.Quaternion();
 const pivot=vec(),restPivot=vec(),origin=vec(),heading=vec(),baseCross=vec(),cross=vec();
 const translation=vec(),savedRotation=new T.Quaternion(),armPoint=vec(),oldPoint=vec();
 const axes=[new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,0,1)];
 const lagPivot=vec(),lagAxis=vec(),inertialShift=vec(),inertialTurn=new T.Quaternion();let started=false;
 const lastShift=vec(),lastRotation=new T.Quaternion(),localRotation=new T.Quaternion();
 const up=new T.Vector3(0,1,0),unitQ=new T.Quaternion();
 const limbs=['R','L'].map(side=>({side,shoulder:vec(),baseElbow:vec(),baseWrist:vec(),elbow:vec(),wrist:vec(),
  pole:vec(),originalHand:new T.Quaternion(),target:vec(),foreEnd:vec()}));
 const joints=Object.fromEntries(['Head','Spine01','Spine02','L_Thigh','R_Thigh','L_Calf','R_Calf','L_Foot','R_Foot'].map(n=>[n,vec()]));
 const pelvis=vec(),shoulders=vec(),crown=vec(),chestLow=vec(),freeHand=vec();
 const bodies=[],parts=[];
 function reset(){lastShift.set(0,0,0);lastRotation.identity();started=false;}
 function constrain(point,n,depth,body,fraction){
  lever.subVectors(point,pivot);
  translation.copy(n);turn.crossVectors(lever,n);
  const onArm=body?.arm?.held;
  if(onArm){
   // The elbow and wrist also move when the grip moves. Subtract their response
   // from the contact gradient, otherwise a shaft can chase its own forearm.
   const epsilon=.00025,arm=body.arm;
   oldPoint.copy(body.a).lerp(body.b,fraction);
   savedRotation.copy(rotation);
   for(let i=0;i<3;i++){
    const basis=axes[i];
    pivot.addScaledVector(basis,epsilon);predict(arm);
    const move=armPoint.copy(body.a).lerp(body.b,fraction).sub(oldPoint).dot(n)/epsilon;
    translation.setComponent(i,translation.getComponent(i)-move);
    pivot.addScaledVector(basis,-epsilon);
    rotation.copy(savedRotation).premultiply(dq.setFromAxisAngle(basis,epsilon));predict(arm);
    const twist=armPoint.copy(body.a).lerp(body.b,fraction).sub(oldPoint).dot(n)/epsilon;
    turn.setComponent(i,turn.getComponent(i)-twist);
    rotation.copy(savedRotation);
   }
  }
  const inverseInertia=onArm?68:10;
  const step=Math.min(depth,.07)/Math.max(.15,translation.lengthSq()+inverseInertia*turn.lengthSq());
  pivot.addScaledVector(translation,Math.min(step,.06/Math.max(.0001,translation.length())));
  const spin=turn.length()*step*inverseInertia;
  if(spin>1e-7)rotation.premultiply(dq.setFromAxisAngle(turn.normalize(),Math.min(.22,spin))).normalize();
 }
 function predict(arm){
  const {shoulder,baseWrist,target,wrist,elbow,pole,foreEnd}=arm;
  if(arm.held){
   target.copy(baseWrist).sub(restPivot).applyQuaternion(rotation).add(pivot);
   const line=u.subVectors(target,shoulder),dist=line.length();
   if(dist>1e-8)line.divideScalar(dist);else line.set(0,-1,0);
   const span=T.MathUtils.clamp(dist,arm.minReach,arm.maxReach);
   wrist.copy(shoulder).addScaledVector(line,span);
   const along=(arm.upperLength**2-arm.lowerLength**2+span**2)/(2*span);
   const bend=v.copy(pole).addScaledVector(line,-pole.dot(line));
   if(bend.lengthSq()<1e-7){
    const fallback=Math.abs(line.y)<.9?up:axes[0];
    bend.copy(fallback).addScaledVector(line,-fallback.dot(line));
   }
   elbow.copy(shoulder).addScaledVector(line,along).addScaledVector(bend.normalize(),Math.sqrt(Math.max(0,arm.upperLength**2-along**2)));
  }else{wrist.copy(baseWrist);elbow.copy(arm.baseElbow);}
  // The grip channel between the fingers is an intentional contact.
  foreEnd.copy(elbow).lerp(wrist,arm.held ? .79 : .94);
 }
 function refreshParts(baseGrip,axis,shape){
  heading.copy(axis).applyQuaternion(rotation);
  origin.copy(baseGrip).sub(restPivot).applyQuaternion(rotation).add(pivot);
  cross.copy(baseCross).applyQuaternion(rotation);
  for(const p of parts){
   const {from,to,side=0}=shape[p.index];
   p.a.copy(origin).addScaledVector(heading,from).addScaledVector(cross,-side);
   p.b.copy(origin).addScaledVector(heading,to).addScaledVector(cross,side);
  }
 }
 function resolve(actor,baseGrip,axis,bodyRight,front,shape,leadGrip,dt){
  const twoHanded=Boolean(leadGrip);
  const bones=actor.bones,rootQ=actor.root.quaternion;
  for(const [name,point] of Object.entries(joints))bones[name].bone.getWorldPosition(point);
  for(const arm of limbs){
   const side=arm.side;
   arm.upper=bones[side+'_Upperarm'].bone;arm.lower=bones[side+'_Forearm'].bone;arm.hand=bones[side+'_Hand'].bone;
   arm.held=side==='R'||twoHanded;
   arm.upper.getWorldPosition(arm.shoulder);arm.lower.getWorldPosition(arm.baseElbow);arm.hand.getWorldPosition(arm.baseWrist);
   arm.hand.getWorldQuaternion(arm.originalHand);
   arm.upperLength=arm.shoulder.distanceTo(arm.baseElbow);arm.lowerLength=arm.baseElbow.distanceTo(arm.baseWrist);
   arm.minReach=Math.max(.001,Math.abs(arm.upperLength-arm.lowerLength)+.0001);
   arm.maxReach=arm.upperLength+arm.lowerLength-.0001;
   const line=u.subVectors(arm.baseWrist,arm.shoulder).normalize();
   arm.pole.subVectors(arm.baseElbow,arm.shoulder).addScaledVector(line,-w.subVectors(arm.baseElbow,arm.shoulder).dot(line)).normalize();
  }
  const [r,l]=limbs,scale=T.MathUtils.clamp(actor.eyeHeight/1.65,.82,1.15);
  shoulders.copy(r.shoulder).lerp(l.shoulder,.5);pelvis.copy(joints.L_Thigh).lerp(joints.R_Thigh,.5);
  chestLow.copy(shoulders).lerp(pelvis,.23);
  crown.copy(joints.Head).addScaledVector(up,.105*scale);
  let count=0;
  function capsule(a,b,radius,arm=null){
   const entry=bodies[count]??(bodies[count]={});count++;
   entry.a=a;entry.b=b;entry.r=radius;entry.arm=arm;
  }
  capsule(joints.Head,crown,.115*scale);
  capsule(chestLow,shoulders,.148*scale);
  capsule(joints.Spine01,chestLow,.151*scale);
  capsule(pelvis,joints.Spine01,.142*scale);
  for(const arm of limbs){
   const side=arm.side+'_';
   capsule(joints[side+'Thigh'],joints[side+'Calf'],.085*scale);
   capsule(joints[side+'Calf'],joints[side+'Foot'],.059*scale);
   capsule(arm.shoulder,arm.elbow,.062*scale,arm);
   capsule(arm.elbow,arm.foreEnd,.050*scale,arm);
  }
  if(!twoHanded){
   freeHand.copy(l.baseWrist).addScaledVector(u.subVectors(l.baseWrist,l.baseElbow).normalize(),.053*scale);
   capsule(l.wrist,freeHand,.048*scale);
  }
  bodies.length=count;
  if(parts.length!==shape.length){
   parts.length=0;
   for(let i=0;i<shape.length;i++)parts.push({a:vec(),b:vec(),index:i});
  }
  baseCross.copy(bodyRight).addScaledVector(axis,-bodyRight.dot(axis));
  if(baseCross.lengthSq()<1e-6)baseCross.crossVectors(up,axis);
  baseCross.normalize();
  restPivot.copy(baseGrip);
  if(twoHanded)restPivot.lerp(leadGrip,.5);
  // Warm-start in character space. On release a contact settles toward the authored pose.
  if(!started||dt<=0){lagPivot.copy(restPivot);lagAxis.copy(axis);started=true;}
  const follow=1-Math.exp(-dt/(twoHanded ? .038 : .024));
  lagPivot.lerp(restPivot,follow);
  inertialShift.subVectors(lagPivot,restPivot).clampLength(0,twoHanded ? .022 : .014);
  lagPivot.copy(restPivot).add(inertialShift);
  lagAxis.lerp(axis,follow).normalize();if(lagAxis.lengthSq()<.5)lagAxis.copy(axis);
  inertialTurn.setFromUnitVectors(axis,lagAxis);
  const angle=unitQ.angleTo(inertialTurn),limit=twoHanded ? .10 : .065;
  if(angle>limit)inertialTurn.slerp(unitQ,1-limit/angle);
  lagAxis.copy(axis).applyQuaternion(inertialTurn);
  // On the articulated two-hand grip both wrists depend on the same shaft.
  // Project its inertial pose directly. Recycling the previous IK correction
  // pushes the resting shaft back and forth between the hip and forearm.
  const decay=twoHanded&&bones.R_Finger2_0 ? 0 : Math.exp(-22*dt);
  pivot.copy(lastShift).applyQuaternion(rootQ).multiplyScalar(decay).add(restPivot).add(inertialShift);
  rotation.copy(rootQ).multiply(lastRotation).multiply(dq.copy(rootQ).invert()).slerp(unitQ,1-decay).multiply(inertialTurn);
  for(let i=0;i<52;i++){
   for(const arm of limbs)predict(arm);
   refreshParts(baseGrip,axis,shape);
   let deepest=.00045;
   let found=false,body=null,fraction=0;
   for(const p of parts){
    const radius=shape[p.index].radius;
    for(const b of bodies){
     segmentContact(p.a,p.b,b.a,b.b,onWeapon,onBody);
     const dist=onWeapon.distanceTo(onBody),depth=radius+b.r-dist;
     if(depth<=deepest)continue;
     deepest=depth;point.copy(onWeapon);body=b;
     if(b.arm?.held){
      const ab=u.subVectors(b.b,b.a);
      fraction=clamp(v.subVectors(onBody,b.a).dot(ab)/Math.max(nearZero,ab.lengthSq()),0,1);
     }
     if(dist>1e-6)normal.subVectors(onWeapon,onBody).divideScalar(dist);else normal.copy(front);
     found=true;
    }
   }
   for(const arm of limbs){
    if(!arm.held)continue;
    const error=u.subVectors(arm.wrist,arm.target),dist=error.length();
    if(dist<=deepest)continue;
    deepest=dist;body=null;point.copy(arm.target);normal.copy(error).divideScalar(dist);found=true;
   }
   if(!found)break;
   constrain(point,normal,deepest+.00025,body,fraction);
  }
  lastShift.subVectors(pivot,restPivot).sub(inertialShift).applyQuaternion(dq.copy(rootQ).invert());
  lastRotation.copy(dq).multiply(rotation).multiply(inertialTurn.invert()).multiply(rootQ).normalize();
  if(pivot.distanceToSquared(restPivot)<1e-10&&Math.abs(rotation.w)>.99999999){return baseCross;}
  for(const arm of limbs){
   if(!arm.held)continue;
   predict(arm);
   aim(arm.upper,arm.lower,arm.elbow);
   aim(arm.lower,arm.hand,arm.wrist);
   remember(arm.hand);
   arm.hand.quaternion.copy(arm.hand.parent.getWorldQuaternion(localRotation).invert()).multiply(rotation).multiply(arm.originalHand).normalize();
  }
  refreshParts(baseGrip,axis,shape);
  // Reconstruct the grip from the actual wrists even at full extension.
  const rear=baseGrip.sub(r.baseWrist).applyQuaternion(rotation).add(r.hand.getWorldPosition(u));
  if(twoHanded){
   const lead=v.copy(leadGrip).sub(l.baseWrist).applyQuaternion(rotation).add(l.hand.getWorldPosition(w));
   axis.subVectors(lead,rear).normalize();
  }else axis.copy(heading);
  cross.addScaledVector(axis,-cross.dot(axis)).normalize();
  return cross;
 }
 return {resolve,reset};
}

