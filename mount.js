import * as T from 'three';
import {clone as cloneRig} from './vendor/SkeletonUtils.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';

const up=new T.Vector3(0,1,0);
const clamp=T.MathUtils.clamp;
const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const deltaAngle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

function placeGroundForage(scene,forage,muzzle,yaw,city){
 const ground=city.groundAt(muzzle.x,muzzle.z);
 const cos=Math.cos(yaw),sin=Math.sin(yaw);
 const surface=new T.PlaneGeometry(.48,.32,12,8);
 surface.rotateX(-Math.PI/2);
 const points=surface.attributes.position;
 for(let i=0;i<points.count;i++){
  const x=points.getX(i)/.24,z=points.getZ(i)/.16;
  const wx=muzzle.x+points.getX(i)*cos+points.getZ(i)*sin;
  const wz=muzzle.z-points.getX(i)*sin+points.getZ(i)*cos;
  const rise=city.groundAt(wx,wz,ground)-ground;
  points.setY(i,rise+.004+.029*Math.max(0,1-x*x-z*z));
 }
 surface.computeVertexNormals();
 const leaves=new T.Mesh(surface,forage);leaves.name='散切青草';leaves.position.set(muzzle.x,ground,muzzle.z);leaves.rotation.y=yaw;
 leaves.receiveShadow=true;scene.add(leaves);
 return leaves;
}

