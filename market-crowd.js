import {marketRoster} from './market-roster158.js';
import {clearBody} from './resident-space.js?v=86';
import {loadActor} from './actor-v3.js?v=44';

const identities=['端盘伙计','戏班伶人','采买街坊','布行客人','赶集孩童','巡街武士','逛街姑娘','书生','出游官员','街坊长者'];
export function walkable(city,x,z,nx,nz,parkedHorse){
 const count=Math.max(1,Math.ceil(Math.hypot(nx-x,nz-z)/.32));let px=x,pz=z,h=city.groundAt(x,z);
 for(let i=0;i<=count;i++){
  const a=x+(nx-x)*i/count,b=z+(nz-z)*i/count,top=city.groundAt(a,b,h);
  if(parkedHorse?.(a,b,top)||!clearBody(city,a,b)||Math.abs(top-h)>.32||city.canStep?.(px,pz,a,b,h)===false)return false;
  px=a;pz=b;h=top;
 }
 return true;
}
export async function fillMarkets(scene,city,npcs,parkedHorse){
 // Use the city's original cast and routes. A moved building may require a nearby pavement.
 const spots=npcs.map(n=>n.actor.root.position);
 const plans=marketRoster.map(([serial,district,model,height,speed,phase,browseYaw,original])=>{
  const [[x,z],[a,b]]=original;
  let path=null,stand=null;
  for(let ring=0;ring<=12&&!path;ring++){
   const count=ring?12:1;
   for(let i=0;i<count&&!path;i++){
    const angle=2*Math.PI*i/count,dx=.62*ring*Math.cos(angle),dz=.62*ring*Math.sin(angle);
    const nx=x+dx,nz=z+dz;
    if(spots.some(p=>(p.x-nx)**2+(p.z-nz)**2<.75**2)||!clearBody(city,nx,nz))continue;
    if(!stand)stand=[nx,nz];
    if(walkable(city,nx,nz,a+dx,b+dz,parkedHorse))path=[[nx,nz],[a+dx,b+dz]];
   }
  }
  path??=[stand||[x,z],stand||[x,z]];
  spots.push({x:path[0][0],z:path[0][1]});
  return {id:'market-walker-'+serial,name:identities[model],role:'赶集街坊',district,model,height,speed,path,phase,browseYaw,extra:true,targetIndex:1};
 });
 await Promise.all(plans.map(async spec=>{
  const actor=await loadActor(scene,{url:'assets/market-crowd/citizen-'+spec.model+'.glb?v=127',height:spec.height,walkStyle:'crowd'+spec.model,walkSeed:spec.phase,groundAt:city.groundAt});
  const [[x,z],[a,b]]=spec.path;actor.root.position.set(x,city.groundAt(x,z),z);actor.root.rotation.y=Math.atan2(a-x,b-z);actor.update(.016,0,0);
  spec.actor=actor;
 }));
 npcs.push(...plans);
}

