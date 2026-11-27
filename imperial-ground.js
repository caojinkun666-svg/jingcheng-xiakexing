import * as T from 'three';
import {expandPlan} from './imperial-layout.js';

// Called on city-space triangle lists before material batching. Split large road and
// terrain faces where a formerly straight edge now turns toward the enlarged precinct.
export function fitCityGeometry(geometry){
 const pos=geometry.attributes.position;
 geometry.computeBoundingBox();
 const b=geometry.boundingBox;
 if(b.min.z>=30)return geometry;
 if(Math.max(b.max.x-b.min.x,b.max.z-b.min.z)<5){
  for(let i=0;i<pos.count;i++){
   const p=expandPlan(pos.getX(i),pos.getZ(i));pos.setXYZ(i,p.x,pos.getY(i),p.z);
  }
  geometry.boundingBox=null;geometry.boundingSphere=null;return geometry;
 }
 const attrs=Object.entries(geometry.attributes);
 const target=attrs.map(()=>[]),pIndex=attrs.findIndex(([name])=>name==='position');
 function source(i){
  const values=attrs.map(([,a])=>Array.from(a.array.subarray(i*a.itemSize,(i+1)*a.itemSize)));
  return vertex(values);
 }
 function vertex(values){const [x,,z]=values[pIndex];return {values,p:expandPlan(x,z)};}
 function between(a,b){return vertex(a.values.map((v,i)=>v.map((n,j)=>(n+b.values[i][j])*.5)));}
 function error(a,b){
  const v=a.values[pIndex],w=b.values[pIndex],dx=w[0]-v[0],dz=w[2]-v[2];
  if(Math.abs(dx)+Math.abs(dz)<1.5)return 0;
  let worst=0;
  for(const t of [.25,.5,.75]){
   const p=expandPlan(v[0]+dx*t,v[2]+dz*t);
   worst=Math.max(worst,Math.abs(p.x-a.p.x-(b.p.x-a.p.x)*t),Math.abs(p.z-a.p.z-(b.p.z-a.p.z)*t));
  }
  return worst;
 }
 function emit(a,b,c,depth){
  const corners=[a,b,c];
  if(depth<19){
   const errs=[error(a,b),error(b,c),error(c,a)],e=Math.max(...errs);
   if(e>.035){
    const i=errs.indexOf(e),u=corners[i],v=corners[(i+1)%3],w=corners[(i+2)%3],m=between(u,v);
    emit(u,m,w,depth+1);emit(m,v,w,depth+1);return;
   }
  }
  for(const v of corners)for(let k=0;k<attrs.length;k++){
   if(k===pIndex)target[k].push(v.p.x,v.values[k][1],v.p.z);
   else target[k].push(...v.values[k]);
  }
 }
 // Dense imported roofs and facades already contain small triangles.
 if(pos.count>3000){
  for(let i=0;i<pos.count;i++){const p=expandPlan(pos.getX(i),pos.getZ(i));pos.setXYZ(i,p.x,pos.getY(i),p.z);}
  geometry.boundingBox=null;geometry.boundingSphere=null;return geometry;
 }
 for(let i=0;i<pos.count;i+=3)emit(source(i),source(i+1),source(i+2),0);
 for(let k=0;k<attrs.length;k++){
  const [name,a]=attrs[k];geometry.setAttribute(name,new T.BufferAttribute(new a.array.constructor(target[k]),a.itemSize,a.normalized));
 }
 geometry.boundingBox=null;geometry.boundingSphere=null;return geometry;
}