export async function placeMount(scene,city,hero,onHoof=()=>{},onNeigh=()=>{},blocksResident=()=>false){
 const [data,texture]=await Promise.all([
  new GLTFLoader().loadAsync('assets/riding-horse.glb?v=32'),
  new T.TextureLoader().loadAsync('assets/cut-forage.webp')
 ]);
 texture.colorSpace=T.SRGBColorSpace;
 const forage=new T.MeshStandardMaterial({map:texture,alphaTest:.30,side:T.DoubleSide,roughness:1});
 const feedPatches=[];
 const oldCitySpots=[[2.5,130],[-4,117],[4,96],[-4,76],[3,56],[-35,59],[46,59],[-74,118],[83,118],[75,91]];
 const newCitySpots=[
  [-6,286],[8,304],[-8,342],[7.8,378],[-7.8,403],[8,431],
  [-42,394],[57,394],[-92,388],[99,395]
 ];
 const spots=[...oldCitySpots,...newCitySpots];
 const herd=[];
 for(const [index,[cx,cz]] of spots.entries()){
  let spawn=null;
  for(let r=0;r<=10&&!spawn;r+=1.5){
   for(let j=0;j<8;j++){
    const x=cx+r*Math.cos(j*Math.PI/4),z=cz+r*Math.sin(j*Math.PI/4);
    const ground=city.groundAt(x,z);
    if(index>=oldCitySpots.length){
     // Check the whole standing and mounting area, including the rider's approach on either flank.
     let clear=true;
     for(let a=-1.4;a<=1.41&&clear;a+=.28)for(let b=-1.4;b<=1.41;b+=.28){
      if(city.blocked(x+a,z+b)||(city.courtyard?.headroom(x+a,z+b)??0)<1.05||Math.abs(city.groundAt(x+a,z+b)-ground)>.22){clear=false;break;}
     }
     if(!clear)continue;
    }
    if([[0,0],[1.4,0],[-1.4,0],[0,1.4],[0,-1.4]].every(([a,b])=>!city.blocked(x+a,z+b)&&(city.courtyard?.headroom(x+a,z+b)??Infinity)>=1.05&&Math.abs(city.groundAt(x+a,z+b)-ground)<.22)){
     spawn=[x,z];break;
    }
   }
  }
  if(!spawn)throw Error('驿马附近没有可通行的落脚点 '+(index+1));
  const horse=makeHorse(scene,city,hero,data,spawn,index,feedPatches,onHoof,(x,z,y)=>herd.some((h,j)=>j!==index&&h.blocksFoot(x,z,y)),blocksResident);
  herd.push(horse);
  // The south gate and western hitching spot have fixed supplies shared by the herd.
  if(index===0||index===7){
   const muzzle=horse.spawnMuzzle;
   feedPatches.push(placeGroundForage(scene,forage,muzzle,horse.state().yaw,city));
  }
 }
 let idleCallIn=18;
 let selected=null,called=null,interior=null,guest=null,returnHorse=null;
 const present=()=>interior?(guest?[guest]:[]):herd;
 const nearest=()=>present().reduce((best,h)=>!best||h.distance()<best.distance()?h:best,null);
 const target=()=>selected||nearest();
 return {
  nearby:()=>nearest()?.nearby()??false,distance:()=>nearest()?.distance()??Infinity,
  blocksFoot:(x,z,y)=>present().some(h=>h.blocksFoot(x,z,y)),
  setInterior(space){
   selected?.cancel();selected=called=null;
   if(returnHorse)returnHorse();
   guest=returnHorse=null;interior=space;
  },
  summon(byResident){
   if(selected?.active)return '坐骑就在身下。';
   const horse=nearest()??herd[0];
   const transfer=interior&&!guest?horse.visit(interior):null;
   if(!horse.callBeside(byResident)){
    transfer?.();return '附近没有足够的落脚处，请往空地走几步。';
   }
   if(transfer){guest=horse;returnHorse=transfer;}
   called=horse;idleCallIn=26;onNeigh(horse.distance());return '坐骑已到身旁 · F 上马';
  },
  jump:()=>selected?.jump()??false,
  get calledNearby(){return called?.nearby()??false;},
  toggle(){const h=called?.nearby()?called:target();called=null;const msg=h.toggle();selected=h.active?h:null;return msg;},
  update(dt,...args){
   idleCallIn-=dt;
   if(idleCallIn<=0){
    const h=nearest();if(h&&h.distance()<16&&!selected)onNeigh(h.distance());
    idleCallIn=21+Math.random()*17;
   }
   if(called&&!called.nearby())called=null;let occupied=false;for(const h of present()){occupied=h.tick(dt,...args)||occupied;}if(selected&&!selected.active)selected=null;return occupied;},
  home(){for(const h of herd)h.home();selected=null;},
  cancel(){selected?.cancel();selected=called=null;},
  stabilizeRiderCamera(position){if(selected?.active)position.sub(selected.saddleMotion);},
  state:()=>target()?.state()??{mode:'free'},list:()=>herd.map(h=>h.state()),
  get active(){return Boolean(selected?.active);},get floor(){return selected?.floor??nearest()?.floor??0;},get lift(){return selected?.lift??0;}
 };
}
function makeHorse(scene,outdoors,hero,data,spawn,index,feedPatches,onHoof,otherHorses,blocksResident){
 let city=outdoors;
 const occupied=(x,z,y)=>city===outdoors&&otherHorses(x,z,y);
 const root=new T.Group(),model=cloneRig(data.scene);
 root.rotation.order='YXZ';root.name=index?'驿马 '+(index+1):'南门驿马';root.add(model);scene.add(root);
 const scale=1.55/.8956; // The measured withers of the source horse are .8956 m.
 model.scale.setScalar(scale);model.position.set(.17*scale,0,.015*scale);
 const back=model.getObjectByName('SeatAnchor');
 model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;}});
 // Compare the animated saddle with its rest anchor to isolate the horse's gait.
 const restSaddle=root.worldToLocal(back.getWorldPosition(new T.Vector3()));
 const saddleMotion=new T.Vector3();
 const mixer=new T.AnimationMixer(model);
 const actions=Object.fromEntries(data.animations.map(clip=>[clip.name,mixer.clipAction(clip).setEffectiveWeight(clip.name==='Tail'?1:0).play()]));
 const pad=new T.Group();root.add(pad);
 // A shaped leather seat follows the withers without scaling the rider or horse.
 const leather=new T.MeshStandardMaterial({color:0x59331e,roughness:.9,side:T.DoubleSide});
 const pts=[],idx=[];
 for(let j=0;j<=8;j++)for(let i=0;i<=12;i++){
  const u=i/6-1,v=j/4-1;
  // Round all four corners where the leather turns down the horse's flanks.
  const side=u*u,end=v*v;
  pts.push(u*(.27-.055*end),.045+.065*end-.16*side,v*(.31-.065*side));
  if(i&&j){const k=j*13+i;idx.push(k-14,k-1,k,k-14,k,k-13);}
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(idx);geo.computeVertexNormals();
 const saddle=new T.Mesh(geo,leather);saddle.castShadow=true;pad.add(saddle);
 // Two supple straps join the animated bit to the rider's wrists. When
 // unmounted, their loose ends rest on the front of the saddle.
 const segments=12,ringSize=4,straps=new Float32Array(2*(segments+1)*ringSize*3),indices=[];
 for(let side=0;side<2;side++)for(let k=0;k<segments;k++)for(let j=0;j<ringSize;j++){
  const a=(side*(segments+1)+k)*ringSize,b=a+ringSize,m=(j+1)%ringSize;
  indices.push(a+j,b+j,b+m,a+j,b+m,a+m);
 }
 const strapGeo=new T.BufferGeometry(),points=new T.BufferAttribute(straps,3).setUsage(T.DynamicDrawUsage);
 strapGeo.setAttribute('position',points);strapGeo.setIndex(indices);
 const reins=new T.Mesh(strapGeo,new T.MeshBasicMaterial({color:0x92623c,side:T.DoubleSide}));
 reins.frustumCulled=false;scene.add(reins);
 const ends=['L','R'].map(id=>({bit:model.getObjectByName('Bit'+id),hand:id+'_Hand'}));
 const palm=new T.Vector3(),outward=new T.Vector3();
 const bit=new T.Vector3(),grip=new T.Vector3(),rest=new T.Vector3(),c=new T.Vector3(),normal=new T.Vector3(),cross=new T.Vector3(),tan=new T.Vector3(),pt=new T.Vector3();
 function drawReins(weight){
  for(let side=0;side<2;side++){
   ends[side].bit.getWorldPosition(bit);const hand=hero.bones[ends[side].hand].bone;
   hand.getWorldPosition(grip);hand.parent.getWorldPosition(palm);
   grip.addScaledVector(palm.sub(grip).normalize(),-.052);
   bit.copy(root.worldToLocal(bit));const sign=Math.sign(bit.x)||1;root.localToWorld(bit);
   rest.set(sign*.24,.075,.12);pad.localToWorld(rest);grip.lerp(rest,1-weight);
   c.copy(bit).lerp(grip,.52);c.y-=.14+.67*(1-weight);
   outward.set(sign*(.29+.34*(1-weight)),0,0).applyAxisAngle(up,root.rotation.y);
   c.add(outward);
   for(let k=0;k<=segments;k++){
    const t=k/segments,u=1-t;
    pt.copy(bit).multiplyScalar(u*u).addScaledVector(c,2*u*t).addScaledVector(grip,t*t);
    tan.copy(c).sub(bit).multiplyScalar(u).addScaledVector(grip,t).addScaledVector(c,-t).normalize();
    normal.crossVectors(tan,up).normalize();cross.crossVectors(tan,normal);
    for(let j=0;j<ringSize;j++){
     const a=j*Math.PI/2,v=.017*Math.cos(a),w=.007*Math.sin(a);
     points.setXYZ((side*(segments+1)+k)*ringSize+j,pt.x+normal.x*v+cross.x*w,pt.y+normal.y*v+cross.y*w,pt.z+normal.z*v+cross.z*w);
    }
   }
  }
  points.needsUpdate=true;
 }
 const seat=new T.Vector3(),local=new T.Vector3(),direction=new T.Vector3(),from=new T.Vector3(),stand=new T.Vector3();
 let mode='free',clock=0,speed=0,floor=0,side=1,entryYaw=0,progress=0,animation='Tail',idleTime=0,riderLift=0;
 let airborne=false,jumpSpeed=0;
 const legPose=[['HorseLHumerus',-.36],['HorseFrontRLegHumerus',-.36],['HorseLMetacarpus',.71],['HorseFrontRLegMetacarpus',.71],['HorseLFemur',-.33],['HorseRFemur',-.33],['HorseLTibia',.45],['HorseRTibia',.45]].map(([name,bend])=>({bone:model.getObjectByName(name),bend,base:new T.Quaternion()}));
 const jointAxis=new T.Vector3(),parentQ=new T.Quaternion(),bendQ=new T.Quaternion();
 let legsBent=false;
 function headClearance(x,z,yaw){
  const room=city.courtyard?.headroom;if(!room)return Infinity;
  const c=Math.cos(yaw),s=Math.sin(yaw);let height=Infinity;
  for(const [l,f] of [[0,0],[.29,.70],[-.29,.70],[.29,-.68],[-.29,-.68]]){
   height=Math.min(height,room(x+l*c+f*s,z-l*s+f*c,Math.max(.26,root.position.y-floor))-1.05);
  }
  return Math.max(0,height);
 }
 function jump(){
  if(mode!=='ridden'||airborne||headClearance(root.position.x,root.position.z,root.rotation.y)<.22)return false;
  jumpSpeed=6.05;airborne=true;onHoof(true,-1);return true;
 }
 function resetJump(){airborne=false;jumpSpeed=0;root.rotation.x=0;root.position.y=floor;}
 // Sample the grazing pose to put the feed under the actual animated muzzle.
 const grazingSpot=new T.Vector3(),feedSpot=new T.Vector3();
 actions.Tail.setEffectiveWeight(0);actions.Graze.setEffectiveWeight(1);
 mixer.update(0);root.updateMatrixWorld(true);
 ends[0].bit.getWorldPosition(bit);ends[1].bit.getWorldPosition(grip);
 root.worldToLocal(grazingSpot.copy(bit).lerp(grip,.5));
 grazingSpot.z+=.045; // Offset from the bit to the contact point on the lower muzzle.
 actions.Graze.setEffectiveWeight(0);actions.Tail.setEffectiveWeight(1);mixer.update(0);
 function home(){
  root.position.set(spawn[0],0,spawn[1]);floor=city.groundAt(root.position.x,root.position.z);
  root.position.y=floor;root.rotation.y=Math.PI+index*2.4;root.updateMatrixWorld(true);
  resetJump();speed=0;idleTime=index*1.53;mode='free';riderLift=0;
 }
 function approachPoint(sign){
  local.set(sign*.83,0,-.06).applyAxisAngle(up,root.rotation.y).add(root.position);
  local.y=city.groundAt(local.x,local.z,floor)+.01;return local.clone();
 }
 function clearPath(a,b){
  let h=a.y-.01;
  const n=Math.max(1,Math.ceil(a.distanceTo(b)/.12));
  for(let i=1;i<=n;i++){
   const t=i/n,x=T.MathUtils.lerp(a.x,b.x,t),z=T.MathUtils.lerp(a.z,b.z,t);
   if((blocksResident(T.MathUtils.lerp(a.x,b.x,(i-1)/n),T.MathUtils.lerp(a.z,b.z,(i-1)/n),x,z,h,.32,1.82))||city.blocked(x,z)||city.canStep?.(T.MathUtils.lerp(a.x,b.x,(i-1)/n),T.MathUtils.lerp(a.z,b.z,(i-1)/n),x,z,h)===false)return false;
   h=city.groundAt(x,z,h);
  }
  return Math.abs(h-b.y)<.45;
 }
 function nearby(){const foot=hero.root.position;return mode==='free'&&Math.hypot(foot.x-root.position.x,foot.z-root.position.z)<2.65&&Math.abs(foot.y-floor)<.65;}
 function blocksFoot(x,z,y){
  if(mode!=='free'||Math.abs(y-floor)>1.65||Math.abs(x-root.position.x)>1.1||Math.abs(z-root.position.z)>1.1)return false;
  local.set(x-root.position.x,0,z-root.position.z).applyAxisAngle(up,-root.rotation.y);
  return (local.x/.49)**2+(local.z/1.05)**2<1;
 }
 function riderHeading(){
  direction.set(0,0,1).applyQuaternion(hero.root.quaternion);
  return Math.atan2(direction.x,direction.z);
 }
 function toggle(){
  const foot=hero.root.position;
  if(mode==='ridden'){
   if(airborne)return '落地后可以下马。';
   if(Math.abs(speed)>.55)return '先松开移动键，待马停稳再下马。';
   for(const s of [side,-side]){
    const p=approachPoint(s);
    if(occupied(p.x,p.z,p.y)||!clearPath(root.position,p))continue;
    stand.copy(p);side=s;mode='dismount';clock=0;return '';
   }
   return '马侧空间不足，请到开阔处下马。';
  }
  if(!nearby())return '';
  const signed=local.copy(foot).sub(root.position).applyAxisAngle(up,-root.rotation.y);
  side=signed.x>=0?1:-1;
  const p=approachPoint(side);
  if(!clearPath(foot,p))return '请绕到马身旁边上马。';
  from.copy(foot);stand.copy(p);entryYaw=riderHeading();mode='approach';clock=0;
  return '';
 }
 function bodyContact(x,z,yaw,h,placing,push){
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  for(const along of [-.65,0,.65]){
   const px=x+along*sin,pz=z+along*cos;
   const ax=placing?px:root.position.x+along*Math.sin(root.rotation.y),az=placing?pz:root.position.z+along*Math.cos(root.rotation.y);
   if(blocksResident(ax,az,px,pz,h,.41,2.6,push))return true;
  }
  return false;
 }
 function fits(x,z,yaw,h,placing=false,lift=0){
  const sin=Math.sin(yaw),cos=Math.cos(yaw),clearance=Math.max(placing?0:.26,lift);
  for(const [l,f] of [[0,0],[.24,.62],[-.24,.62],[.24,-.61],[-.24,-.61]]){
   const px=x+l*cos+f*sin,pz=z-l*sin+f*cos;
   if(occupied(px,pz,h)||city.blocked(px,pz,clearance)||Math.abs(city.groundAt(px,pz,h)-h)>(placing?.43:.53)||
     (city.courtyard?.headroom(px,pz,clearance)??Infinity)<1.05+lift)return false;
  }
  return !placing||!bodyContact(x,z,yaw,h,true,false);
 }
 function callBeside(byResident){
  const foot=hero.root.position,facing=riderHeading();
  for(const r of [1.45,1.85,2.22]){
   for(const turn of [0,Math.PI,Math.PI/4,-Math.PI/4,3*Math.PI/4,-3*Math.PI/4,Math.PI/2,-Math.PI/2]){
    const angle=facing+turn,c=Math.cos(angle),s=Math.sin(angle),x=foot.x+r*c,z=foot.z-r*s;
    const h=city.groundAt(x,z,foot.y);
    if(Math.abs(h-foot.y)>.38||byResident(x,z)||!fits(x,z,angle,h,true))continue;
    const flank=new T.Vector3(x-.83*c-.06*s,0,z+.83*s-.06*c);
    flank.y=city.groundAt(flank.x,flank.z,h)+.01;
    if(occupied(flank.x,flank.z,flank.y)||!clearPath(foot,flank)||!clearPath(flank,new T.Vector3(x,h,z)))continue;
    root.position.set(x,h,z);root.rotation.y=angle;floor=h;idleTime=0;pending=0;
    root.visible=reins.visible=true;root.updateMatrixWorld(true);update(0,0,0,0,0,false);
    return true;
   }
  }
  return false;
 }
 function ride(dt,x,z,yaw,run){
  const moving=x!==0||z!==0;
  const reversing=z>0;
  const wanted=reversing?-1.12:moving?(run?7.8:1.65):0;
  if(!airborne)speed=T.MathUtils.damp(speed,wanted,moving?3.1:7,dt);
  if(Math.abs(speed)<.035)speed=0;
  if(reversing&&x){
   const angle=root.rotation.y+x*1.25*dt;
   if(fits(root.position.x,root.position.z,angle,floor,false,Math.max(0,root.position.y-floor)))root.rotation.y=angle;
  }else if(moving&&!reversing){
   const target=Math.atan2(x,z)+yaw,turn=clamp(deltaAngle(root.rotation.y,target),-3*dt,3*dt);
   const angle=root.rotation.y+turn;
   if(fits(root.position.x,root.position.z,angle,floor,false,Math.max(0,root.position.y-floor)))root.rotation.y=angle;
   if(Math.abs(deltaAngle(root.rotation.y,target))>1)speed=Math.min(speed,1.4);
  }
  const n=Math.max(1,Math.ceil(Math.abs(speed)*dt/.11)),step=speed*dt/n;
  for(let i=0;i<n&&step!==0;i++){
   direction.set(0,0,step).applyAxisAngle(up,root.rotation.y);
   const {x,z}=root.position,lift=Math.max(0,root.position.y-floor),yaw=root.rotation.y;
   const attempt=(dx,dz)=>{
    const nx=x+dx,nz=z+dz;
    if(!fits(nx,nz,yaw,floor,false,lift))return false;
    const ground=city.groundAt(nx,nz,floor),rise=ground-floor;
    if(city.canStep?.(x,z,nx,nz,floor)===false&&!(rise>0&&rise<=.5&&city.courtyard?.lowTop?.(nx,nz)))return false;
    if(bodyContact(nx,nz,yaw,root.position.y,false,true))return false;
    if(!airborne&&rise>.17){airborne=true;jumpSpeed=2.75;root.position.y=Math.max(root.position.y,ground);}
    root.position.x=nx;root.position.z=nz;floor=ground;return true;
   };
   if(attempt(direction.x,direction.z))continue;
   let moved=false;
   for(const sign of [1,-1]){
    const dx=direction.x*.68-sign*direction.z*.70,dz=direction.z*.68+sign*direction.x*.70;
    if(!fits(x+dx/Math.abs(step)*.48,z+dz/Math.abs(step)*.48,yaw,floor,false,lift))continue;
    if(attempt(dx,dz)){moved=true;break;}
   }
   if(!moved){speed=0;break;}
  }
  if(airborne){
   const limit=floor+headClearance(root.position.x,root.position.z,root.rotation.y);
   root.position.y+=jumpSpeed*dt-6.6*dt*dt;jumpSpeed-=13.2*dt;
   if(root.position.y>limit){root.position.y=limit;jumpSpeed=Math.min(0,jumpSpeed);}
   const rise=Math.max(0,root.position.y-floor);
   root.rotation.x=-.042*jumpSpeed*Math.min(1,rise/.28);
   if(jumpSpeed<=0&&root.position.y<=floor){resetJump();onHoof(true,1);}
  }else root.position.y=floor;
 }
 function pose(t){
  const foot=hero.root.position;
  const across=ease(.28,.88,t),height=ease(.04,.67,t);
  foot.copy(stand).lerp(seat,across);
  hero.root.rotation.set(0,root.rotation.y-side*(1-ease(.12,.93,t))*Math.PI/2,0);
  // The hip, not the character origin, is the saddle contact.
  root.localToWorld(saddleMotion.copy(restSaddle));
  saddleMotion.y+=.045;
  saddleMotion.subVectors(seat,saddleMotion);
  saddleMotion.x*=across;saddleMotion.z*=across;saddleMotion.y*=height;
  const contact=hero.rideHipOffset;
  direction.set(contact.x,0,contact.z).applyAxisAngle(up,hero.root.rotation.y);
  foot.x-=direction.x*across;foot.z-=direction.z*across;
  foot.y=T.MathUtils.lerp(stand.y,seat.y+.14-contact.y,height)+.16*Math.sin(Math.PI*ease(.16,.95,t));
  hero.ridePose(t,side,Math.abs(speed),Math.sin(actions.Run.time*2*Math.PI/actions.Run.getClip().duration));
  riderLift=foot.y-floor;
 }
 function update(dt,time,x,z,yaw,run){
  const active=mode!=='free';clock+=dt;idleTime+=dt;
  if(mode==='ridden')ride(dt,x,z,yaw,run);
  root.localToWorld(feedSpot.copy(grazingSpot));
  const atFeed=city===outdoors&&feedPatches.some(({position:p})=>Math.hypot(feedSpot.x-p.x,feedSpot.z-p.z)<.16&&Math.abs(floor-p.y)<.18);
  const grazing=mode==='free'&&atFeed&&idleTime%17>7&&!nearby();
  animation=speed>3?'Run':Math.abs(speed)>.12?'Walk':grazing?'Graze':'Tail';
  const weights={Walk:0,Run:0,Tail:0,Graze:0};
  const stride=ease(.035,.9,Math.abs(speed)),gallop=ease(2.1,5.6,speed);
  weights.Walk=stride*(1-gallop);weights.Run=stride*gallop;weights[grazing?'Graze':'Tail']=1-stride;
  for(const [name,a] of Object.entries(actions)){
   a.setEffectiveWeight(T.MathUtils.damp(a.getEffectiveWeight(),weights[name],grazing?2.3:6,dt));
   if(name==='Walk'||name==='Run')a.setEffectiveTimeScale((speed<0?-1:1)*clamp(Math.abs(speed)/(name==='Walk'?1.28:6.25),.55,1.65));
  }
  const galloping=animation==='Run',gait=galloping?actions.Run:actions.Walk;
  const oldPhase=gait.time/gait.getClip().duration;
  if(legsBent){for(const j of legPose)j.bone.quaternion.copy(j.base);legsBent=false;}
  mixer.update(dt);
  if(airborne){
   const tuck=ease(0,.80,root.position.y-floor);
   for(const j of legPose){
    j.base.copy(j.bone.quaternion);j.bone.parent.getWorldQuaternion(parentQ);
    jointAxis.set(1,0,0).applyAxisAngle(up,root.rotation.y).applyQuaternion(parentQ.invert());
    j.bone.quaternion.premultiply(bendQ.setFromAxisAngle(jointAxis,j.bend*tuck));
   }
   legsBent=true;
  }
  if(mode==='ridden'&&!airborne&&Math.abs(speed)>.12){
   const phase=gait.time/gait.getClip().duration,sign=Math.sign(speed);
   const travel=((phase-oldPhase)*sign+1)%1;
   const contacts=galloping?[[.09,1],[.18,-1],[.27,1],[.43,-1]]:[[.09,1],[.34,-1],[.66,-1],[.84,1]];
   for(const [marker,side] of contacts){
    const offset=((marker-oldPhase)*sign+1)%1;
    if(offset>0&&offset<=travel)onHoof(galloping,side);
   }
  }
  root.updateMatrixWorld(true);back.getWorldPosition(seat);
  pad.position.copy(root.worldToLocal(local.copy(seat)));seat.y+=.045;
  if(mode==='approach'){
   const duration=Math.max(.3,from.distanceTo(stand)/2.5),t=ease(0,duration,clock);
   hero.root.position.copy(from).lerp(stand,t);
   const aim=root.rotation.y-side*Math.PI/2;
   hero.root.rotation.set(0,entryYaw+deltaAngle(entryYaw,aim)*t,0);
   hero.update(dt,from.distanceTo(stand)*6*clamp(clock/duration,0,1)*(1-clamp(clock/duration,0,1))/duration,time);
   if(clock>=duration){mode='mount';clock=0;progress=0;}
  }else if(mode==='ridden'){
   stand.copy(approachPoint(side));pose(1);
  }else if(mode==='mount'||mode==='dismount'){
   progress=clamp(clock/1.25,0,1);const gettingOn=mode==='mount';
   pose(gettingOn?progress:1-progress);
   if(progress===1){mode=gettingOn?'ridden':'free';clock=0;idleTime=0;if(!gettingOn){riderLift=0;hero.update(0,0,time);}}
  }
  drawReins(mode==='ridden'?1:mode==='mount'?ease(.06,.55,progress):mode==='dismount'?ease(.06,.55,1-progress):0);
  return active;
 }
 function cancel(){saddleMotion.set(0,0,0);resetJump();if(mode!=='free')hero.ridePose(0,side,0);mode='free';speed=0;riderLift=0;}
 home();update(0,0,0,0,0,false);
 let pending=0;
 function distance(){return Math.hypot(hero.root.position.x-root.position.x,hero.root.position.z-root.position.z);}
 function tick(dt,...args){
  const d=distance();root.visible=reins.visible=d<145||mode!=='free';
  pending+=dt;
  if(!root.visible){pending=0;return false;}
  if(mode==='free'&&d>22&&pending<(d>55?.26:.085))return false;
  const step=pending;pending=0;return update(step,...args);
 }
 function visit(space){
  const position=root.position.clone(),yaw=root.rotation.y,originalFloor=floor;
  city=space;space.scene.add(root,reins);
  return ()=>{
   cancel();city=outdoors;scene.add(root,reins);floor=originalFloor;
   root.position.copy(position);root.rotation.y=yaw;root.updateMatrixWorld(true);
   update(0,0,0,0,0,false);
  };
 }
 return {visit,saddleMotion,spawnMuzzle:root.localToWorld(grazingSpot.clone()),distance,nearby,blocksFoot,callBeside,toggle,jump,tick,cancel,home,get active(){return mode!=='free';},get floor(){return floor;},get lift(){return riderLift;},
  state:()=>({id:index+1,mode,animation,speed,airborne,height:root.position.y-floor,position:root.position.toArray(),seat:seat.toArray(),yaw:root.rotation.y})};
}
