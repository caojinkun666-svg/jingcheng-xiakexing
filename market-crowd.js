import {clearBody} from './resident-space.js?v=86';
import {loadActor} from './actor-v3.js?v=44';

const heights=[1.65,1.79,1.69,1.67,1.27,1.77,1.64,1.71,1.75,1.60];
const identities=['端盘伙计','戏班伶人','采买街坊','布行客人','赶集孩童','巡街武士','逛街姑娘','书生','出游官员','街坊长者'];
const clothes=[0,3,6,2,7,4,9,null,2,3,6,5,7,8];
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
 // Centres, orientation, street length, carriageway half-width and population in world metres.
 const streets=[
  ['old',0,91,0,63,5.4,37],['old',-21,118.3,1,68,2.85,24],['old',22,58.5,1,64,2.9,21],
  ['link',0,199,0,73,6.45,36],
  ['south',0,388,0,54,7.1,46],['south',-32,388,1,54,5.8,21],['south',32,388,1,54,5.8,21],
  ['stage',-55,115,1,13,2.9,4],
  ['old',0,97,0,38,5.4,14],['old',44,118.3,1,34,2.9,10],
  ['link',0,212,0,42,6.45,14],
  ['south',0,305,0,39,6.5,14],['south',0,349,0,37,6.6,12],
  ['south',0,389,0,40,7.1,8],['south',0,430,0,31,6.6,8]
 ];
 let seed=17421,serial=0;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const plans=[],spots=npcs.map(n=>n.actor.root.position);
 for(const [district,cx,cz,cross,length,half,count] of streets){
  let made=0;
  for(let attempt=0;made<count&&attempt<count*55;attempt++){
   // Small groups linger by shopfronts, with other walkers crossing between them.
   const browsing=made%5<2,cluster=Math.floor(made/7)%4;
   const u=browsing?((cluster+.5)/4-.5)*length+(random()-.5)*Math.min(8,length/3):(random()-.5)*length;
   const side=browsing?(cluster%2===0?-1:1):(random()<.5?-1:1);
   const lane=side*(browsing?.62+random()*.34:.15+random()*.83)*half;
   const x=cx+(cross?u:lane),z=cz+(cross?lane:u);
   const stride=(random()<.5?-1:1)*(browsing?1.2+random()*2.5:2.2+random()*5.6);
   const across=(random()-.5)*(made%4===0?half*1.7:1.4);
   const end=[x+(cross?stride:across),z+(cross?across:stride)];
   if(spots.some(p=>(p.x-x)**2+(p.z-z)**2<.95**2)||!walkable(city,x,z,...end,parkedHorse))continue;
   const model=district==='stage'&&made<2?1:clothes[(serial+Math.floor(random()*3))%clothes.length];
   const id='market-walker-'+serial++;
   const heightOffset=(random()-.5)*.085,paceOffset=random()*.48,phase=random();
   spots.push({x,z});made++;
   // Keep vacant slots in the seeded layout so other walkers retain their IDs and routes.
   if(model===null)continue;
   const height=heights[model]+heightOffset,speed=(model===9?.66:model===4?1.05:.85)+paceOffset;
   plans.push({id,name:identities[model],role:'赶集街坊',district,model,height,speed,path:[[x,z],end],phase,browseYaw:browsing?(cross?(side>0?0:Math.PI):side*Math.PI/2):null,extra:true,targetIndex:1});
  }
 }
 await Promise.all(plans.map(async spec=>{
  const actor=await loadActor(scene,{url:'assets/market-crowd/citizen-'+spec.model+'.glb?v=127',height:spec.height,walkStyle:'crowd'+spec.model,walkSeed:spec.phase,groundAt:city.groundAt});
  const [[x,z],[a,b]]=spec.path;actor.root.position.set(x,city.groundAt(x,z),z);actor.root.rotation.y=Math.atan2(a-x,b-z);actor.update(.016,0,0);
  spec.actor=actor;
 }));
 npcs.push(...plans);
}

// Only neighbours in adjacent cells take part in close-range spacing.
export function streetTraffic(city,npcs,parkedHorse){
 const cells=new Map(),cell=2;
 function index(x,z){return (Math.floor(x/cell)+1024)*2048+Math.floor(z/cell)+1024;}
 const radius=n=>n.id==='rider'?.76:Math.max(.22,Math.min(.39,(n.height??1.65)*.20));
 let playerBodies=[];
 function track(n){
  const p=n.actor.root.position,k=index(p.x,p.z);
  if(k===n.trafficCell)return;
  cells.get(n.trafficCell)?.delete(n);
  if(!cells.has(k))cells.set(k,new Set());
  cells.get(k).add(n);n.trafficCell=k;
 }
 function refresh(viewer,horse){
  for(const n of npcs)track(n);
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
 function blocksMove(ax,az,bx,bz,y,r=.32,height=1.82,self=null){
  const k=index(bx,bz);
  for(const dx of [-2048,0,2048])for(const dz of [-1,0,1]){
   const bucket=cells.get(k+dx+dz);if(!bucket)continue;
   for(const n of bucket){
    if(n===self||n.vital?.down)continue;
    const p=n.actor.root.position;
    if(hits(ax,az,bx,bz,y,height,r,p.x,p.z,p.y,n.height??1.65,radius(n)))return true;
   }
  }
  return false;
 }
 function crowded(n,x,z){
  const p=n.actor.root.position,r=radius(n),height=n.height??1.65;
  return blocksMove(p.x,p.z,x,z,p.y,r,height,n)||playerBodies.some(body=>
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
 return {refresh,track,blocksMove,crowded,avoidance};
}
