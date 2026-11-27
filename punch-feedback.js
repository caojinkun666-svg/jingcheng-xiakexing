import * as T from 'three';

const up=new T.Vector3(0,1,0);
const zones=[['Spine02',.142],['Spine01',.14],['Pelvis',.13],['Head',.10],['L_Upperarm',.09],['R_Upperarm',.09]];
export const NPC_DEFEAT_SECONDS=2.8;
const fallDuration=.77,fadeStart=1.38;
const smooth=T.MathUtils.smoothstep;

export function createPunchFeedback(sound,{canHit=()=>true,onHit=()=>false}={}){
 const reactions=new Map(),origin=new T.Vector3(),centre=new T.Vector3(),delta=new T.Vector3(),offset=new T.Vector3();
 const motion=new T.Vector3(),axis=new T.Vector3(),parentQ=new T.Quaternion(),turn=new T.Quaternion();
 const heroPosition=new T.Vector3(),basis=new T.Vector3(),sample=new T.Vector3(),fallAxis=new T.Vector3();
 // A single, short-lived puff of lint at the surface the knuckles first reach.
 const count=11,coords=new Float32Array(count*3),speeds=new Float32Array(count*3);
 const geometry=new T.BufferGeometry(),attribute=new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',attribute);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
 const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(16,16,0,16,16,16);
 gradient.addColorStop(0,'rgba(255,255,255,.92)');gradient.addColorStop(.38,'rgba(255,255,255,.52)');gradient.addColorStop(1,'rgba(255,255,255,0)');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,32,32);
 const material=new T.PointsMaterial({size:.041,map:new T.CanvasTexture(canvas),color:0xd9cbb0,transparent:true,depthWrite:false});
 const dust=new T.Points(geometry,material);dust.visible=false;dust.frustumCulled=false;
 const streakCount=6,streaks=new Float32Array(streakCount*6),streakDirs=new Float32Array(streakCount*3);
 const streakGeometry=new T.BufferGeometry(),streakAttribute=new T.BufferAttribute(streaks,3).setUsage(T.DynamicDrawUsage);
 streakGeometry.setAttribute('position',streakAttribute);
 const gleam=new T.LineSegments(streakGeometry,new T.LineBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 dust.add(gleam);gleam.frustumCulled=false;
 let age=1;
 function puff(world,p,heading,kind){
  world.add(dust);dust.position.copy(p);dust.visible=true;age=0;coords.fill(0);attribute.needsUpdate=true;
  const armed=kind!=='fist';
  material.color.setHex(kind.includes('jian')?0xd7eeff:armed?0xf2d199:0xe8d6b9);
  material.size=kind.startsWith('combo')?.075:armed?.057:.048;
  gleam.visible=armed;
  if(armed){
   gleam.material.color.copy(material.color);gleam.material.opacity=.95;
   const phase=Math.random()*Math.PI;
   for(let i=0;i<streakCount;i++){
    const a=phase+2*Math.PI*i/streakCount,spread=.65+.45*Math.random(),across=Math.cos(a)*spread;
    streakDirs.set([heading.z*across-heading.x*.18,Math.sin(a)*spread,-heading.x*across-heading.z*.18],i*3);
   }
  }
  for(let i=0;i<count;i++){
   const side=(Math.random()-.5)*1.1,out=.1+Math.random()*.37;
   speeds.set([-heading.x*out+heading.z*side,.12+Math.random()*.51,-heading.z*out-heading.x*side],3*i);
  }
 }
 function contact(hero,npcs,performer,world,space,jump,from,to,side,time,reach=Math.sqrt(2.10),kind='fist',force=1){
  delta.subVectors(to,from);const length=delta.length();if(length<.00001)return false;
  delta.divideScalar(length);
  const start=hero.root.getWorldPosition(heroPosition),fx=Math.sin(hero.root.rotation.y),fz=Math.cos(hero.root.rotation.y);
  let best=Infinity,target=null;
  function sphere(n,r){
   offset.subVectors(from,centre);const b=offset.dot(delta),c=offset.lengthSq()-r*r,disc=b*b-c;
   if(disc<0)return;
   const t=c<=0?0:-b-Math.sqrt(disc);
   if(t>=0&&t<=length&&t<best){best=t;target=n;}
  }
  function inspect(n){
   const {root,bones={}}=n.actor;if(!root.visible||n.prop||reactions.get(n)?.down||!canHit(n))return;
   if(root.parent!==world){
    let p=root.parent;while(p&&p!==world&&p.visible)p=p.parent;
    if(p!==world)return;
   }
   if(root.parent===world)origin.copy(root.position);else root.getWorldPosition(origin);
   const dx=origin.x-start.x,dz=origin.z-start.z;
   if(dx*dx+dz*dz>reach*reach||dx*fx+dz*fz<.06||Math.abs(origin.y-start.y)>2.9)return;
   const h=n.height||1.7;
   // Use the same collision map as walking to reject a punch across a wall or counter.
   const steps=Math.ceil(Math.hypot(dx,dz)/.12);
   for(let i=1;i<steps;i++)if(space.blocked(start.x+dx*i/steps,start.z+dz*i/steps,jump))return;
   if(bones.Spine02){
    for(const [name,fraction] of zones){
     if(!bones[name])continue;
     bones[name].bone.getWorldPosition(centre);sphere(n,h*fraction+.075);
    }
   }else{
    // The mounted messenger's horse and rider share a single static mesh.
    for(const level of (n.id==='rider'?[.76,.86,.94]:[.50,.65,.78,.91])){
     centre.copy(origin);centre.y+=level*h;sphere(n,Math.min(h,1.8)*(level>.85?.10:.145)+.075);
    }
   }
  }
  for(const n of npcs)inspect(n);if(performer)inspect(performer);
  if(!target)return false;
  const point=from.clone().addScaledVector(delta,best);
  const heading=new T.Vector3(fx,0,fz);
  clearNpc(target);
  const down=onHit(target,{kind,force,heading,point,time,world})===true;
  const r={time:0,heading,side,world,force,down,saved:[],used:0};
  if(down){
   r.direction=fallDirection(target,heading,space);
   r.basePosition=new T.Vector3();
   const joints=target.actor.bones;
   if(joints?.L_Thigh&&joints.R_Thigh){
    r.hipAxis=joints.L_Thigh.bone.getWorldPosition(new T.Vector3()).sub(joints.R_Thigh.bone.getWorldPosition(sample));
    r.hipAxis.y=0;r.hipAxis.normalize();
   }
   r.support=restingHeight(target,r);
  }
  reactions.set(target,r);
  const combo=kind==='combo-spear'||kind==='combo-jian';
  puff(world,point,heading,kind);
  const armor=target.station||target.url==='guard'||target.model===5||['chief','council-peer'].includes(target.id);
  sound.impact(armor,point.x-start.x,point.z-start.z,combo?kind.slice(6):kind);
  target.pauseUntil=Math.max(target.pauseUntil||0,time+.34*force);
  return true;
 }
 function restoreOne(n,r){
  while(r.used){const entry=r.saved[--r.used];entry.joint.quaternion.copy(entry.q);}
  if(r.shifted){n.actor.root.position.copy(r.basePosition);r.shifted=false;}
 }
 function restore(){
  for(const [n,r] of reactions)restoreOne(n,r);
 }
 function rotate(r,joint,worldAxis,amount){
  if(!joint)return;
  const saved=r.saved[r.used]??(r.saved[r.used]={q:new T.Quaternion()});
  saved.joint=joint;saved.q.copy(joint.quaternion);r.used++;
  joint.parent.getWorldQuaternion(parentQ).invert();
  axis.copy(worldAxis).applyQuaternion(parentQ);
  joint.quaternion.premultiply(turn.setFromAxisAngle(axis,amount));
 }
 function fallDirection(n,heading,space){
  const root=n.actor.root,feet=root.getWorldPosition(new T.Vector3()),length=(n.height||1.7)*.89;
  for(const a of [0,.64,-.64,1.34,-1.34,2.20,-2.20,Math.PI]){
   basis.copy(heading).applyAxisAngle(up,a);
   let clear=true;
   for(const fraction of [.32,.65,1]){
    const x=feet.x+basis.x*length*fraction,z=feet.z+basis.z*length*fraction;
    if(space.blocked(x,z,0)||Math.abs((space.groundAt?.(x,z,feet.y)??feet.y)-feet.y)>.37){clear=false;break;}
   }
   if(clear)return basis.clone();
  }
  return heading.clone();
 }
 // Measure the final pose once. Mesh origins and inherited scales differ between
 // the market, stage and street actors, so they cannot share one resting height.
 function restingHeight(n,r){
  const {root,visual,model}=n.actor,h=n.height||1.7;
  const body=visual??model??root,standingY=root.getWorldPosition(origin).y;
  r.time=1.04;r.support=0;fall(n,r);root.updateMatrixWorld(true);
  let low=Infinity;
  body.traverseVisible(mesh=>{
   if(!mesh.isMesh||!mesh.geometry?.attributes.position||mesh.isInstancedMesh)return;
   const total=mesh.geometry.attributes.position.count,step=Math.max(1,Math.ceil(total/(mesh.isSkinnedMesh?512:1536)));
   for(let i=0;i<total;i+=step){
    mesh.getVertexPosition(i,sample).applyMatrix4(mesh.matrixWorld);
    low=Math.min(low,sample.y);
   }
  });
  restoreOne(n,r);root.updateMatrixWorld(true);r.time=0;
  return Number.isFinite(low)?Math.max(0,standingY-low):h*.10;
 }
 function beginFade(root){
  const copies=new Map(),meshes=[];
  function copy(source){
   if(!source||copies.has(source))return copies.get(source);
   const clone=source.clone();
   // Dither the opaque coat and skin together. Keep the original render mode on hair cards.
   if(clone.transparent)clone.depthWrite=false;
   else clone.alphaHash=true;
   copies.set(source,clone);return clone;
  }
  root.traverse(mesh=>{
   if(!mesh.material)return;
   const original=mesh.material,temporary=Array.isArray(original)?original.map(copy):copy(original);
   meshes.push({mesh,original,temporary,casts:mesh.castShadow});mesh.material=temporary;
  });
  return {copies,meshes};
 }
 function fade(n,r,amount){
  r.fade??=beginFade(n.actor.root);
  if(r.opacity===amount)return;
  r.opacity=amount;
  for(const [source,clone] of r.fade.copies){
   clone.opacity=source.opacity*amount;
   if(source.alphaTest)clone.alphaTest=source.alphaTest*amount;
  }
  if(amount<.32)for(const {mesh} of r.fade.meshes)mesh.castShadow=false;
 }
 function clearNpc(n){
  const r=reactions.get(n);if(!r)return;
  restoreOne(n,r);
  if(r.fade){
   for(const {mesh,original,temporary,casts} of r.fade.meshes){
    if(mesh.material===temporary)mesh.material=original;
    mesh.castShadow=casts;
   }
   for(const clone of r.fade.copies.values())clone.dispose();
  }
  reactions.delete(n);
 }
 function clear(){
  for(const n of reactions.keys())clearNpc(n);
  dust.visible=false;age=1;
 }
 function fall(n,r){
  const {root,bones={}}=n.actor,h=n.height||1.7,t=r.time;
  const progress=smooth(t,.05,fallDuration);
  const impact=smooth(t,fallDuration,.85)*(1-smooth(t,.85,1.02));
  const recoil=smooth(t,0,.09)*(1-smooth(t,.11,.38));
  const fold=smooth(t,.08,.39)*(1-.72*smooth(t,.39,.85));
  fallAxis.crossVectors(up,r.direction);
  rotate(r,bones.Spine01?.bone,fallAxis,recoil*.15-fold*.09);
  rotate(r,bones.Head?.bone,fallAxis,-.16*progress+.10*recoil);
  for(const s of ['L','R']){
   rotate(r,bones[s+'_Forearm']?.bone,fallAxis,-.25*fold);
   rotate(r,bones[s+'_Clavicle']?.bone,up,(s==='L'?-1:1)*.12*fold);
   if(r.hipAxis){
    const bend=(s==='L'?.48:.30)*fold;
    rotate(r,bones[s+'_Thigh']?.bone,r.hipAxis,-bend);
    rotate(r,bones[s+'_Calf']?.bone,r.hipAxis,1.58*bend);
   }
  }
  // The root is at the soles for both skeletal and static actors; imported body
  // origins can be anywhere. Rotate about the soles and lift by the body's thickness.
  const angle=progress*(Math.PI/2)-impact*.048;
  rotate(r,root,fallAxis,angle);
  r.basePosition.copy(root.position);r.shifted=true;
  root.getWorldPosition(sample);sample.y+=r.support*Math.sin(angle)-h*.025*fold;
  root.position.copy(root.parent.worldToLocal(sample));
 }
 function update(dt,world){
  for(const [n,r] of reactions){
   r.time+=dt;
   if(r.down){
    if(world===r.world&&n.actor.root.visible){
     fall(n,r);
     if(r.time>fadeStart)fade(n,r,1-smooth(r.time,fadeStart,NPC_DEFEAT_SECONDS));
    }
    continue;
   }
   if(r.time>=.62||world!==r.world||!n.actor.root.visible){clearNpc(n);continue;}
   const t=r.time;
   const flex=r.force*T.MathUtils.smoothstep(t,0,.09)*(1-T.MathUtils.smoothstep(t,.1,.48));
   const settle=.16*T.MathUtils.smoothstep(t,.27,.40)*(1-T.MathUtils.smoothstep(t,.40,.62));
   const follow=r.force*T.MathUtils.smoothstep(t,.03,.13)*(1-T.MathUtils.smoothstep(t,.14,.53));
   motion.crossVectors(up,r.heading);
   const {bones={}}=n.actor;
   if(bones.Spine02){
    rotate(r,bones.Spine01?.bone,motion,.17*(flex-settle));
    rotate(r,bones.Spine02.bone,motion,.16*(flex-settle));
    rotate(r,bones.Head?.bone,motion,.15*follow-.07*flex);
    const shoulder=bones[(r.side>0?'L':'R')+'_Clavicle']?.bone;
    rotate(r,shoulder,up,-r.side*.15*follow);
   }else rotate(r,n.actor.root,motion,(n.id==='rider'?.025:.095)*(flex-settle));
  }
  if(!dust.visible)return;
  age+=dt;if(age>.28||dust.parent!==world){dust.visible=false;return;}
  if(gleam.visible){
   if(age>=.15)gleam.visible=false;
   else{
    const t=age/.15,tip=.065+.22*t,base=tip*(.30+.65*t);
    for(let i=0;i<streakCount;i++)for(let j=0;j<3;j++){
     const d=streakDirs[3*i+j];streaks[6*i+j]=base*d;streaks[6*i+j+3]=tip*d;
    }
    streakAttribute.needsUpdate=true;gleam.material.opacity=1-t;
   }
  }
  for(let i=0;i<count;i++){
   const k=3*i;coords[k]+=speeds[k]*dt;coords[k+1]+=speeds[k+1]*dt;coords[k+2]+=speeds[k+2]*dt;speeds[k+1]-=1.6*dt;
  }
  material.opacity=.72*(1-age/.28)**1.3;attribute.needsUpdate=true;
 }
 return {contact,restore,update,clearNpc,clear};
}

