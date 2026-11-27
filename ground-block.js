import * as T from 'three';
import {expandPlan} from './imperial-layout.js';

// All neighbouring plots sample the same grid, including the bends in the city wall.
function cuts(lo,hi,breaks){
 const values=[lo,hi,...breaks.filter(v=>v>lo&&v<hi)];
 for(let v=Math.ceil(Math.max(lo,-176)/3)*3;v<Math.min(hi,176);v+=3)if(v>lo)values.push(v);
 return [...new Set(values)].sort((a,b)=>a-b);
}
export function groundBlock(x,y,z,width,height,depth){
 const xs=cuts(x-width/2,x+width/2,[-114,-100,-50,-42,0,42,50,100,114]);
 const zs=cuts(z-depth/2,z+depth/2,[-88,-74,-6,2,4,14,19,20,30]);
 const p=[],uv=[],indices=[];
 function grid(cols,rows,point,flip){
  const start=p.length/3;
  for(const row of rows)for(const col of cols){
   const [x,y,z,face]=point(col,row),v=expandPlan(x,z);
   p.push(v.x,y,v.z);
   uv.push((face==='x'?v.z:v.x)/3,(face==='top'?v.z:y)/3);
  }
  for(let j=1;j<rows.length;j++)for(let i=1;i<cols.length;i++){
   const d=start+j*cols.length+i,c=d-1,b=d-cols.length,a=b-1;
   if(flip)indices.push(a,c,b,b,c,d);else indices.push(a,b,c,b,d,c);
  }
 }
 const ys=[y-height/2,y+height/2],last=a=>a[a.length-1];
 grid(xs,zs,(x,z)=>[x,ys[1],z,'top'],true);
 grid(xs,zs,(x,z)=>[x,ys[0],z,'top'],false);
 grid(xs,ys,(x,y)=>[x,y,zs[0],'z'],true);
 grid(xs,ys,(x,y)=>[x,y,last(zs),'z'],false);
 grid(zs,ys,(z,y)=>[xs[0],y,z,'x'],false);
 grid(zs,ys,(z,y)=>[last(xs),y,z,'x'],true);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}