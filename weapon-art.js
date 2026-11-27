import * as T from 'three';

const metal=(color,roughness=.37,metalness=.48)=>new T.MeshStandardMaterial({color,roughness,metalness});
const steel=metal(0xc3e0e2,.23),edge=metal(0xf0f4e9,.2),bronze=metal(0xc29855),jade=metal(0x1d625d,.72,.1),wood=metal(0x61372b,.58,.12),silk=metal(0x9d2733,.8,.03);
const v=(x,y,z)=>new T.Vector3(x,y,z);
function fitting(group,y0,y1,r0,r1,mat){
 const m=new T.Mesh(new T.CylinderGeometry(r1,r0,y1-y0,14),mat);
 m.position.y=(y1+y0)/2;group.add(m);return m;
}
// Four bevel facets per cross-section form a closed blade with a visible central ridge.
function blade(group,sections){
 const pos=[],index=[],geometry=new T.BufferGeometry();
 for(const [y,left,right,depth] of sections){
  const mid=(left+right)*.5;
  pos.push(left,y,0,mid,y,depth,right,y,0,mid,y,-depth);
 }
 for(let i=1;i<sections.length;i++)for(let k=0;k<4;k++){
  const a=4*(i-1)+k,b=4*(i-1)+(k+1)%4;
  geometry.addGroup(index.length,6,(k===0||k===3)?1:0);index.push(a,b,a+4,b,b+4,a+4);
 }
 const end=4*(sections.length-1);
 index.push(0,2,1,0,3,2,end,end+1,end+2,end,end+2,end+3);
 geometry.addGroup(index.length-12,12,0);
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setIndex(index);
 const faceted=geometry.toNonIndexed();faceted.computeVertexNormals();geometry.dispose();
 group.add(new T.Mesh(faceted,[steel,edge]));
}
export function makeWeapon(id){
 const group=new T.Group();group.name=id==='jian'?'照水 · 长剑':'朱缨 · 长枪';
 const cords=new T.Group();group.add(cords);
 if(id==='jian'){
  fitting(group,-.15,.12,.022,.027,jade);
  for(let i=0;i<10;i++)fitting(group,-.142+i*.025,-.138+i*.025,.025,.025,jade);
  fitting(group,-.17,-.14,.030,.025,bronze);
  const ring=new T.Mesh(new T.TorusGeometry(.026,.007,8,24),bronze);ring.position.y=-.19;group.add(ring);
  const guard=new T.Shape();
  guard.moveTo(-.106,.105);guard.bezierCurveTo(-.13,.16,-.091,.173,-.067,.154);
  guard.quadraticCurveTo(0,.19,.067,.154);guard.bezierCurveTo(.091,.173,.13,.16,.106,.105);
  guard.quadraticCurveTo(.092,.082,.059,.115);guard.quadraticCurveTo(0,.083,-.059,.115);
  guard.quadraticCurveTo(-.092,.082,-.106,.105);
  const mount=new T.Mesh(new T.ExtrudeGeometry(guard,{depth:.025,bevelThickness:.004,bevelSize:.004,bevelSegments:2,steps:1}),bronze);
  mount.position.z=-.0125;group.add(mount);
  const gem=new T.Mesh(new T.SphereGeometry(.025,16,10),metal(0xa3c6b2,.23,.18));
  gem.position.y=.133;gem.scale.set(1,1,.82);group.add(gem);
  blade(group,[[.151,-.033,.033,.010],[.25,-.032,.032,.012],[.71,-.024,.024,.009],[.97,-.017,.017,.006],[1.07,-.0005,.0005,.0004]]);
  cords.position.set(0,-.215,0);
 }else{
  fitting(group,-.74,1.15,.019,.016,wood);
  fitting(group,-.77,-.69,.024,.020,bronze);
  fitting(group,1.12,1.27,.029,.023,bronze);
  fitting(group,1.14,1.17,.035,.034,silk);
  blade(group,[[1.25,-.019,.019,.009],[1.31,-.049,.049,.013],[1.40,-.038,.038,.012],[1.57,-.0007,.0007,.0004]]);
  cords.position.y=1.15;
 }
 const strands=id==='jian'?8:16,material=id==='jian'?jade:silk;
 for(let i=0;i<strands;i++){
  const a=2*Math.PI*i/strands,x=Math.cos(a),z=Math.sin(a);
  const curve=new T.CatmullRomCurve3([v(.009*x,0,.009*z),v(.033*x,-.055,.028*z),v(.036*x,-.12,.025*z),v(.057*x+.018,-.18-(i%3)*.025,.04*z)]);
  cords.add(new T.Mesh(new T.TubeGeometry(curve,7,id==='jian'?.0035:.0038,5,false),material));
 }
 group.traverse(o=>{if(o.isMesh)o.castShadow=true;});
 const contactShape=id==='jian'?[
  {from:-.19,to:.10,radius:.026}, {from:.13,to:.13,side:.103,radius:.025},
  {from:.15,to:1.07,radius:.027}
 ]:[
  {from:-.77,to:1.25,radius:.021}, {from:1.25,to:1.57,radius:.041}
 ];
 return {group,cords,contactShape,tip:id==='jian'?v(0,1.07,0):v(0,1.57,0),heel:id==='jian'?v(0,.19,0):v(0,1.25,0)};
}

