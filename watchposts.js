import * as T from 'three';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';

export async function finishGateways(scene,city){
 const seams=[[true, 265, -17.45, -14.76], [true, 265, 23.19, 26.22], [true, 534.2, -15.12, -12.76], [true, 534.2, 21.19, 23.88], [false, -127.2, 377.76, 380.46], [false, -127.2, 418.08, 420.44], [false, 135.3, 377.1, 379.79], [false, 135.3, 380.76, 393.78]],batch=new Map(),walls=[];
 function stone(x,y,z,w,h,d,mat){
  const g=new T.BoxGeometry(w,h,d),p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;
  for(let i=0;i<p.count;i++)u.setXY(i,(Math.abs(n.getX(i))>.5?p.getZ(i):p.getX(i))/2.2,(Math.abs(n.getY(i))>.5?p.getZ(i):p.getY(i))/2.2);
  g.translate(x,y,z);if(!batch.has(mat))batch.set(mat,[]);batch.get(mat).push(g);
 }
 for(const [alongX,at,lo,hi] of seams){
  const mid=(lo+hi)/2,len=hi-lo,x=alongX?mid:at,z=alongX?at:mid;
  const block=(t,y,l,h,d,m)=>stone(alongX?t:at,y,alongX?at:t,alongX?l:d,h,alongX?d:l,m);
  block(mid,1.65,len,3.6,1.04,city.M.brick);block(mid,3.48,len+.04,.17,1.18,city.M.stone);
  for(let t=lo+.5;t<hi-.15;t+=1.65)block(t,3.88,.65,.68,.96,city.M.brick);
  walls.push([x,z,alongX?len/2:.52,alongX?.52:len/2]);
 }
 for(const [mat,items] of batch){const mesh=new T.Mesh(mergeGeometries(items),mat);mesh.receiveShadow=mesh.castShadow=true;scene.add(mesh);items.forEach(g=>g.dispose());}
 const previous=city.blocked;
 city.blocked=(x,z,jump)=>walls.some(([a,b,w,d])=>Math.abs(x-a)<w+.16&&Math.abs(z-b)<d+.16)||previous(x,z,jump);
 const gates=city.gateSizes.map(g=>({name:g.name,x:g.x,z:g.z,yaw:g.name==='永定门'||g.name==='神武门'?Math.PI:0,offset:g.depth/2+.85}));
 gates.push({name:'新城门',x:4.1,z:249.5,yaw:Math.PI,offset:2.1},{name:'南郊南门',x:4.1,z:545.5,yaw:Math.PI,offset:2.9},
  {name:'南郊西门',x:-141.6,z:398,yaw:Math.PI/2,offset:3.1},{name:'南郊东门',x:150,z:398,yaw:-Math.PI/2,offset:3.1});
 city.watchPosts=[];
 function pair(g,offset,spread){
  const dx=Math.sin(g.yaw),dz=Math.cos(g.yaw);
  const northGate=g.name==='钟鼓北街';
  const forward=Array.from({length:14},(_,i)=>i);
  const steps=northGate?[0,-1,-2,-3,-4,-5,-6,...forward.slice(1)]:forward;
  const offsets=northGate?[0,.4,-.4,.85,-.8,-1.2,-1.6,-2,1.3,1.75,2.25,2.75]:[0,.4,-.4,.85];
  for(const side of [-1,1]){
   let point;
   for(const step of steps){
    for(const drift of offsets){
     const x=g.x+dx*(offset+step*.40)+dz*side*(spread+drift),z=g.z+dz*(offset+step*.40)-dx*side*(spread+drift);
     if([[0,0],[.22,0],[-.22,0],[0,.22],[0,-.22]].every(([a,b])=>!city.blocked(x+a,z+b)&&Math.abs(city.groundAt(x+a,z+b)-city.groundAt(x,z))<.23)){point={x,z};break;}
    }
    if(point)break;
   }
   if(!point){console.warn(g.name+'当前一侧没有安全的岗哨落点');continue;}
   city.watchPosts.push({...point,yaw:g.yaw,gate:g.name,side});
  }
 }
 for(const g of gates)pair(g,g.offset,g.name==='新城门'?5.1:3.25);
 // This deep gate serves two market streets, one beyond each signed portal.
 pair({name:'新城门南侧',x:4.1,z:276.3,yaw:0},1.7,5.1);
 const camp={name:'会街军营',x:-99,z:213,yaw:Math.PI/2};pair(camp,1.8,3.35);pair(camp,4.65,4.55);
 city.mapGates=gates;
}
