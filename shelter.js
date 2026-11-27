import {clearBody} from './resident-space.js?v=86';
import * as T from 'three';
import {supportArm} from './umbrella-arm.js?v=63';

const directions=[[1,0],[-1,0],[0,1],[0,-1]];
const radius=.67,rings=5,spokes=32;
const xyz=[],uv=[],tri=[];
for(let j=0;j<=rings;j++)for(let i=0;i<spokes;i++){
 const a=i*2*Math.PI/spokes,r=radius*j/rings,x=r*Math.cos(a),z=r*Math.sin(a);
 xyz.push(x,.22*(1-(r/radius)**1.55)-.014*(i%2)*(r/radius),z);
 uv.push(.5+.49*x/radius,.5+.49*z/radius);
 if(j){const a0=(j-1)*spokes+i,b0=(j-1)*spokes+(i+1)%spokes;
  tri.push(a0,b0,a0+spokes,b0,b0+spokes,a0+spokes);}
}
const canopy=new T.BufferGeometry();canopy.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
canopy.setAttribute('uv',new T.Float32BufferAttribute(uv,2));canopy.setIndex(tri);canopy.computeVertexNormals();
const print=new T.TextureLoader().load('assets/canopy59.webp');print.colorSpace=T.SRGBColorSpace;
const oilpaper=new T.MeshStandardMaterial({map:print,side:T.DoubleSide,roughness:.83});
const handle=new T.CylinderGeometry(.014,.020,.86,8),bamboo=new T.MeshStandardMaterial({color:0x865530});
const ferrule=new T.SphereGeometry(.035,10,8),ribPoints=[];
for(let i=0;i<spokes;i+=2)for(let j=0;j<rings;j++){
 for(const idx of [j*spokes+i,(j+1)*spokes+i])ribPoints.push(new T.Vector3(xyz[3*idx],xyz[3*idx+1]-.009,xyz[3*idx+2]));
}
const ribs=new T.BufferGeometry().setFromPoints(ribPoints),ribMaterial=new T.LineBasicMaterial({color:0x946d41});
// Locate the palm on the skinned surface. A wrist joint can sit several centimetres inside a cuff.
const palmCache=new WeakMap();
function palmOffset(model,hand,height){
 const wrist=hand.getWorldPosition(new T.Vector3()),v=new T.Vector3(),sum=new T.Vector3();
 let total=0,key;
 model.traverse(mesh=>{
  if(!mesh.isSkinnedMesh)return;
  const joint=mesh.skeleton.bones.indexOf(hand);
  if(joint<0)return;
  key??=mesh.geometry;
  if(palmCache.get(key)?.has(hand.name))return;
  const {skinIndex,skinWeight}=mesh.geometry.attributes;
  for(let i=0;i<skinIndex.count;i+=2){
   let w=0;
   for(let j=0;j<4;j++)if(skinIndex.getComponent(i,j)===joint)w+=skinWeight.getComponent(i,j);
   if(w<.52)continue;
   mesh.localToWorld(mesh.getVertexPosition(i,v));
   if(v.distanceToSquared(wrist)>(height*.086)**2)continue;
   sum.addScaledVector(hand.worldToLocal(v),w*w);total+=w*w;
  }
 });
 const cached=palmCache.get(key)?.get(hand.name);if(cached)return cached;
 const result=total?sum.multiplyScalar(1/total):hand.worldToLocal(wrist.clone().add(new T.Vector3(0,-height*.024,0)));
 if(key){if(!palmCache.has(key))palmCache.set(key,new Map());palmCache.get(key).set(hand.name,result);}
 return result;
}
function openUmbrella(n){
 if(n.rainUmbrella){n.rainUmbrella.visible=true;return;}
 const side=(n.carry||n.url==='girl')?'L':'R',bones=n.actor.bones;
 const upper=bones?.[side+'_Upperarm']?.bone,fore=bones?.[side+'_Forearm']?.bone,hand=bones?.[side+'_Hand']?.bone;
 if(!upper||!fore||!hand||n.model===0)return;
 const h=n.height??1.65,root=n.actor.root;
 root.updateWorldMatrix(true,true);
 const grip=palmOffset(n.actor.model,hand,h);
 const sign=Math.sign(root.worldToLocal(upper.getWorldPosition(new T.Vector3())).x)||1;
 const g=new T.Group(),top=new T.Mesh(canopy,oilpaper),shaft=new T.Mesh(handle,bamboo),pin=new T.Mesh(ferrule,bamboo);
 top.position.y=.54;top.add(new T.LineSegments(ribs,ribMaterial));pin.position.y=.77;shaft.position.y=.34;
 g.add(top,shaft,pin);g.rotation.z=sign*.14;g.scale.setScalar(T.MathUtils.clamp(h/1.65,.76,1.15));
 root.add(g);n.rainUmbrella=g;
 n.umbrellaGrip={upper,fore,hand,grip,sign,savedUpper:new T.Quaternion(),savedFore:new T.Quaternion(),posed:false};
}
export function releaseUmbrellaPose(n){
 const s=n.umbrellaGrip;
 if(!s?.posed)return;
 if(s.volume)s.volume.visible=false;
 s.upper.quaternion.copy(s.savedUpper);s.fore.quaternion.copy(s.savedFore);s.posed=false;
}
const start=new T.Vector3(),axis=new T.Vector3(),toward=new T.Vector3(),rotation=new T.Quaternion(),parentQ=new T.Quaternion(),worldQ=new T.Quaternion();
function aim(bone,child,x,y,z,heading){
 bone.getWorldPosition(start);child.getWorldPosition(axis).sub(start).normalize();
 toward.set(x,y,z).normalize().applyQuaternion(heading);
 rotation.setFromUnitVectors(axis,toward);
 bone.getWorldQuaternion(worldQ);bone.parent.getWorldQuaternion(parentQ);
 bone.quaternion.copy(parentQ.invert().multiply(rotation).multiply(worldQ));
}
const heading=new T.Quaternion();
export function holdUmbrella(n,wet){
 const g=n.rainUmbrella;if(!g?.visible)return;
 if(!wet){g.visible=false;return;}
 const s=n.umbrellaGrip,root=n.actor.root;
 s.savedUpper.copy(s.upper.quaternion);s.savedFore.copy(s.fore.quaternion);s.posed=true;
 root.getWorldQuaternion(heading);
 aim(s.upper,s.fore,s.sign*.36,-.74,.57,heading);
 aim(s.fore,s.hand,-s.sign*.16,.53,.83,heading);
 supportArm(n);
 // Track the animated palm in root space so bone scale and wrist rotation do not tip the canopy.
 g.position.copy(root.worldToLocal(s.hand.localToWorld(start.copy(s.grip))));
}

