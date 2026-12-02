import * as T from 'three';

// The source city uses one material exclusively for five separate timber barricades.
export function liftStreetFences(model){
 model.updateWorldMatrix(true,true);
 let template=null;
 model.traverse(o=>{
  if(!o.isMesh||!o.material?.name.startsWith('nt_r0427.'))return;
  const g=o.geometry,positions=g.attributes.position,uv=g.attributes.uv,index=g.index,vertices=[],tex=[],p=new T.Vector3();
  for(let i=0;i<(index?.count??positions.count);i+=3){
   const corners=[0,1,2].map(j=>index?index.getX(i+j):i+j);
   p.fromBufferAttribute(positions,corners[0]).applyMatrix4(o.matrixWorld);
   if(Math.abs(p.x+63.245)>3.16||Math.abs(p.z-384.37)>.54)continue;
   for(const j of corners){p.fromBufferAttribute(positions,j).applyMatrix4(o.matrixWorld);vertices.push(p.x+63.245,(p.y+.13)*.66,p.z-384.37);tex.push(uv.getX(j),uv.getY(j));}
  }
  if(vertices.length){
   const mesh=new T.BufferGeometry();mesh.setAttribute('position',new T.Float32BufferAttribute(vertices,3));mesh.setAttribute('uv',new T.Float32BufferAttribute(tex,2));mesh.computeVertexNormals();template={mesh,material:o.material};
  }
  o.visible=false;
 });
 return template;
}
export function fitCampFences(scene,city){
 const template=city.fenceTemplate;if(!template)return;
 const positions=[],geometry=template.mesh;
 for(const [sx,sz] of [[-93,190],[-93,198],[-93,226],[-93,234],[-87,187]]){
  let found=false;
  for(const dz of [0,1,-1,2,-2,3,-3])for(const dx of [0,1,-1,2,-2,3,-3,4]){
   if(found)break;const x=sx+dx,z=sz+dz,h=city.groundAt(x,z);
   if(Math.abs(z-213)<9||positions.some(b=>Math.abs(x-b.x)<2&&Math.abs(z-b.z)<7.0))continue;
   let free=true;
   for(const off of [-.53,0,.53])for(let a=-3.3;a<=3.31;a+=.55)if(city.blocked(x+off,z+a)||Math.abs(city.groundAt(x+off,z+a)-h)>.22){free=false;break;}
   if(free){positions.push({x,z,h});found=true;}
  }
 }
 const batch=new T.InstancedMesh(geometry,template.material,positions.length);batch.name='军营路肩木拒马';batch.castShadow=batch.receiveShadow=true;
 const dummy=new T.Object3D();positions.forEach(({x,z,h},i)=>{dummy.position.set(x,h,z);dummy.rotation.y=Math.PI/2;dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix);});scene.add(batch);
 const previous=city.blocked;city.campFences=positions;
 city.blocked=(x,z,jump=0,...rest)=>previous(x,z,jump,...rest)||(jump<.88&&positions.some(b=>Math.abs(x-b.x)<.49&&Math.abs(z-b.z)<3.14));
}
