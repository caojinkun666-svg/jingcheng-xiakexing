import {streetRoute,walkSegment} from './street-navigation.js?v=155';
import * as T from 'three';

const directions=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const pos=(x,y,z)=>({x,y,z});

// Sample the same surfaces and step rules as the walking controller, including layered floors.
function traverse(walk,a,x,z,step){
 return walkSegment(walk,a,x,z);
}

class Frontier{
 nodes=[];
 push(node){
  const a=this.nodes;let i=a.length;a.push(node);
  while(i){const p=(i-1)>>1;if(a[p].score<=node.score)break;a[i]=a[p];i=p;}a[i]=node;
 }
 pop(){
  const a=this.nodes,first=a[0],last=a.pop();
  if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1].score<a[j].score)j++;if(a[j].score>=last.score)break;a[i]=a[j];i=j;}a[i]=last;}
  return first;
 }
}
function trace(node){const points=[];for(let n=node;n;n=n.parent)points.push(n);return points.reverse();}
function reached(a,goal,walk){
 return distance(a,goal)<goal.radius&&Math.abs(a.y-goal.y)<.85&&!!walkSegment(walk,a,goal.x,goal.z);
}
function* findPath(walk,start,goal,indoor,fine){
 const size=indoor?(fine?.26:.46):(fine?.82:1.65),sample=indoor?.17:.36;
 const frontier=new Frontier(),seen=new Map(),h=n=>distance(n,goal)+Math.abs(n.y-goal.y)*2.5;
 const origin={...start,ix:0,iz:0,cost:0,score:0};frontier.push(origin);
 let budget=indoor?24000:53000;
 while(frontier.nodes.length&&budget-->0){
  const n=frontier.pop();if(n.key&&seen.get(n.key)!==n){yield null;continue;}
  const d=distance(n,goal);
  if(reached(n,goal,walk))return trace(n);
  if(d<size*1.7+goal.radius&&d>.001){
   const fraction=goal.door?1:Math.max(.12,1-goal.radius*.72/d);
   const end=traverse(walk,n,n.x+(goal.x-n.x)*fraction,n.z+(goal.z-n.z)*fraction,sample);
   if(end&&reached(end,goal,walk))return [...trace(n),end];
  }
  yield null;
  for(const [dx,dz] of directions){
   const ix=n.ix+dx,iz=n.iz+dz,x=start.x+ix*size,z=start.z+iz*size;
   const flatKey=ix+','+iz,cost=n.cost+size*Math.hypot(dx,dz);
   if(!indoor&&seen.get(flatKey)?.cost<=cost+.00001)continue;
   const end=traverse(walk,n,x,z,sample);if(!end)continue;
   const key=indoor?flatKey+','+Math.round(end.y*3):flatKey;
   if(seen.get(key)?.cost<=cost+.00001)continue;
   const next={...end,ix,iz,parent:n,key,cost,score:cost+1.42*h(end)};
   seen.set(key,next);frontier.push(next);
  }
 }
 return null;
}

