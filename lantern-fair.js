import * as T from 'three';
import {loadLandmark} from './landmark-detail.js?v=95';
import {furnishFestival,hangFestivalLights,addTowerBacking} from './festival-furnishings.js?v=96';
import {GLTFLoader} from './vendor/GLTFLoader.js';

// The drawing is in metres here, after the old city's 1.3 plan transform.
export async function placeLanternFair(scene, city) {
 const site=city.venues.find(v=>v.name==='灯会');
 const origin={x:site.x,z:site.z+3.9};
 const loader=new GLTFLoader();
 const [gallery,street,trim,silk,footprint,anchors]=await Promise.all([
  loader.loadAsync('assets/lantern-fair88.glb'),
  loadLandmark('assets/festival-street96.glb'),
  loadLandmark('assets/festival-trim96.glb'),
  new T.TextureLoader().loadAsync('assets/plum-silk75.webp'),
  fetch('assets/festival-street96.mask').then(r=>{
   if(!r.ok)throw new Error('灯会街区碰撞数据载入失败');
   return r.arrayBuffer();
  }).then(b=>new Uint8Array(b)),
  fetch('assets/festival-lamps96.bin').then(r=>{
   if(!r.ok)throw new Error('灯会灯位载入失败');
   return r.arrayBuffer();
  }).then(b=>new Int16Array(b))
 ]);
 const source=gallery.scene;
 const fair=new T.Group();fair.name='灯会 · 花灯长廊';fair.position.set(origin.x,0,origin.z);scene.add(fair);
 street.scene.name='灯会 · 沿街建筑群';
 street.scene.position.y=0;
 street.scene.add(trim.scene);
 fair.add(street.scene);
 silk.colorSpace=T.SRGBColorSpace;
 const windowLights=[],redShades=[];
 const blocks=[],lit=[],wood=city.M.wood.clone();
 wood.color.setHex(0x945748);wood.roughness=.82;
 const stone=city.M.stone.clone();stone.color.setHex(0x9e9a88);
 const bronze=new T.MeshStandardMaterial({color:0x897049,roughness:.58,metalness:.33});
 const cord=new T.MeshStandardMaterial({color:0x6e5740,roughness:1});
 const blockGeometry=new T.BoxGeometry(1,1,1),round=new T.CylinderGeometry(1,1,1,12);
 const at=(x,z)=>city.groundAt(origin.x+x,origin.z+z);
 const fixed=[];
 function hardware(geo,mat,x,y,z,w,h,d){
  fixed.push({geo,mat,matrix:new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion(),new T.Vector3(w,h,d))});
 }
 const spanXs=Array.from({length:9},(_,i)=>(i-4)*3);
 const roof=Math.max(...spanXs.map(x=>at(x,0)))+5.24;

 for(const x of [-12,-6,0,6,12]){
  for(const z of [-2.85,2.85]){
   const base=at(x,z),height=roof-base;
   hardware(round,wood,x,base+height/2-.025,z,.105,height+.05,.105);
   hardware(blockGeometry,stone,x,base+.07,z,.33,.17,.33);
   hardware(blockGeometry,stone,x,base+.175,z,.285,.07,.285);
   hardware(round,bronze,x,base+.23,z,.123,.05,.123);
   hardware(blockGeometry,wood,x,roof-.105,z,.38,.13,.25);
   blocks.push([x,z,.16,.16]);
  }
 }
 for(const z of [-2.85,2.85])hardware(blockGeometry,wood,0,roof,z,24.32,.16,.15);
 for(const x of spanXs)hardware(blockGeometry,wood,x,roof,0,.10,.10,5.82);
 const rows=[-2,-1.20,-.4,.4,1.20,2];
 // Glow centres are sampled from the exported shade geometry, in local centimetres.
 // Only widely spaced, lower lamps borrow a light from the shared night-market pool.
 const lamps=[],spill=[];
 function placeGlow(x,y,z,power,color){
  const p=new T.Vector3(origin.x+x,y,origin.z+z);
  if(power&&spill.some(q=>(q.x-p.x)**2+(q.z-p.z)**2<16))power=0;
  if(power)spill.push(p);
  lamps.push({p,power,color});
 }
 for(const x of spanXs)for(const [k,z] of rows.entries()){
  placeGlow(x,roof-.86-.07*(k%2),z,k===2?42:0,0xffbf80);
 }
 for(let i=0;i<anchors.length;i+=4){
  const y=anchors[i+1]/100,amber=anchors[i+3]===1;
  placeGlow(anchors[i]/100,y,anchors[i+2]/100,y<5?(amber?28:16):0,amber?0xffc58c:0xffa374);
 }
 city.festivalLights=lamps;
 hangFestivalLights({xs:spanXs,zs:rows,roof,fair,silk,bronze,cord,hardware,cylinder:round,lit});
 furnishFestival({city,origin,hardware,box:blockGeometry,wood,blocks});
 const displayXs=[-9,-3,3,9],displayZ=-1.98;
 // The cases rest on their original legs. Only their narrow footprint blocks passage.
 for(const x of displayXs)blocks.push([x+.115,displayZ-.25,1.94,.72]);
 source.updateMatrixWorld(true);
 source.traverse(o=>{
  if(!o.isMesh)return;
  const hanging=o.name.startsWith('lanterns__');
  // Display cases retain their source meshes. The suspended lamps are built above.
  if(hanging)return;
  const mat=o.material;mat.metalness=Math.min(mat.metalness,.36);
  if(mat.map)mat.map.anisotropy=4;
  if(mat.transparent&&mat.opacity>=.99){mat.transparent=false;mat.alphaTest=.32;mat.depthWrite=true;}
  if(/^(Emissive1|lantern)/.test(mat.name)){
   mat.emissive.setHex(0xffcba3);mat.emissiveMap=mat.map;mat.emissiveIntensity=.06;lit.push(mat);
  }
  const xs=displayXs;
  const batch=new T.InstancedMesh(o.geometry,mat,xs.length);batch.castShadow=true;batch.receiveShadow=true;
  xs.forEach((x,i)=>batch.setMatrixAt(i,new T.Matrix4().makeTranslation(x,at(x,displayZ)-.015,displayZ).multiply(o.matrixWorld)));
  fair.add(batch);
 });
 for(const geo of [blockGeometry,round])for(const mat of [wood,bronze,cord,stone]){
  const items=fixed.filter(e=>e.geo===geo&&e.mat===mat);if(!items.length)continue;
  const batch=new T.InstancedMesh(geo,mat,items.length);items.forEach((e,i)=>batch.setMatrixAt(i,e.matrix));
  batch.castShadow=batch.receiveShadow=true;fair.add(batch);
 }
 // The footprint is clipped to body height during export, leaving eaves and lamps overhead.
 function streetWall(dx,dz){
  const col=Math.round((dx+50)/.15), row=Math.round((dz+45)/.15);
  if(col<0||col>=660||row<0||row>=460)return false;
  const i=row*660+col;
  return Boolean(footprint[i>>3]&(1<<(i&7)));
 }
 const tower=addTowerBacking(fair,wood);
 const previous=city.blocked;
 city.blocked=(x,z,...args)=>previous(x,z,...args)||(Math.abs(x-origin.x-tower.x)<tower.halfX&&Math.abs(z-origin.z-tower.z)<tower.halfZ)||streetWall(x-origin.x,z-origin.z)||(Math.abs(x-origin.x)<34&&Math.abs(z-origin.z)<10&&blocks.some(([bx,bz,rx,rz])=>Math.abs(x-origin.x-bx)<rx+.16&&Math.abs(z-origin.z-bz)<rz+.16));
 site.entry.set(origin.x-12.9,at(-12.9,0),origin.z);
 site.yaw=-Math.PI/2;
 street.scene.traverse(o=>{
  if(!o.isMesh)return;
  o.receiveShadow=true;
  const mat=o.material;
  if(mat.map)mat.map.anisotropy=4;
  if(mat.name==='_Color_C03_1'){
   mat.emissive.setHex(0xff5930);mat.emissiveIntensity=.012;redShades.push(mat);
  }
  if(mat.name==='fair_window'){
   mat.emissive.setHex(0xffba78);mat.emissiveMap=mat.map;mat.emissiveIntensity=0;
   windowLights.push(mat);
  }
  if(/^(?:Emissive|lantern)/i.test(mat.name)){
   mat.emissive.setHex(0xffcba3);mat.emissiveMap=mat.map;lit.push(mat);
  }
 });
 city.updateFestival=night=>{
  for(const m of lit)m.emissiveIntensity=.06+1.72*night;
  for(const m of redShades)m.emissiveIntensity=.012+.84*night;
  for(const m of windowLights)m.emissiveIntensity=.48*night;
 };
}



