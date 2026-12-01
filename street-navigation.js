import {grid} from './street-grid.js?v=155';
const {cols,rows,step,x0,z0}=grid, cells=new Uint8Array(cols*rows);
const encoded=atob(grid.data);
for(let at=0,i=0;i<encoded.length;i+=2){
 const end=at+encoded.charCodeAt(i);cells.fill(encoded.charCodeAt(i+1),at,end);at=end;
}
const point=i=>({x:x0+i%cols*step,z:z0+Math.floor(i/cols)*step});
export function walkSegment(walk,a,x,z){
 const dx=x-a.x,dz=z-a.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.14));
 let px=a.x,pz=a.z,y=a.y;
 function advance(nx,nz){
  if(walk.blocked(nx,nz,0,y)||walk.canStep?.(px,pz,nx,nz,y)===false)return false;
  const next=walk.groundAt(nx,nz,y);if(!Number.isFinite(next)||Math.abs(next-y)>.45)return false;
  px=nx;pz=nz;y=next;return true;
 }
 for(let i=1;i<=n;i++){
  const nx=a.x+dx*i/n,nz=a.z+dz*i/n;
  if((dx&&!advance(nx,pz))||(dz&&!advance(px,nz)))return null;
 }
 return {x,z,y};
}
function nearby(x,z,radius,outdoors){
 const found=[],col=Math.round((x-x0)/step),row=Math.round((z-z0)/step),r=Math.ceil(radius/step);
 for(let b=Math.max(0,row-r);b<=Math.min(rows-1,row+r);b++)for(let a=Math.max(0,col-r);a<=Math.min(cols-1,col+r);a++){
  const i=b*cols+a;if(!(cells[i]&(outdoors?16:15)))continue;
  const p=point(i),d=Math.hypot(p.x-x,p.z-z);if(d<=radius)found.push({i,...p,d});
 }
 return found.sort((a,b)=>a.d-b.d);
}
export function outdoorLanding(city,x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z))return null;
 const clear=(a,b)=>[[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]].every(([dx,dz])=>!city.blocked(a+dx,b+dz)&&!city.weather?.covered(a+dx,b+dz));
 for(const n of nearby(x,z,38,true)){
  if(!clear(n.x,n.z))continue;
  const y=city.groundAt(n.x,n.z);
  if(n.d<=3&&clear(x,z)&&walkSegment(city,{...n,y},x,z))return {x,z,adjusted:false};
  return {x:n.x,z:n.z,adjusted:true};
 }
 return null;
}
// Join both ends to the component reachable from the south gate, then follow its tested street edges.
export function* streetRoute(walk,start,goal){
 const joined=(p)=>nearby(p.x,p.z,5,false).find(n=>{
  n.y=walk.groundAt(n.x,n.z,p.y);
  const result=walkSegment(walk,n,p.x,p.z);
  return result&&Math.abs(result.y-p.y)<.6;
 });
 const a=joined(start),b=joined(goal);if(!a||!b)return null;
 const parent=new Int32Array(cells.length);parent.fill(-1);
 const queue=new Int32Array(cells.length);queue[0]=a.i;parent[a.i]=a.i;
 let count=1;
 for(let q=0;q<count&&parent[b.i]===-1;q++){
  if(q%512===511)yield null;
  const i=queue[q],bits=cells[i];
  for(const [bit,delta] of [[1,1],[2,-1],[4,cols],[8,-cols]]){
   const j=i+delta;if(!(bits&bit)||parent[j]!==-1)continue;
   parent[j]=i;queue[count++]=j;
  }
 }
 if(parent[b.i]===-1)return null;
 const reversed=[];for(let i=b.i;;i=parent[i]){reversed.push(point(i));if(i===a.i)break;}
 const nodes=[start,...reversed.reverse(),goal],path=[start];
 for(let i=0;i<nodes.length-1;){
  const from=path.at(-1);let j=Math.min(nodes.length-1,i+8),to;
  for(;j>i;j--){to=walkSegment(walk,from,nodes[j].x,nodes[j].z);if(to)break;}
  if(!to)return null;
  if(Math.hypot(to.x-from.x,to.z-from.z)>.001)path.push(to);i=j;yield null;
 }
 return path;
}
