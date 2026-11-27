import * as T from 'three';

export function nearestSeat(space,p){
 let nearest=null,distance=1.28;
 for(const s of space.seats??[]){
  const d=Math.hypot(s.x-p.x,s.z-p.z);
  if(d>=distance||Math.abs(s.y-p.y-.48)>.64)continue;
  // Check the approach until the edge of the seat itself.
  let clear=true;
  for(let t=.18;t*d<d-.44&&t<1;t+=.18)
   if(space.blocked(p.x+(s.x-p.x)*t,p.z+(s.z-p.z)*t)){clear=false;break;}
  if(clear){distance=d;nearest=s;}
 }
 return nearest;
}
export function advanceSeat(s,actor,dt){
 s.t=T.MathUtils.clamp(s.t+dt*(s.rising?-1:1)/.86,0,1);
 const ease=t=>t*t*(3-2*t);
 const slide=ease(Math.min(1,s.t*1.45)),bend=ease(s.t);
 const p=actor.root.position,seat=s.seat;
 p.x=T.MathUtils.lerp(s.from.x,seat.x,slide);p.z=T.MathUtils.lerp(s.from.z,seat.z,slide);
 actor.root.rotation.y=s.yaw+Math.atan2(Math.sin(seat.angle-s.yaw),Math.cos(seat.angle-s.yaw))*slide;
 s.weight=bend;actor.root.updateMatrixWorld(true);actor.sit(seat,bend);
 if(s.rising&&s.t===0){p.copy(s.from);actor.root.rotation.y=s.yaw;actor.resetSupport();return true;}
 return false;
}
export function furnishRoom(room,wood){
 if(room.seats)return;
 room.seats=[];
 if(room.scene.name==='皇宫内殿')return;
 if(room.scene.name!=='南郊佛殿'){
  room.seats.push({x:.01,z:-8.69,y:.56,angle:0},{x:-.01,z:8.58,y:.56,angle:Math.PI},{x:-1.42,z:-7.60,y:.44,angle:Math.PI/2});
  return;
 }
 const anchors=[[-5,-6],[-5,6],[17,-11],[17,11]];
 addBenches(room.scene,room,wood,anchors);
}
export function addBenches(scene,room,wood,anchors){
 const blocked=room.blocked,benches=[];
 for(const [ax,az] of anchors){
  let placed=false;
  for(const dx of [0,1,-1,2,-2])for(const dz of [0,1,-1,2,-2]){
   if(placed)continue;
   const x=ax+dx,z=az+dz,y=room.groundAt(x,z);
   if([[-.8,0],[0,0],[.8,0],[-.5,.85],[.5,.85]].some(([a,b])=>blocked(x+a,z+b)||Math.abs(room.groundAt(x+a,z+b)-y)>.09))continue;
   const bench=new T.Group();bench.position.set(x,y,z);bench.name='木长凳';
   const piece=(a,h,b,w,t,d)=>{const o=new T.Mesh(new T.BoxGeometry(w,t,d),wood);o.position.set(a,h,b);o.castShadow=o.receiveShadow=true;bench.add(o);};
   piece(0,.43,0,1.65,.09,.44);for(const a of [-.62,.62])for(const b of [-.14,.14])piece(a,.20,b,.085,.40,.085);
   scene.add(bench);benches.push({x,z});
   for(const a of [-.39,.39])room.seats.push({x:x+a,y:y+.475,z,angle:0});placed=true;
  }
 }
 room.blocked=(x,z,h)=>blocked(x,z,h)||benches.some(b=>Math.abs(x-b.x)<.94&&Math.abs(z-b.z)<.33);
}