export function shelterMovement(city,traffic,horseBlocks){
 const occupied=new Map(),key=(x,z)=>Math.round(x)+','+Math.round(z);
 let budget=0,last=-1;
 function free(n,x,z){return !occupied.has(key(x,z))||occupied.get(key(x,z))===n;}
 function* search(n,p){
  // Select nearby reachable eaves by following the same floor and collision rules as pedestrians.
  const step=.85,queue=[[0,0,-1]],seen=new Set(['0,0']);
  // A roof survey supplies a heading, while the walk search resolves fences and steps.
  let goal=null;
  for(let r=1.3;r<=42&&!goal;r+=1.4){
   const samples=Math.ceil(4*r);
   for(let j=0;j<samples;j++){
    const angle=j*2*Math.PI/samples+(n.phase??0),x=p.x+r*Math.sin(angle),z=p.z+r*Math.cos(angle);
    if(city.weather.covered(x,z)&&free(n,x,z)&&clearBody(city,x,z)){goal=[x,z];break;}
   }
   yield;
  }
  if(!goal)return null;
  const pending=[0];let inspected=0;
  while(pending.length&&inspected++<2400){
   let choice=0,best=Infinity;
   for(let j=0;j<pending.length;j++){
    const [a,b,,depth=0]=queue[pending[j]],cost=depth*.65+Math.hypot(p.x+a*step-goal[0],p.z+b*step-goal[1]);
    if(cost<best){best=cost;choice=j;}
   }
   const head=pending[choice];pending[choice]=pending.at(-1);pending.pop();
   const [a,b,parent]=queue[head],x=p.x+a*step,z=p.z+b*step;
   if(city.weather.covered(x,z)&&free(n,x,z)){
    const path=[];let k=head;
    while(k>0){const [i,j,prev]=queue[k];path.push([p.x+i*step,p.z+j*step]);k=prev;}
    return path.reverse();
   }
   for(const [di,dj] of directions){
    const i=a+di,j=b+dj,k=i+','+j;if(seen.has(k))continue;
    const tx=p.x+i*step,tz=p.z+j*step,h=city.groundAt(x,z),mx=(x+tx)/2,mz=(z+tz)/2;
    if(!clearBody(city,tx,tz)||!clearBody(city,mx,mz)||Math.abs(city.groundAt(tx,tz,h)-h)>.37||city.canStep?.(x,z,tx,tz,h)===false)continue;
    seen.add(k);pending.push(queue.length);queue.push([i,j,head,(queue[head][3]??0)+step]);
   }
   yield;
  }
  return null;
 }
 function tick(n,time,dt){
  if(!city.weather||n.url==='guard'||n.model===5||n.station)return false;
  if(last!==time){budget=112;last=time;}
  let s=n.weatherTrip;const root=n.actor.root,p=root.position,wet=city.weather.wet;
  if(!s){
   if(!wet)return false;
   n.weatherTrip=s={home:[p.x,p.z],yaw:root.rotation.y,trail:[[p.x,p.z]],route:null,job:null,retry:0,returning:false,cancel:()=>tick.cancel(n)};
  }
  if(!wet&&!s.returning){
   if(s.slot)occupied.delete(s.slot);
   if(n.rainUmbrella)n.rainUmbrella.visible=false;
   s.route=s.trail.slice().reverse();s.job=null;s.returning=true;
  }
  if(wet&&s.returning){s.returning=false;s.route=null;s.job=null;s.retry=0;}
  if(wet&&!s.route&&!s.job&&city.weather.covered(p.x,p.z)&&free(n,p.x,p.z)){
   s.slot=key(p.x,p.z);occupied.set(s.slot,n);s.route=[];
  }
  if(wet&&s.route===null){
   openUmbrella(n);
   if(!s.job&&time>=s.retry)s.job=search(n,p.clone());
   if(s.job&&budget>0){
    const units=Math.min(budget,6);budget-=units;
    for(let i=0;i<units;i++){
     const next=s.job.next();if(!next.done)continue;
     s.job=null;s.retry=time+7;
     if(next.value?.length){
      const goal=next.value.at(-1),slot=key(...goal);
      if(free(n,...goal)){s.slot=slot;occupied.set(slot,n);s.route=next.value;}
     }
     break;
    }
   }
  }
  let speed=0;
  if(s.route?.length){
   const [x,z]=s.route[0],dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz),step=Math.min(d,dt*1.28);
   if(d<.05){if(wet)s.trail.push([p.x,p.z]);s.route.shift();}
   else{
    const nx=p.x+dx*step/d,nz=p.z+dz*step/d,h=city.groundAt(p.x,p.z);
    if(clearBody(city,nx,nz)&&!horseBlocks?.(nx,nz,h)&&city.canStep?.(p.x,p.z,nx,nz,h)!==false&&!traffic.crowded(n,nx,nz)){
     const a=Math.atan2(dx,dz)-root.rotation.y;root.rotation.y+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*5);
     p.x=nx;p.z=nz;p.y=city.groundAt(nx,nz,h);speed=step/dt;s.wait=0;
    }else{
     s.wait=(s.wait??0)+dt;
     if(s.wait>.55){
      const heading=Math.atan2(dx,dz),side=s.side??(s.side=Math.sin(s.home[0]+s.home[1])>=0?1:-1);
      for(const turn of [side*.87,-side*.87,side*1.42,-side*1.42]){
       const a=p.x+Math.sin(heading+turn)*step,b=p.z+Math.cos(heading+turn)*step;
       if(!clearBody(city,a,b)||city.canStep?.(p.x,p.z,a,b,h)===false||horseBlocks?.(a,b,h)||traffic.crowded(n,a,b))continue;
       p.x=a;p.z=b;p.y=city.groundAt(a,b,h);root.rotation.y=heading+turn;speed=step/dt;break;
      }
     }
     if(wet&&s.wait>2.5){if(s.slot)occupied.delete(s.slot);s.slot=null;s.route=null;s.job=null;s.retry=time+.4;s.wait=0;}
    }
   }
  }
  if(!s.route?.length&&s.returning){p.x=s.home[0];p.z=s.home[1];p.y=city.groundAt(p.x,p.z);root.rotation.y=s.yaw;n.weatherTrip=null;return false;}
  if(wet&&s.route?.length===0&&n.rainUmbrella)n.rainUmbrella.visible=false;
  n.actualSpeed=speed;n.actor.update(dt,speed,time,0);traffic.track(n);return true;
 }
 tick.cancel=n=>{
  const s=n.weatherTrip;
  if(s?.slot&&occupied.get(s.slot)===n)occupied.delete(s.slot);
  n.weatherTrip=null;
 };
 return tick;
}