// Only neighbours in adjacent cells take part in close-range spacing.
export function streetTraffic(city,npcs,parkedHorse,onImpact){
 const cells=new Map(),cell=2;
 function index(x,z){return (Math.floor(x/cell)+1024)*2048+Math.floor(z/cell)+1024;}
 const radius=n=>n.id==='rider'?.76:Math.max(.22,Math.min(.39,(n.height??1.65)*.20));
 let playerBodies=[],now=0,nextContact=0;
 const indexed=new Set();
 function track(n){
  const p=n.actor.root.position,k=index(p.x,p.z);
  if(k===n.trafficCell)return;
  cells.get(n.trafficCell)?.delete(n);
  if(!cells.has(k))cells.set(k,new Set());
  cells.get(k).add(n);n.trafficCell=k;
 }
 function refresh(viewer,horse,time=0){
  now=time;
  const visible=new Set(npcs.filter(n=>n.actor.root.visible&&!n.vital?.down));
  for(const n of indexed)if(!visible.has(n)){cells.get(n.trafficCell)?.delete(n);delete n.trafficCell;indexed.delete(n);}
  for(const n of visible){indexed.add(n);track(n);}
  playerBodies=[];
  if(horse){
   for(const along of [-.65,0,.65])playerBodies.push({
    x:horse.position[0]+along*Math.sin(horse.yaw),z:horse.position[2]+along*Math.cos(horse.yaw),
    y:horse.position[1],height:2.6,radius:.44
   });
  }else if(viewer)playerBodies.push({x:viewer.x,y:viewer.y,z:viewer.z,height:1.82,radius:.32});
 }
 function hits(ax,az,bx,bz,y,height,r,cx,cz,cy,ch,cr){
  if(y>=cy+ch||y+height<=cy)return false;
  const dx=bx-ax,dz=bz-az,ox=ax-cx,oz=az-cz;
  const approach=-(ox*dx+oz*dz),length=dx*dx+dz*dz;
  if(length>0 && approach<=0)return false;
  const t=length>0?Math.min(1,approach/length):0;
  return (ox+dx*t)**2+(oz+dz*t)**2<(r+cr)**2;
 }
 function contact(ax,az,bx,bz,y,r=.32,height=1.82,self=null){
  const k=index(bx,bz);
  for(const dx of [-2048,0,2048])for(const dz of [-1,0,1]){
   const bucket=cells.get(k+dx+dz);if(!bucket)continue;
   for(const n of bucket){if(n===self||n.vital?.down||!n.actor.root.visible)continue;
    const p=n.actor.root.position;if(hits(ax,az,bx,bz,y,height,r,p.x,p.z,p.y,n.height??1.65,radius(n)))return n;
   }
  }
  return null;
 }
 function blocksMove(...args){return !!contact(...args);}
 function bumpMove(ax,az,bx,bz,y,r=.32,height=1.82,riding=false){
  const n=contact(ax,az,bx,bz,y,r,height);if(!n)return false;
  const p=n.actor.root.position;
  if(now>=nextContact){nextContact=now+.42;onImpact?.({x:ax,y,z:az},p.clone(),riding);}
  if(n.inConversation||n.prop||n.vital?.down)return true;
  const len=Math.hypot(bx-ax,bz-az);if(len<.00001)return true;
  const dx=(bx-ax)/len,dz=(bz-az)/len,lateral=(p.x-ax)*dz-(p.z-az)*dx;
  const side=Math.abs(lateral)>.03?Math.sign(lateral):(n.id.length%2?1:-1);
  for(const sign of [side,-side]){
   const shift=riding?.76:.40,nx=p.x+dz*shift*sign+dx*.12,nz=p.z-dx*shift*sign+dz*.12;
   if(!walkable(city,p.x,p.z,nx,nz,parkedHorse)||blocksMove(p.x,p.z,nx,nz,p.y,radius(n),height,n))continue;
   const home=n.yielding?.home||[p.x,p.z,n.actor.root.rotation.y],ground=city.groundAt(nx,nz,p.y);
   n.yielding={x:nx,z:nz,home,speed:0,until:now+1.5};
   p.set(nx,ground,nz);track(n);
   return !!contact(ax,az,bx,bz,y,r,height);
  }
  return true;
 }
 function crowded(n,x,z){
  const p=n.actor.root.position,r=radius(n),height=n.height??1.65;
  const other=contact(p.x,p.z,x,z,p.y,r,height,n);
  if(other&&now>=nextContact&&playerBodies.some(v=>Math.hypot(v.x-p.x,v.z-p.z)<9)){
   nextContact=now+.6;onImpact?.(p,other.actor.root.position,false);
  }
  return !!other||playerBodies.some(body=>
   hits(p.x,p.z,x,z,p.y,height,r,body.x,body.z,body.y,body.height,body.radius));
 }
 refresh();
 function avoidance(n,horse,time,dt){
  const root=n.actor.root,p=root.position;let y=n.yielding,threat=false;
  if(horse&&Math.abs(p.y-(horse.position[1]-horse.height))<1.05){
   const dx=p.x-horse.position[0],dz=p.z-horse.position[2],sgn=horse.speed<-.1?-1:1;
   const fx=Math.sin(horse.yaw)*sgn,fz=Math.cos(horse.yaw)*sgn;
   const ahead=dx*fx+dz*fz,lat=dx*fz-dz*fx;
   const look=Math.min(32,2.8+Math.abs(horse.speed)*4.6);
   threat=ahead> -1.25&&ahead<look&&Math.abs(lat)<2.20;
   if(threat&&(!y||y.returning||Math.abs((y.x-horse.position[0])*fz-(y.z-horse.position[2])*fx)<1.45)){
    const preferred=n.path?.[0][0]??p.x;
    const first=Math.abs(lat)>.10?Math.sign(lat):(Math.floor(preferred)%2===0?1:-1);
    let chosen=false;
    for(const side of [first,-first]){
     for(const offset of [0,.8,-.8,1.45,-1.45]){
      const amount=side*2.50-lat,x=p.x+fz*amount+fx*offset,z=p.z-fx*amount+fz*offset;
      if(!walkable(city,p.x,p.z,x,z,parkedHorse)||crowded(n,x,z))continue;
      y=n.yielding={x,z,home:y?.home??[p.x,p.z,root.rotation.y],speed:y?.speed??Math.min(1,n.actualSpeed||0),until:time+1.4};chosen=true;break;
     }
     if(chosen)break;
    }
   }
   if(y&&!y.returning&&ahead> -2.3&&ahead<look&&Math.abs(lat)<3.1)y.until=time+1.4;
  }
  if(!horse&&!y&&n.path&&playerBodies.length){
   const v=playerBodies[0],dx=p.x-v.x,dz=p.z-v.z,d=Math.hypot(dx,dz);
   if(d>.05&&d<1.4&&Math.abs(p.y-v.y)<.65){
    const x=p.x+dx/d*.83,z=p.z+dz/d*.83;
    if(walkable(city,p.x,p.z,x,z,parkedHorse)&&!crowded(n,x,z))y=n.yielding={x,z,home:[p.x,p.z,root.rotation.y],speed:.5,until:time+1.4};
   }
  }
  if(!y)return false;
  if(!threat&&time>y.until&&!y.returning){y.x=y.home[0];y.z=y.home[1];y.returning=true;}
  const dx=y.x-p.x,dz=y.z-p.z,d=Math.hypot(dx,dz);
  let moved=0,turn=0;
  if(d>.045){
   const heading=Math.atan2(dx,dz),err=Math.atan2(Math.sin(heading-root.rotation.y),Math.cos(heading-root.rotation.y));
   turn=Math.sign(err)*Math.min(Math.abs(err)/Math.max(dt,.001),2.6);
   root.rotation.y+=turn*dt;
   const pace=Math.min(y.returning?.94:1.32,Math.sqrt(2*1.35*d))*Math.max(0,Math.cos(err));
   y.speed+=Math.max(-1.35*dt,Math.min(1.05*dt,pace-y.speed));
   const step=Math.min(d,y.speed*dt);
   for(const angle of [0,.52,-.52]){
    const x=p.x+Math.sin(heading+angle)*step,z=p.z+Math.cos(heading+angle)*step;
    if(!walkable(city,p.x,p.z,x,z,parkedHorse)||crowded(n,x,z))continue;
    p.y=city.groundAt(x,z,p.y);p.x=x;p.z=z;moved=step/Math.max(dt,.001);break;
   }
  }else{
   y.speed=0;
   if(y.returning){
    const err=y.home[2]-root.rotation.y,delta=Math.atan2(Math.sin(err),Math.cos(err));
    if(n.path||Math.abs(delta)<.025)n.yielding=null;
    else{turn=Math.sign(delta)*Math.min(Math.abs(delta)/Math.max(dt,.001),2.1);root.rotation.y+=turn*dt;}
   }
  }
  n.actor.update(dt,moved,time,n.path?turn:0);n.actualSpeed=moved;return true;
 }
 return {refresh,track,blocksMove,bumpMove,crowded,avoidance};
}