function* routeTo(walk,start,target,indoor){
  if(!indoor){const route=yield* streetRoute(walk,start,target);if(route)return route;}
  return yield* findPath(walk,start,target,indoor,false);
}
function triggerPoint(walk,anchor,test){
 for(let k=0;k<=16;k++){
  const r=k*.32,count=k?Math.ceil(2*Math.PI*k):1;
  for(let j=0;j<count;j++){
   const angle=j*2*Math.PI/count,x=anchor[0]+Math.sin(angle)*r,z=anchor[1]+Math.cos(angle)*r;
   const p=pos(x,walk.groundAt(x,z,0),z);
   if(test(p)&&!walk.blocked(x,z,0,p.y))return {...p,radius:.13,door:true};
  }
 }
 return null;
}
function projection(p,points,walk){
 let best=null;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
  const t=T.MathUtils.clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
  const q=pos(a.x+dx*t,a.y+(b.y-a.y)*t,a.z+dz*t),error=distance(p,q)+Math.abs(p.y-q.y)*1.6;
  if(error<=2.4&&(!best||error<best.error)&&walkSegment(walk,p,q.x,q.z))best={i,q,error};
 }
 return best;
}
export function createQuestGuide(preferences){
 const group=new T.Group();group.name='任务地面导视';group.visible=false;
 const geo=new T.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2);
 let marks=[],route=[],search=null,goal=null,doorGoal=null,origin=null,key=null,scene=null,fine=false,retryAt=0;
 const side=new T.Vector3(),up=new T.Vector3(),back=new T.Vector3(),matrix=new T.Matrix4();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function prepare(){
  const map=new T.TextureLoader().load('assets/quest-swallow82.webp');map.colorSpace=T.SRGBColorSpace;
  marks=Array.from({length:20},(_,i)=>{
   const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,toneMapped:false});
   const phase={value:0};
   if(!reduced)material.onBeforeCompile=shader=>{
    shader.uniforms.guidePhase=phase;
    shader.fragmentShader='uniform float guidePhase;\n'+shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
     float band=1.0-smoothstep(0.015,0.16,abs(vMapUv.y-guidePhase));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.0,0.97,0.72),band*0.73);`);
   };
   const mesh=new T.Mesh(geo,material);mesh.userData.phase=phase;mesh.renderOrder=2;group.add(mesh);return mesh;
  });
 }
 function reset(){route=[];search=null;goal=null;doorGoal=null;origin=null;fine=false;retryAt=0;group.visible=false;}
 function update(ctx){
  const {id,walk,room,player,floor,time}=ctx;
  if(!id||!preferences.guideEnabled||preferences.guideTransparency===100){if(key!==null){reset();key=null;}return;}
  if(id!==key||scene!==ctx.scene){reset();key=id;scene=ctx.scene;scene.add(group);}
  const address=ctx.addresses[id],person=ctx.npcs?.find(n=>n.id===id);
  if(person?.vital?.down){reset();return;}
  let target;
  if(person){
   const p=person.actor.root.position;target={x:p.x,y:p.y,z:p.z,radius:room?1.28:1.55};
  }else if(room||address){
   if(!doorGoal){
    const portal=!room&&ctx.portals.find(p=>p.name===address.room);
    const anchor=room?ctx.exit:portal?.back;
    if(room&&anchor)doorGoal=triggerPoint(walk,anchor,room.atExit);
    if(portal&&anchor){
     const [x,z]=anchor;doorGoal=triggerPoint(walk,anchor,p=>Math.hypot(p.x-x,p.z-z)<1.4);
     if(doorGoal)doorGoal.radius=1.15;
    }
   }
   target=doorGoal;
  }
  group.visible=false;if(!target)return;
  const p=pos(player.x,floor,player.z);
  if(reached(p,target,walk)){route=[];search=null;origin=null;return;}
  let closest=projection(p,route,walk);
  const drift=(!search&&route.length>1&&(!closest||closest.error>(room?.85:1.75)))||
   (search&&origin&&distance(origin,p)>3.5&&(!closest||closest.error>2));
  const missedTarget=!search&&route.length>1&&distance(p,route.at(-1))<.48&&!reached(route.at(-1),target,walk);
  if(!origin||!goal||distance(goal,target)>(room?.65:1.4)||drift||missedTarget||(!search&&!route.length&&time>=retryAt)){
   goal={...target};origin=p;route=[];closest=null;fine=false;
   search=routeTo(walk,p,goal,!!room);
  }
  if(search){
   const until=performance.now()+2.6;
   do{
    const next=search.next();
    if(next.value){route=next.value;closest=null;}
    if(next.done){
     if(!next.value&&!fine){fine=true;search=findPath(walk,p,goal,!!room,true);}
     else{search=null;if(!next.value){route=[];retryAt=time+2;}}break;
    }
   }while(performance.now()<until);
  }
  closest??=projection(p,route,walk);
  if(!closest||closest.error>(room?1.15:2.3)||route.length<2)return;
  if(!marks.length)prepare();
  for(const m of marks)m.visible=false;
  const density=preferences.guideDensity/100;
  const spacing=(room?.94:1.62)/density;
  const visibleLimit=Math.ceil(10*density);
  let a=closest.q,along=spacing*(reduced?.62:.68+.10*Math.sin(time*3.1)),index=0;
  for(let i=closest.i;i<route.length&&index<visibleLimit;i++){
   const b=route[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
   if(len<.001){a=b;continue;}
   if(!index && i===route.length-1)along=Math.min(along,len);
   while(along<=len&&index<visibleLimit){
    const t=along/len,x=a.x+dx*t,z=a.z+dz*t,y=walk.groundAt(x,z,a.y+(b.y-a.y)*t);
    const m=marks[index];m.visible=true;m.position.set(x,y+.045,z);
    back.set(-dx,a.y-b.y,-dz).normalize();side.set(-dz,0,dx).normalize();up.crossVectors(back,side).normalize();
    m.quaternion.setFromRotationMatrix(matrix.makeBasis(side,up,back));const wave=reduced?.45:Math.pow((1+Math.cos(time*3.8-index*1.05))*.5,3);
    m.scale.setScalar((room?.82:1.48)*(1+.11*wave)*preferences.guideSize/100);
    m.userData.phase.value=((time*.72-index*.16)%1+1)%1*1.7-.35;
    m.material.color.setRGB(1+.42*wave,1+.28*wave,1+.12*wave);
    const pulse=.89+.11*wave;
    m.material.opacity=pulse*(1-.012*index/density)*(1-preferences.guideTransparency/100);index++;along+=spacing;
   }
   along-=len;a=b;
  }
  group.visible=index>0;
 }
 return {update,group};
}