export function makeTrail(){
 const limit=16,geometry=new T.BufferGeometry(),pos=new Float32Array(limit*6),alpha=new Float32Array(limit*2),indices=[],edgeCoord=new Float32Array(limit*2);
 for(let i=0;i<limit-1;i++){const n=i*2;indices.push(n,n+1,n+2,n+1,n+3,n+2);}
 for(let i=0;i<limit;i++)edgeCoord[2*i+1]=1;
 geometry.setAttribute('rim',new T.Float32BufferAttribute(edgeCoord,1));geometry.setIndex(indices);geometry.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));geometry.setAttribute('fade',new T.BufferAttribute(alpha,1).setUsage(T.DynamicDrawUsage));
 const material=new T.ShaderMaterial({side:T.DoubleSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending,uniforms:{tint:{value:new T.Color()},silver:{value:0}},
  vertexShader:'attribute float fade;attribute float rim;varying float opacity;varying float across;void main(){across=rim;opacity=fade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 tint;uniform float silver;varying float opacity;varying float across;void main(){float band=.35*sin(across*3.14159)+.65*exp(-abs(across-.89)*16.);float rim=exp(-abs(across-.94)*30.)+.47*exp(-abs(across-.70)*40.);vec3 color=mix(tint,vec3(1.),silver*min(1.,rim));gl_FragColor=vec4(color,opacity*mix(band,.18*sin(across*3.14159)+rim,silver));\n#include <colorspace_fragment>\n}'});
 const mesh=new T.Mesh(geometry,material);mesh.name='兵器余光';mesh.frustumCulled=false;mesh.visible=false;const samples=[];
 function clear(){samples.length=0;mesh.visible=false;}
 function update(scene,id,dt,active,tip,heel,right){
  for(const s of samples)s.age+=dt;
  const silver=id==='sword-normal';
  const lifetime=silver?.18:id==='sword-form'?.19:id==='combo'?.20:.15;
  while(samples.length&&samples[0].age>lifetime)samples.shift();
  if(active){
   if(mesh.parent!==scene){clear();scene.add(mesh);}
   const inner=heel.clone();if(id==='spear')inner.copy(tip).addScaledVector(right,.058);
   if(id==='combo')inner.copy(heel).lerp(tip,.15).addScaledVector(right,.065);
   samples.push({tip:tip.clone(),inner,age:0});if(samples.length>limit)samples.shift();
  }
  mesh.visible=samples.length>=2;if(!mesh.visible)return;
  material.uniforms.silver.value=silver?1:0;
  material.uniforms.tint.value.setHex(silver?0xb4e7fa:id==='sword-form'?0xa4ecea:id==='combo'?0xffcf85:id==='jian'?0x8ae9e1:0xff9b66);
  samples.forEach((s,i)=>{s.inner.toArray(pos,i*6);s.tip.toArray(pos,i*6+3);const a=Math.max(0,1-s.age/lifetime);alpha[i*2]=a*(silver?.14:id==='sword-form'?.17:id==='combo'?.24:.07);alpha[i*2+1]=a*(silver?1:id==='sword-form'?.9:id==='combo'?.96:.72);});
  geometry.attributes.position.needsUpdate=geometry.attributes.fade.needsUpdate=true;geometry.setDrawRange(0,(samples.length-1)*6);
 }
 return {clear,update};
}
