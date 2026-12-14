import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {shapePlayerGait,walkingRobe,runStrideLengths} from './player-gait.js?v=165';
import {residentWalk} from './resident-walk.js?v=44';
import {clone} from './vendor/SkeletonUtils.js';
const sources=new Map(),up=new T.Vector3(0,1,0),tau=Math.PI*2;
// Dimensions and shoe vertices belong to the source bind pose. Instances keep their own skeleton.
const sourceBounds=new WeakMap(),sourceSoles=new WeakMap(),identityMatrix=new T.Matrix4();
function shoeSamples(meshes,left,right,height){
 const bySide={L:[],R:[]},point=new T.Vector3();
 for(const [meshIndex,mesh] of meshes.entries()){
  for(let i=0;i<mesh.geometry.attributes.position.count;i+=19){
   mesh.getVertexPosition(i,point);mesh.localToWorld(point);
   const side=point.distanceToSquared(left)<point.distanceToSquared(right)?'L':'R';
   bySide[side].push({meshIndex,i,y:point.y/height});
  }
 }
 for(const side of ['L','R']){
  bySide[side].sort((a,b)=>a.y-b.y);
  bySide[side]=bySide[side].slice(0,240);
 }
 return bySide;
}

export async function loadActor(scene,{url='assets/hero.glb',height=1.82,groundAt=()=>.08,carry=false,frontYaw=null,authored=false,animations=null,walkStyle=null,gaits=null,walkSeed=0,onFootfall=()=>{},onStrike=()=>{},onContact=()=>false}={}){
 if(!sources.has(url))sources.set(url,new GLTFLoader().loadAsync(url).catch(error=>{sources.delete(url);throw error;}));const data=await sources.get(url),root=new T.Group(),visual=new T.Group(),model=clone(data.scene);root.add(visual);visual.add(model);scene.add(root);model.updateMatrixWorld(true);
 let bounds=sourceBounds.get(data);
 if(!bounds){bounds=new T.Box3().setFromObject(model);sourceBounds.set(data,bounds);}
 const size=bounds.getSize(new T.Vector3()),c=bounds.getCenter(new T.Vector3()),scale=height/size.y;model.scale.multiplyScalar(scale);model.position.set(-c.x*scale,-bounds.min.y*scale,-c.z*scale);root.updateMatrixWorld(true);
 const bones={},meshes=[];model.traverse(o=>{if(o.isBone)bones[o.name]={bone:o,rest:o.quaternion.clone()};if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.isSkinnedMesh)meshes.push(o);for(const m of Array.isArray(o.material)?o.material:[o.material]){if(m.transmission)m.transmission=0;m.roughness=Math.max(.65,m.roughness||0);}}});
 const pos=n=>bones[n].bone.getWorldPosition(new T.Vector3()),rigged=Boolean(bones.L_Thigh&&bones.R_Thigh&&bones.L_Foot&&bones.R_Foot);let forward=new T.Vector3(1,0,0);
 if(rigged){forward=pos('L_ToeBase').sub(pos('L_Foot')).add(pos('R_ToeBase').sub(pos('R_Foot')));forward.y=0;forward.normalize();}const modelYaw=frontYaw??Math.atan2(forward.x,forward.z);visual.rotation.y=-modelYaw;root.updateMatrixWorld(true);
 const legs={},soles=[];if(rigged){for(const side of ['L','R']){const hip=pos(side+'_Thigh'),knee=pos(side+'_Calf'),ankle=pos(side+'_Foot');legs[side]={hip:bones[side+'_Thigh'].bone,knee:bones[side+'_Calf'].bone,foot:bones[side+'_Foot'].bone,l1:hip.distanceTo(knee),l2:knee.distanceTo(ankle),restHip:root.worldToLocal(hip.clone()),restAnkle:root.worldToLocal(ankle.clone()),footQ:bones[side+'_Foot'].bone.getWorldQuaternion(new T.Quaternion()),soleOffset:.08};}
  const sharedPose=scene.matrixWorld.equals(identityMatrix);
  let samples=sharedPose?sourceSoles.get(data):null;
  if(!samples){
   samples=shoeSamples(meshes,pos('L_Foot'),pos('R_Foot'),height);
   if(sharedPose)sourceSoles.set(data,samples);
  }
  for(const side of ['L','R']){
   const candidates=samples[side].filter(p=>p.y*height<.09),count=Math.min(20,candidates.length);
   for(let k=0;k<count;k++){
    const {meshIndex,i,y}=candidates[Math.floor(k*candidates.length/count)];
    soles.push({m:meshes[meshIndex],i,y:y*height,side});
   }
   const low=count?candidates[0].y*height:0;
   legs[side].soleOffset=Math.max(.025,legs[side].restAnkle.y-low);
  }
 }
 let phase=0,blend=0,minClearance=0,correction=0,lastSpeed=0,airHeight=0;const tmpQ=new T.Quaternion();
 function setWorldQ(b,q){const parentQ=b.parent.getWorldQuaternion(new T.Quaternion()).invert();b.quaternion.copy(parentQ.multiply(q));b.updateWorldMatrix(false,true);}
 function rotateSegment(b,current,target){const delta=new T.Quaternion().setFromUnitVectors(current.normalize(),target.normalize()),q=b.getWorldQuaternion(new T.Quaternion());setWorldQ(b,delta.multiply(q));}
 function bend(name,angle){const b=bones[name]?.bone;if(!b)return;const right=new T.Vector3(1,0,0).applyAxisAngle(up,root.rotation.y),q=new T.Quaternion().setFromAxisAngle(right,angle);setWorldQ(b,q.multiply(b.getWorldQuaternion(new T.Quaternion())));}
 if(walkStyle){
  if(!rigged)throw new Error('街坊模型缺少步行骨骼 '+walkStyle);
  return residentWalk(walkStyle,{root,visual,model,bones,rigged},height,groundAt,soles,walkSeed);
 }
 if(authored){
  const mixer=new T.AnimationMixer(model);
  const motion=animations??data.animations;
  // Ease the sparse torso keys across the short extension/recovery reversal.
  // Keep the wrist, arm and garment tracks at their authored times for contact.
  function steadyStrike(source){
   const clip=source.clone();
   for(const [i,track] of clip.tracks.entries()){
    const [name,property]=track.name.split('.');
    if(property!=='quaternion'||!['Spine01','Spine02','Neck','NeckTwist01'].includes(name)||!bones[name])continue;
    const sample=track.createInterpolant(new Float32Array(4)),rest=bones[name].rest;
    const at=t=>new T.Quaternion().fromArray(sample.evaluate(t));
    const times=[],values=[],frames=Math.ceil(clip.duration*60);
    for(let frame=0;frame<=frames;frame++){
     const t=clip.duration*frame/frames;
     const shoulders=at(Math.max(0,t-.032)).slerp(at(Math.min(clip.duration,t+.032)),.5);
     const pose=at(t).slerp(shoulders,.65);
     times.push(t);rest.clone().slerp(pose,.56).toArray(values,values.length);
    }
    clip.tracks[i]=new T.QuaternionKeyframeTrack(track.name,times,values);
   }
   // Transfer the removed torso turn to the shoulders so the knuckles keep
   // the reach and direction of the original clip on each character's skeleton.
   const sampler=(tracks,name)=>tracks.find(t=>t.name===name+'.quaternion').createInterpolant(new Float32Array(4));
   const spines=['Spine01','Spine02'];
   const original=spines.map(n=>sampler(source.tracks,n)),steady=spines.map(n=>sampler(clip.tracks,n));
   const rotation=(sample,t)=>new T.Quaternion().fromArray(sample.evaluate(t));
   for(const side of ['L','R']){
    const name=side+'_Clavicle',index=clip.tracks.findIndex(t=>t.name===name+'.quaternion');
    if(index<0)continue;
    const clavicle=sampler(source.tracks,name),times=clip.tracks.find(t=>t.name==='Spine02.quaternion').times,values=[];
    for(const t of times){
     const before=rotation(original[0],t).multiply(rotation(original[1],t));
     const after=rotation(steady[0],t).multiply(rotation(steady[1],t));
     after.invert().multiply(before).multiply(rotation(clavicle,t)).normalize().toArray(values,values.length);
    }
    clip.tracks[index]=new T.QuaternionKeyframeTrack(name+'.quaternion',times,values);
   }
   return clip;
  }
  const strikes=['Punch_R','Punch_L'].map(name=>T.AnimationClip.findByName(motion,name)).filter(Boolean).map(steadyStrike);
  const upperTracks=new Set(strikes.flatMap(clip=>clip.tracks.map(track=>track.name)));
  function gait(name){
   const original=T.AnimationClip.findByName(motion,name);
   if(!original)throw new Error('主角模型缺少动作 '+name);
   const clip=shapePlayerGait(original,bones,gaits?.[name]);
   // Split only the tracks also keyed by a strike. The legs keep their normal walk/run weights.
   const loose=clip.tracks.filter(track=>/^(?:B_skirt_|[LRF]_ribbon|Hair_)/.test(track.name));
   const gaitTracks=clip.tracks.filter(track=>!upperTracks.has(track.name)&&!loose.includes(track));
   const armTracks=clip.tracks.filter(track=>upperTracks.has(track.name));
   const base=mixer.clipAction(new T.AnimationClip(name,clip.duration,gaitTracks)).play();
   const arms=armTracks.length?mixer.clipAction(new T.AnimationClip(name+'Upper',clip.duration,armTracks)).play():null;
   const cloth=loose.length?mixer.clipAction(new T.AnimationClip(name+'Drape',clip.duration,loose)).play():null;
   return {base,arms,cloth};
  }
  const walkGait=gait('Walk'),runGait=gait('Run'),walk=walkGait.base,run=runGait.base;
  let strike=null,nextStrike=0,queued=false,connected=false,hasSample=false;
  let previousStrike=null,previousWeight=0;
  const lastFist=new T.Vector3(),fist=new T.Vector3(),forearm=new T.Vector3();
  function sampleContact(){
   if(!strike||connected||strike.time>.36)return;
   const right=strike.getClip().name==='Punch_R',arm=right?'R':'L';
   const wrist=bones[arm+'_Hand']?.bone,elbow=bones[arm+'_Forearm']?.bone;
   if(!wrist||!elbow)return;
   wrist.getWorldPosition(fist);elbow.getWorldPosition(forearm);
   fist.addScaledVector(forearm.sub(fist).normalize(),-.073);
   if(hasSample&&strike.time>=.17)connected=onContact(lastFist,fist,right?1:-1);
   lastFist.copy(fist);hasSample=true;
  }
  function punch(){
   if(!strikes.length)return;
   if(strike){queued=true;return;}
   connected=false;hasSample=false;
   strike=mixer.clipAction(strikes[nextStrike]).reset().setLoop(T.LoopOnce,1).setEffectiveWeight(0).play();
   strike.clampWhenFinished=true;
   nextStrike=(nextStrike+1)%strikes.length;
  }
  function cancelPunch(){
   strike?.stop();previousStrike?.stop();strike=previousStrike=null;queued=false;nextStrike=0;
  }
  function stepStrike(dt){
   if(!strike)return 0;
   const end=strike.getClip().duration,t=strike.time+dt;
   if(t>=end){
    if(queued&&strikes.length>1){
     previousStrike=strike;previousWeight=strike.getEffectiveWeight();
     previousStrike.time=end-.00001;
     queued=false;strike=null;punch();return stepStrike(t-end);
    }
    strike.stop();strike=null;
    if(queued){queued=false;punch();return stepStrike(t-end);}
    return 0;
   }
   if(strike.time<.145&&t>=.145)onStrike(strike.getClip().name==='Punch_R'?1:-1);
   strike.time=t;
   const enter=T.MathUtils.smoothstep(t,0,.125);
   let release=1-T.MathUtils.smoothstep(t,.40,end);
   // A buffered punch stays in guard. Late clicks keep the weight already visible.
   if(queued&&strikes.length>1)release=Math.max(release,strike.getEffectiveWeight());
   const weight=enter*release;
   strike.setEffectiveWeight(weight);
   let carry=0;
   if(previousStrike){
    carry=previousWeight*(1-enter);
    if(carry>.0001)previousStrike.setEffectiveWeight(carry);
    else{previousStrike.stop();previousStrike=null;}
   }
   return weight+carry;
  }
  // World-space stance-foot velocities sampled at the clips' original cadence.
  const legLength=legs.L.l1+legs.L.l2;
  const nativeWalkSpeed=gaits?gaits.Walk.strideLengths*legLength/walk.getClip().duration:1.44;
  const nativeRunSpeed=gaits?gaits.Run.strideLengths*legLength/run.getClip().duration:3.55;
  // Left/right stride lengths come from the original clips; cadence comes from the references.
  const walkSpeed=nativeWalkSpeed*walk.getClip().duration/(gaits?.Walk.period ?? 28/24);
  const runSpeed=nativeRunSpeed*run.getClip().duration/(gaits?.Run.period ?? 17/24);
  const walkDistance=nativeWalkSpeed*walk.getClip().duration;
  const runDistance=runStrideLengths(gaits?.Run)*legLength;
  let running=0,upperBlend=0,seatedPose=null;
  const vertex=new T.Vector3(),strideDirection=new T.Vector3(0,0,-1),previousXZ=new T.Vector3();
  let bodyFloor=null,onSteps=false;
  // Keep procedural offsets out of the mixer's next sample and out of sitting/riding.
  const poseOffsets=[];
  function restoreOffsets(){
   for(const [b,q] of poseOffsets)b.quaternion.copy(q);
   poseOffsets.length=0;
  }
  // The toe and heel can reach a different tread before the ankle does.
  const boots={};
  for(const side of ['L','R']){
   boots[side]={heel:new T.Vector3(),toe:new T.Vector3(),low:new T.Vector3(),previous:new T.Vector3(),lift:0,tracked:false};
  }
  function resetSupport(){
   restoreOffsets();
   airHeight=0;
   bodyFloor=null;onSteps=false;previousXZ.copy(root.position);
   for(const boot of Object.values(boots)){boot.tracked=false;boot.lift=0;}
  }
  function supportAlongPath(dt,speed,base){
   const dx=root.position.x-previousXZ.x,dz=root.position.z-previousXZ.z;
   if(Math.hypot(dx,dz)>.0001)strideDirection.set(dx,0,dz).normalize();
   previousXZ.copy(root.position);
   if(bodyFloor===null){bodyFloor=base;return base;}
   let sum=0,weight=0;
   if(speed>.04)onSteps=false;
   // Average reachable treads fore and aft. A small lead offsets the response delay while climbing.
   const lead=Math.min(.20,speed/16),span=Math.min(1,speed/.65);
   for(let i=-3;i<=3;i++){
    const offset=span*(lead+i*.16),h=groundAt(root.position.x+strideDirection.x*offset,root.position.z+strideDirection.z*offset);
    if(Math.abs(h-base)>.015)onSteps=true;
    const w=4-Math.abs(i);
    if(Math.abs(h-base)<.47){sum+=h*w;weight+=w;}
   }
   bodyFloor=T.MathUtils.damp(bodyFloor,weight?sum/weight:base,16,dt);
   // Keep sampling through a turn even if the new heading has just missed the riser.
   if(Math.abs(bodyFloor-base)>.001)onSteps=true;
   return bodyFloor;
  }
  // Solve only the vertical terrain offset. Preserve each authored knee plane, swing and ankle orientation.
  function fitFoot(leg,lift){
   if(Math.abs(lift)<.002)return;
   const hip=leg.hip.getWorldPosition(new T.Vector3()),knee=leg.knee.getWorldPosition(new T.Vector3()),foot=leg.foot.getWorldPosition(new T.Vector3());
   const footQ=leg.foot.getWorldQuaternion(new T.Quaternion()),dir=foot.clone().sub(hip);dir.y+=lift;
   const distance=T.MathUtils.clamp(dir.length(),Math.abs(leg.l1-leg.l2)+.002,leg.l1+leg.l2-.002);dir.normalize();
   const pole=knee.clone().sub(hip);
   // The knee must stay in front of the hip even when the leg was almost straight.
   const original=foot.clone().sub(hip).normalize();
   pole.addScaledVector(original,-pole.dot(original));
   const forward=new T.Vector3(0,0,1).applyQuaternion(root.quaternion);
   forward.addScaledVector(dir,-forward.dot(dir)).normalize();
   if(pole.dot(forward)<.018)pole.addScaledVector(forward,.018-pole.dot(forward));
   pole.addScaledVector(dir,-pole.dot(dir));if(pole.lengthSq()<.000001)return;pole.normalize();
   const along=(leg.l1**2-leg.l2**2+distance**2)/(2*distance);
   const joint=hip.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,leg.l1**2-along**2)));
   for(const b of [leg.hip,leg.knee,leg.foot])poseOffsets.push([b,b.quaternion.clone()]);
   rotateSegment(leg.hip,knee.sub(hip),joint.clone().sub(hip));
   rotateSegment(leg.knee,leg.foot.getWorldPosition(new T.Vector3()).sub(joint),hip.addScaledVector(dir,distance).sub(joint));
   setWorldQ(leg.foot,footQ);
  }
  function followTread(boot,dt,base,support){
   const {heel,toe,low,previous}=boot;
   const dx=boot.tracked?(toe.x-previous.x)/Math.max(dt,.001):0;
   const dz=boot.tracked?(toe.z-previous.z)/Math.max(dt,.001):0;
   previous.copy(toe);boot.tracked=true;
   const ahead=Math.min(.09,.27/Math.max(.001,Math.hypot(dx,dz)));
   function sample(p,t=0){
    const h=groundAt(p.x+dx*t,p.z+dz*t);
    return (Math.abs(h-base)<.46?h:base)-support-Math.max(0,p.y-low.y);
   }
   const contact=Math.max(sample(heel),sample(toe),sample(low));
   let lift=contact;
   // Ease the foot up before its leading edge crosses the next tread.
   for(const t of [.33,.67,1]){
    const leading=Math.max(sample(toe,t*ahead),sample(heel,t*ahead));
    lift=Math.max(lift,T.MathUtils.lerp(contact,leading,1-t*.74));
   }
   lift=T.MathUtils.clamp(lift,-.25,.38);
   const eased=T.MathUtils.damp(boot.lift,lift,lift>boot.lift?38:20,dt);
   if(onSteps){
    // Test a narrow footprint too. Diagonal steps may touch just the inside edge
    // between two of the sampled vertices on the front or back of the shoe.
    const x=toe.x-heel.x,z=toe.z-heel.z,len=Math.hypot(x,z);
    if(len>.04){
     const fx=x/len,fz=z/len;
     for(let k=0;k<=4;k++){
      const along=(len+.056)*k/4-.024;
      const y=T.MathUtils.lerp(heel.y,toe.y,k/4);
      for(const side of [-.052,0,.052]){
       const h=groundAt(heel.x+fx*along+fz*side,heel.z+fz*along-fx*side);
       if(Math.abs(h-base)<.46)boot.required=Math.max(boot.required,h-y-.008);
      }
     }
    }
   }
   boot.lift=Math.max(eased,Math.min(.38,boot.required-correction));
   return boot.lift;
  }
  let lead='L',flightTime=0;
  function jumpPose(weight,strikeWeight){
   // Match directions in actor space, since the three rigs have different bone axes.
   const turn=(name,angle)=>{
    const b=bones[name]?.bone;
    if(!b)return;
    poseOffsets.push([b,b.quaternion.clone()]);bend(name,angle*weight);
   };
   const aim=(b,child,x,y,z,w=weight)=>{
    if(!b||!child||w<=0)return;
    poseOffsets.push([b,b.quaternion.clone()]);aimBone(b,child,x,y,z,w);
   };
   const descent=T.MathUtils.smoothstep(flightTime,.27,.66);
   const stride=running*blend;
   turn('Spine01',.084*(1-stride)*(1-strikeWeight));
   turn('B_skirt_01',.22*(1-stride)+.12*descent);
   turn('F_ribbon1_01',-.42*(1-.5*stride));
   turn('Hair_Upper',.16*(1-stride)*descent);
   for(const id of ['L','R']){
    const leg=legs[id],sign=Math.sign(leg.restHip.x-rideHipOffset.x),front=id===lead;
    const lift=front?.73+.12*stride-.27*descent:.12-.21*stride;
    aim(leg.hip,leg.knee,sign*.06,-Math.sqrt(1-lift*lift),lift);
    aim(leg.knee,leg.foot,0,-1,front?-.46+.27*descent:-1.1+.63*descent);
    aim(leg.foot,bones[id+'_ToeBase']?.bone,sign*.07,front?-.38:-.91,1);
    const upper=bones[id+'_Upperarm']?.bone,lower=bones[id+'_Forearm']?.bone;
    const arms=weight*(1-strikeWeight);
    aim(upper,lower,sign*(.32+.12*descent),-.78,front?-.54:.54-.29*descent,arms);
    aim(lower,bones[id+'_Hand']?.bone,sign*.025,front?-.84:.34-.66*descent,front?.47:1,arms);
   }
  }
  function animate(dt,speed,time,jump=0){
   if(seatedPose){
    for(const [bone,q] of seatedPose)bone.quaternion.copy(q);
    seatedPose=null;
   }
   restoreOffsets();
   if(jump>0&&!airHeight)lead=phase>=.10&&phase<.60?'R':'L';
   flightTime=jump>0?flightTime+dt:0;
   const airborne=T.MathUtils.smoothstep(jump,0,.68);
   lastSpeed=speed;airHeight=jump;
   blend=T.MathUtils.damp(blend,speed>.04?1:0,16,dt);
   // Let a run settle into the idle pose directly. Passing through the walk
   // pose on key release used to snap both elbows down in the first frame.
   const moving=speed>.04;
   upperBlend=T.MathUtils.clamp(upperBlend+dt*(moving?6.25:-4.6),0,1);
   if(moving)running=T.MathUtils.damp(running,T.MathUtils.smoothstep(speed,walkSpeed,runSpeed),16,dt);
   else if(!upperBlend)running=0;
   setRidingCloth(0,0,Math.max(blend*running,airborne*.78));
   // Sample both native clips at the same normalized phase during transitions.
   const oldPhase=phase;
   if(moving)phase=(phase+dt*speed*(1-airborne)/T.MathUtils.lerp(walkDistance,runDistance,running))%1;
   if(speed>.14&&jump<=.001){
    const travelled=(phase-oldPhase+1)%1;
    for(const [offset,side] of [[.50,1],[0,-1]]){
     const crossing=(offset-oldPhase+1)%1;
     if(crossing>0&&crossing<=travelled)onFootfall(running>.5,side);
    }
   }
   walk.time=((phase+.87)%1)*walk.getClip().duration;
   run.time=((phase+.99)%1)*run.getClip().duration;
   walk.setEffectiveWeight(blend*(1-running));
   run.setEffectiveWeight(blend*running);
   const strikeWeight=stepStrike(dt);
   const upperWeight=T.MathUtils.smoothstep(upperBlend,0,1);
   for(const {base,arms,cloth} of [walkGait,runGait]){
    const weight=upperWeight*(base===run?running:1-running);
    if(arms){arms.time=base.time;arms.setEffectiveWeight(weight*(1-strikeWeight));}
    if(cloth){cloth.time=base.time;cloth.setEffectiveWeight(weight);}
   }
   mixer.update(0);
   const base=groundAt(root.position.x,root.position.z),support=supportAlongPath(dt,speed,base);
   root.position.y=base+jump+.01;
   visual.position.y=support-base;root.updateMatrixWorld(true);
   if(airborne>0)jumpPose(airborne,strikeWeight);
   const soleMin={L:Infinity,R:Infinity};
   // Measure the clip against a level floor first. A toe crossing a step must only lift its own leg.
   for(const boot of Object.values(boots)){boot.front=boot.required=-Infinity;boot.rear=Infinity;}
   const forward=new T.Vector3(0,0,1).applyQuaternion(root.quaternion);
   for(const {m,i,side} of soles){
    m.localToWorld(m.getVertexPosition(i,vertex));
    const boot=boots[side],along=vertex.dot(forward);
    if(along>boot.front){boot.toe.copy(vertex);boot.front=along;}
    if(along<boot.rear){boot.heel.copy(vertex);boot.rear=along;}
    if(vertex.y<soleMin[side])boot.low.copy(vertex);
    // At a corner the inside edge of the sole can be on a higher tread while
    // both ends overhang the stairwell. Ignore surfaces on a different floor.
    if(onSteps&&jump<=.015){
     const tread=groundAt(vertex.x,vertex.z);
     if(Math.abs(tread-base)<.46)boot.required=Math.max(boot.required,tread-vertex.y);
    }
    soleMin[side]=Math.min(soleMin[side],vertex.y);
   }
   correction=Math.max(0,support+jump+.006-Math.min(soleMin.L,soleMin.R));
   if(!Number.isFinite(correction))correction=0;
   visual.position.y+=correction;root.updateMatrixWorld(true);
   minClearance=Infinity;
   for(const side of ['L','R']){
    const leg=legs[side];if(!leg)continue;
    if(!Number.isFinite(soleMin[side]))continue;
    const boot=boots[side];
    if(jump>.015){boot.lift=0;boot.tracked=false;}
    else fitFoot(leg,followTread(boot,dt,base,support));
    minClearance=Math.min(minClearance,soleMin[side]+correction+boot.lift-support);
   }
   root.updateMatrixWorld(true);
   sampleContact();
  }
  function seatPose(seat,weight=1){
   resetSupport();
   seatedPose=Object.values(bones).map(({bone})=>[bone,bone.quaternion.clone()]);
   const standingY=visual.position.y;
   setRidingCloth(0,weight);
   sit(seat);
   for(const side of ['L','R']){
    const shoulder=bones[side+'_Upperarm']?.bone,elbow=bones[side+'_Forearm']?.bone,hand=bones[side+'_Hand']?.bone;
    const sign=Math.sign(legs[side].restHip.x-rideHipOffset.x);
    aimBone(shoulder,elbow,sign*.10,-.83,.53,1);
    aimBone(elbow,hand,-sign*.45,-.24,.86,1);
   }
   if(weight<1){
    for(const [bone,standing] of seatedPose)bone.quaternion.slerp(standing,1-weight);
    visual.position.y=T.MathUtils.lerp(standingY,visual.position.y,weight);
    root.updateMatrixWorld(true);
   }
  }
  const hipBone=(bones.Hip??bones.Pelvis).bone;
  const rideHipOffset=root.worldToLocal(hipBone.getWorldPosition(new T.Vector3()));
  const ridingDirection=new T.Vector3();
  function aimBone(bone,child,x,y,z,weight){
   if(weight<=0||!bone||!child)return;
   const start=bone.quaternion.clone();
   ridingDirection.set(x,y,z).applyAxisAngle(up,root.rotation.y);
   rotateSegment(bone,child.getWorldPosition(new T.Vector3()).sub(bone.getWorldPosition(new T.Vector3())),ridingDirection);
   bone.quaternion.copy(start.slerp(bone.quaternion,weight));bone.updateWorldMatrix(false,true);
  }
  const ridingCloth=meshes.flatMap(mesh=>{
   const index=mesh.morphTargetDictionary?.SaddleDrape;
   const lining=mesh.material?.name==='Riding robe lining';
   if(lining)mesh.visible=false;
   return index===undefined?[]:[{mesh,index,lining,original:mesh.geometry,walking:walkingRobe(mesh,bones,height)}];
  });
  function setRidingCloth(t,seated=0,runWeight=0){
   const weight=T.MathUtils.smoothstep(t,.12,.90);
   for(const {mesh,index,lining,original,walking} of ridingCloth){
    if(walking!==original)mesh.geometry=t>0||seated>0?original:walking;
    mesh.morphTargetInfluences[index]=weight;
    const clearance=mesh.morphTargetDictionary.RunClearance;
    if(clearance!==undefined)mesh.morphTargetInfluences[clearance]=runWeight;
    const chair=mesh.morphTargetDictionary.ChairDrape;
    if(chair!==undefined)mesh.morphTargetInfluences[chair]=seated;
    if(lining)mesh.visible=weight>0||seated>0;
   }
  }
  function ridePose(t,side,speed,pulse=0){
   setRidingCloth(t);
   resetSupport();
   seatedPose??=Object.values(bones).map(({bone})=>[bone,bone.quaternion.clone()]);
   for(const [bone,q] of seatedPose)bone.quaternion.copy(q);
   visual.position.y=0;root.updateMatrixWorld(true);
   const gather=T.MathUtils.smoothstep(t,0,.55),settle=T.MathUtils.smoothstep(t,.43,.96);
   const lift=Math.sin(Math.PI*T.MathUtils.smoothstep(t,.28,.90));
   for(const id of ['L','R']){
    const leg=legs[id],sign=Math.sign(leg.restHip.x-rideHipOffset.x);
    const near=sign===side,amount=near?gather:T.MathUtils.smoothstep(t,.25,.74);
    aimBone(leg.hip,leg.knee,sign*(.65+(!near?.38*lift:0)), -.60+(!near?1.4*lift:.52*(gather-settle)),.59,amount);
    aimBone(leg.knee,leg.foot,sign*.13,-1,.08-.41*(1-settle),amount);
    const upper=bones[id+'_Upperarm']?.bone,lower=bones[id+'_Forearm']?.bone,hand=bones[id+'_Hand']?.bone;
    aimBone(upper,lower,sign*.21,-.85,.54,gather);
    aimBone(lower,hand,-sign*.22,.08,.95,gather);
   }
   bend('Waist',(.10+(.12+.065*pulse)*speed/7.8)*gather+.26*lift);
   root.updateMatrixWorld(true);
  }
  return {root,visual,model,bones,rigged,eyeHeight:height*.925,soleHeights:{L:legs.L.soleOffset,R:legs.R.soleOffset},rideHipOffset,ridePose,resetSupport,walkSpeed,runSpeed,punch,cancelPunch,punchSide:()=>strike?.getClip().name==='Punch_L'?'L':'R',punchWeight:()=>strike ? Math.min(1,strike.getEffectiveWeight()+(previousStrike?.getEffectiveWeight()??0)) : 0,update:animate,sit:seatPose,getState:()=>({
   clip:strike?.getClip().name??(airHeight>0?'Jump':blend<.02?'Idle':running>.5?'Run':'Walk'),phase,blend,speed:lastSpeed,
   walkWeight:walk.getEffectiveWeight(),runWeight:run.getEffectiveWeight(),
   minClearance,airHeight,bodyY:visual.position.y,boneCount:Object.keys(bones).length,
   thigh:bones.L_Thigh.bone.quaternion.toArray(),worldForward:worldForward()
  })};
 }
 const isHero=url==='assets/hero.glb';
 let runMix=0;
 const travel=new T.Vector3(),previousRoot=new T.Vector3();
 function heroStep(leg,u,stance,cycleLength,run,jump){
  const ankle=leg.restAnkle.clone();
  // Stand beneath the hip instead of reproducing the asymmetric bind stance.
  ankle.x*=.73;
  ankle.z=leg.restHip.z;
  const target=root.localToWorld(ankle);
  const stride=cycleLength*stance, facing=new T.Vector3(0,0,1).applyAxisAngle(up,root.rotation.y);
  const direction=travel.lengthSq()>1e-8?travel.clone().normalize():facing;
  let lift=0;
  if(u<stance){
   if(!leg.anchor || travel.length()>1)leg.anchor=target.clone().addScaledVector(direction,stride*(stance/2-u)/stance);
   target.lerp(leg.anchor,blend);
  }else{
   leg.anchor=null;
   const t=(u-stance)/(1-stance), smooth=t*t*(3-2*t);
   const swing=stride*(smooth-.5)-cycleLength*(1-stance)*t*(1-t)*(1-2*t);
   target.addScaledVector(direction,swing*blend);
   lift=(.10+.13*run)*Math.sin(Math.PI*t)**2*blend;
  }
  target.y=groundAt(target.x,target.z)+leg.soleOffset+.012+lift+jump;
  return target;
 }
 function update(dt,speed,time,jump=0){airHeight=jump;lastSpeed=speed;root.position.y=groundAt(root.position.x,root.position.z)+.012+jump;blend=T.MathUtils.damp(blend,speed>.05?1:0,12,dt);const run=speed>3.8;if(!isHero)phase+=dt*(speed>.05?speed/(run?3.1:1.4)*tau:0);visual.position.y=rigged?(-.045-(run?.025:0)+(run?.052:.035)*Math.cos(phase*2))*blend:.004*Math.sin(time*1.8);
  let support,cycleLength;
  if(isHero){
   travel.copy(root.position).sub(previousRoot);travel.y=0;previousRoot.copy(root.position);
   runMix=T.MathUtils.damp(runMix,T.MathUtils.smoothstep(speed,2.5,4.7),12,dt);
   support=.60-.24*runMix;
   cycleLength=1.48+1.20*runMix;
   phase+=dt*speed/cycleLength*tau;
   const stepPhase=phase*2-support*tau;
   // Walking vaults over the planted leg. Running compresses it under load.
   visual.position.y=blend*(-.082-.062*runMix+(.032-.077*runMix)*Math.cos(stepPhase));
   if(blend<.01 || jump>0)for(const leg of Object.values(legs))leg.anchor=null;
  }
  if(!rigged){root.updateMatrixWorld(true);minClearance=.012;return;}
  for(const b of Object.values(bones))b.bone.quaternion.copy(b.rest);root.updateMatrixWorld(true);bend('Waist',isHero?(.055+.105*runMix)*blend:.19*blend*(run?1.5:1));root.updateMatrixWorld(true);
  const forwardWorld=new T.Vector3(0,0,1).applyAxisAngle(up,root.rotation.y);
  for(const [side,offset]of [['L',0],['R',.5]]){const leg=legs[side],u=((phase/tau+offset)%1+1)%1,stance=run?.34:.61;
   let target;
   if(isHero){
    target=heroStep(leg,u,support,cycleLength,runMix,jump);
   }else{
    const stride=(run?1.05:.85)*blend;
    let zShift=stride*(.5-u/stance),lift=0;
    if(u>=stance){
     const t=(u-stance)/(1-stance);
     zShift=stride*(-.5+t*t*(3-2*t));
     lift=Math.sin(Math.PI*t)*(run?.27:.14)*blend;
    }
    target=root.localToWorld(leg.restAnkle.clone().add(new T.Vector3(0,0,zShift)));
    target.y=groundAt(target.x,target.z)+leg.soleOffset+lift+.015+jump;
   }
   const h=leg.hip.getWorldPosition(new T.Vector3()),delta=target.clone().sub(h),d=T.MathUtils.clamp(delta.length(),.01,leg.l1+leg.l2-.003),dir=delta.normalize();const bendDir=forwardWorld.clone().addScaledVector(dir,-forwardWorld.dot(dir)).normalize();const a=(leg.l1*leg.l1-leg.l2*leg.l2+d*d)/(2*d),b=Math.sqrt(Math.max(0,leg.l1*leg.l1-a*a));const knee=h.clone().addScaledVector(dir,a).addScaledVector(bendDir,b);const actualTarget=h.clone().addScaledVector(dir,d);
   rotateSegment(leg.hip,leg.knee.getWorldPosition(new T.Vector3()).sub(h),knee.clone().sub(h));rotateSegment(leg.knee,leg.foot.getWorldPosition(new T.Vector3()).sub(leg.knee.getWorldPosition(new T.Vector3())),actualTarget.sub(leg.knee.getWorldPosition(new T.Vector3())));
   const footQ=root.getWorldQuaternion(new T.Quaternion()).multiply(leg.footQ);setWorldQ(leg.foot,footQ);
   if(!(carry&&side==='R')){bend(side+'_Upperarm',(isHero?Math.cos(u*tau)*(.30+.29*runMix):Math.cos(u*tau)*(run?.6:.32))*blend);bend(side+'_Forearm',-(isHero?.24+.61*runMix:run?.7:.2)*blend);}
  }
  root.updateMatrixWorld(true);for(const m of meshes)m.skeleton.update();minClearance=Infinity;for(const s of soles){const p=s.m.getVertexPosition(s.i,new T.Vector3());s.m.localToWorld(p);minClearance=Math.min(minClearance,p.y-groundAt(p.x,p.z));}if(!Number.isFinite(minClearance))minClearance=0;correction=Math.max(0,.008-minClearance);visual.position.y+=correction;minClearance+=correction;root.updateMatrixWorld(true);for(const m of meshes)m.skeleton.update();
 }
 function sit(seat){for(const b of Object.values(bones))b.bone.quaternion.copy(b.rest);visual.position.y=-.5;root.updateMatrixWorld(true);for(const side of ['L','R']){bend(side+'_Thigh',-1.35);bend(side+'_Calf',1.45);bend(side+'_Forearm',-.6);}root.updateMatrixWorld(true);const hip=(bones.Hip??bones.Pelvis).bone.getWorldPosition(new T.Vector3());visual.position.y+=(seat.y+.09-hip.y);root.updateMatrixWorld(true);for(const m of meshes)m.skeleton.update();}function worldForward(){if(!rigged)return new T.Vector3(0,0,1).applyAxisAngle(up,root.rotation.y).toArray();const d=pos('L_ToeBase').sub(pos('L_Foot')).add(pos('R_ToeBase').sub(pos('R_Foot')));d.y=0;return d.normalize().toArray();}
 return {root,visual,model,bones,rigged,update,sit,getState:()=>({phase,blend,boneCount:Object.keys(bones).length,thigh:bones.L_Thigh?.bone.quaternion.toArray()??[],minClearance,correction,bodyY:visual.position.y,airHeight,speed:lastSpeed,worldForward:worldForward()})};
}
