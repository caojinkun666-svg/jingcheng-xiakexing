import * as T from 'three';
import {expandPlan} from './imperial-layout.js';

export const islandCenter=expandPlan(-68,-73), islandRadius=8;
export function onLakeIsland(x,z){
 return (x-islandCenter.x)**2+(z-islandCenter.z)**2<=islandRadius**2;
}

// Build the deck after the city layout transform so width is measured across the bridge.
export function addLakeBridge(scene,M){
 const halfWidth=2.25,samples=[];
 const endPoint=x=>{const p=expandPlan(x,-73);return new T.Vector2(p.x,p.z);};
 const center=new T.Vector2(islandCenter.x,islandCenter.z);
 const points=[-50,-44].map(endPoint);
 const heading=points[0].clone().sub(center).normalize();
 points.unshift(center.clone().addScaledVector(heading,islandRadius-.8));
 const curve=new T.CurvePath();let prev=points[0];
 for(let i=1;i<points.length-1;i++){
  const p=points[i],a=points[i-1],b=points[i+1],cut=Math.min(6,p.distanceTo(a)*.45,p.distanceTo(b)*.70);
  const before=p.clone().lerp(a,cut/p.distanceTo(a)),after=p.clone().lerp(b,cut/p.distanceTo(b));
  curve.add(new T.LineCurve(prev,before));curve.add(new T.QuadraticBezierCurve(before,p,after));prev=after;
 }
 curve.add(new T.LineCurve(prev,points.at(-1)));
 for(let i=0;i<=70;i++)samples.push(curve.getPointAt(i/70));
 const sections=[],span=curve.getLength(),vertices=[],tex=[],index=[];
 const top=t=>.45-.37*T.MathUtils.smoothstep(t,.91,1);
 function quad(a,b,c,d,u,v){
  const offset=vertices.length/3;for(const p of [a,b,c,d])vertices.push(...p);
  tex.push(0,0,u,0,u,v,0,v);index.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
 }
 const left=[],right=[];
 for(let i=0;i<samples.length;i++){
  const t=i/70,p=samples[i],tangent=curve.getTangentAt(t).normalize(),n=new T.Vector2(-tangent.y,tangent.x);
  left.push([p.x+n.x*halfWidth,top(t),p.y+n.y*halfWidth]);right.push([p.x-n.x*halfWidth,top(t),p.y-n.y*halfWidth]);
  if(i)sections.push({a:samples[i-1],b:p});
 }
 const lower=p=>[p[0],-1.52,p[2]];
 for(let i=1;i<samples.length;i++){
  const a=left[i-1],b=right[i-1],c=right[i],d=left[i],l=samples[i].distanceTo(samples[i-1]);
  // Continuous plan-projected paving across sections, with masonry on both banks.
  quad(b,a,d,c,1,1);tex.splice(tex.length-8,8,...[b,a,d,c].flatMap(p=>[p[0]/3,p[2]/3]));
  quad(a,lower(a),lower(d),d,.65,l/3);quad(c,lower(c),lower(b),b,.65,l/3);
  quad(lower(a),lower(b),lower(c),lower(d),1,1);
 }
 for(const i of [0,70]){const a=i?right[i]:left[i],b=i?left[i]:right[i];quad(a,b,lower(b),lower(a),1.5,.65);}
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geom.setAttribute('uv',new T.Float32BufferAttribute(tex,2));geom.setIndex(index);geom.computeVertexNormals();
 const mesh=new T.Mesh(geom,M.stone);mesh.name='湖心石桥';mesh.receiveShadow=true;scene.add(mesh);
 function closest(x,z){
  let best=Infinity,progress=0,beyond=false;
  for(const [i,{a,b}] of sections.entries()){
   const dx=b.x-a.x,dz=b.y-a.y,u=((x-a.x)*dx+(z-a.y)*dz)/(dx*dx+dz*dz),t=T.MathUtils.clamp(u,0,1);
   const d=(x-a.x-t*dx)**2+(z-a.y-t*dz)**2;
   if(d<best){best=d;progress=(i+t)/70;beyond=(i===0&&u<0)||(i===69&&u>1);}
  }
  if(beyond||best>(halfWidth+.09)**2)return null;
  return top(progress);
 }
 const railGeo=new T.BoxGeometry(1,1,1),railMatrices=[];
 function beam(a,b,w,h){const d=b.clone().sub(a),matrix=new T.Matrix4().compose(a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),d.clone().normalize()),new T.Vector3(w,h,d.length()));railMatrices.push(matrix);}
 const insetRadius=islandRadius-.15, joins=[], segments=[];
 function railPoint(t,side){
  const p=curve.getPointAt(t),v=curve.getTangentAt(t);
  return new T.Vector3(p.x-side*v.y*(halfWidth-.11),top(t),p.y+side*v.x*(halfWidth-.11));
 }
 function distanceFromCenter(p){return Math.hypot(p.x-center.x,p.z-center.y);}
 function fence(points,skipEnds=false){
  for(const [i,p] of points.entries()){
   if(!(skipEnds&&(i===0||i===points.length-1))){
    railMatrices.push(new T.Matrix4().makeScale(.19,.96,.19).setPosition(p.x,p.y+.48,p.z));
    railMatrices.push(new T.Matrix4().makeScale(.25,.09,.25).setPosition(p.x,p.y+.97,p.z));
   }
   if(!i)continue;
   const a=points[i-1];
   for(const [y,w,h] of [[.82,.14,.15],[.38,.09,.11]]){
    const rise=new T.Vector3(0,y,0);beam(a.clone().add(rise),p.clone().add(rise),w,h);
   }
   segments.push([a,p]);
  }
 }
 for(const side of [-1,1]){
  let lo=0,hi=1;
  for(let i=0;i<28;i++){
   const mid=(lo+hi)/2;
   if(distanceFromCenter(railPoint(mid,side))<insetRadius)lo=mid;else hi=mid;
  }
  const count=Math.ceil((1-hi)*span/2.1),points=[];
  for(let i=0;i<=count;i++)points.push(railPoint(hi+(1-hi)*i/count,side));
  joins.push(points[0]);fence(points);
 }
 // Use the long arc around the water, leaving the entire deck mouth between the two shared posts.
 const angle=p=>Math.atan2(p.z-center.y,p.x-center.x);
 const start=angle(joins[0]),short=Math.atan2(Math.sin(angle(joins[1])-start),Math.cos(angle(joins[1])-start));
 const sweep=short-Math.sign(short)*2*Math.PI,panels=Math.ceil(Math.abs(sweep)*insetRadius/1.55);
 const ring=[joins[0]];
 for(let i=1;i<panels;i++){
  const a=start+sweep*i/panels;
  ring.push(new T.Vector3(center.x+insetRadius*Math.cos(a),.43,center.y+insetRadius*Math.sin(a)));
 }
 ring.push(joins[1]);fence(ring,true);
 const rails=new T.InstancedMesh(railGeo,M.white,railMatrices.length);
 rails.name='湖心石栏';railMatrices.forEach((m,i)=>rails.setMatrixAt(i,m));
 rails.receiveShadow=rails.castShadow=true;scene.add(rails);
 const bounds=new T.Box2().setFromPoints(samples).expandByScalar(halfWidth+.26);
 bounds.expandByPoint(center.clone().addScalar(islandRadius));bounds.expandByPoint(center.clone().addScalar(-islandRadius));
 return (x,z)=>{
  if(x<bounds.min.x||x>bounds.max.x||z<bounds.min.y||z>bounds.max.y)return null;
  for(const [a,b] of segments){
   const dx=b.x-a.x,dz=b.z-a.z,t=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
   if((x-a.x-t*dx)**2+(z-a.z-t*dz)**2<.21**2)return -1;
  }
  return closest(x,z);
 };
}
