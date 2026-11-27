import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';

export function timberDoor(wood){
 const frame=new T.Group();
 const panel=wood.clone();panel.color.multiplyScalar(.70);
 const bronze=new T.MeshStandardMaterial({color:0x9b7644,metalness:.55,roughness:.54});
 function block(x,y,z,w,h,d,mat){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
  mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;frame.add(mesh);
 }
 for(const side of [-1,1]){
  const x=side*.486;
  block(x,1.14,.02,.956,2.28,.086,panel);
  for(const offset of [-.409,.409])block(x+offset,1.14,.088,.075,2.24,.085,wood);
  for(const y of [.16,1.04,1.98,2.19])block(x,y,.092,.83,.087,.08,wood);
  for(const offset of [-.22,0,.22])block(x+offset,1.51,.084,.034,.87,.048,wood);
  for(const y of [1.36,1.67])block(x,y,.087,.75,.034,.05,wood);
  block(side*.13,1.09,.143,.11,.19,.032,bronze);
  const pull=new T.Mesh(new T.TorusGeometry(.072,.012,9,24),bronze);
  pull.position.set(side*.13,1.05,.184);frame.add(pull);
  block(side*1.045,1.18,0,.14,2.36,.24,wood);
 }
 block(0,2.36,0,2.31,.16,.27,wood);
 return frame;
}
let roomTemplate;
export function estatePortal(city,world,entrance=null){
 const venue=city.venues.find(v=>v.name==='宅院');
 // Central bay of the north hall measured against the two front posts of the estate.
 const x=venue.x-.28,z=venue.z-17.62,door=timberDoor(city.M.wood);
 if(!entrance){door.scale.setScalar(1.19);door.position.set(x,3.04,z+.055);door.name='宅院正房门';world.add(door);}
 let resource;
 async function grid(url){
  const r=await fetch(url);if(!r.ok)throw Error('宅院碰撞数据载入失败');return r.arrayBuffer();
 }
 async function load(){
  const [source,walk,shell]=await (roomTemplate??=Promise.all([new GLTFLoader().loadAsync('assets/estate-room59.glb'),
   grid('assets/estate-room-floor59.bin'),grid('assets/estate-room-surfaces59.bin')]).catch(e=>{roomTemplate=null;throw e;}));
  const model={scene:source.scene.clone(true)};
  const floors=new Int16Array(walk),surfaces=new Uint8Array(shell);
  if(floors.length!==81*251||surfaces.length!==Math.ceil(65*201*41/8))throw Error('宅院碰撞数据尺寸异常');
  const scene=new T.Scene();scene.name=entrance?.name??'宅院内厅';scene.background=new T.Color(0x29231c);
  scene.environment=world.environment;scene.environmentIntensity=.26;
  model.scene.traverse(o=>{if(o.isMesh){o.receiveShadow=true;if(o.material.map)o.material.map.anisotropy=4;}});
  scene.add(model.scene,new T.HemisphereLight(0xffecce,0xc0a187,1.18));
  for(const z of [-8,-4,0,4,8]){
   const lamp=new T.PointLight(0xffdeb2,25,7,2);lamp.position.set(.35,2.73,z);scene.add(lamp);
  }
  const exit=timberDoor(city.M.wood);exit.rotation.y=Math.PI/2;exit.position.set(-2.88,0,4);exit.name='返回宅院的木门';scene.add(exit);
  function height(x,z){
   const c=Math.round(x/.08)+40,r=Math.round(z/.08)+125;
   return c>=0&&c<81&&r>=0&&r<251?floors[r*81+c]/100:-327.68;
  }
  function blocked(x,z){
   if(x< -2.58&&Math.abs(z-4)<1.17)return true;
   return [[0,0],[.13,0],[-.13,0],[0,.13],[0,-.13]].some(([a,b])=>height(x+a,z+b)<-1);
  }
  function solid(x,y,z){
   const c=Math.round(x*10)+32,r=Math.round(z*10)+100,k=Math.round(y*10);
   if(c<0||c>64||r<0||r>200||k<0||k>40)return true;
   if(x< -2.59&&Math.abs(z-4)<1.18&&y<2.5)return true;
   const index=(k*201+r)*65+c;return Boolean(surfaces[index>>3]&(1<<(index&7)));
  }
  function safeCamera(from,to){
   const count=Math.max(1,Math.ceil(from.distanceTo(to)/.065)),p=from.clone(),last=p.clone();
   for(let i=1;i<=count;i++){p.lerpVectors(from,to,i/count);if(solid(p.x,p.y,p.z))break;last.copy(p);}
   return last;
  }
  function headroom(x,z){
   const base=height(x,z)+1.82;
   for(let rise=0;rise<=1.35;rise+=.06)if(solid(x,base+rise,z))return Math.max(0,rise-.06);
   return 1.35;
  }
  return {scene,groundAt:height,blocked,canStep:(x,z,nx,nz,h)=>Math.abs(height(nx,nz)-h)<.31,
   safeCamera,headroom,atExit:p=>p.x< -2.16&&Math.abs(p.z-4)<.85};
 }
 return {name:'宅院内厅',district:'宅院',arrival:[-1.25,4.4],yaw:.14,back:[x,z+4.3],
  description:'沿花窗与隔扇可游览各间，走近来时的双扇木门可返回院中。',
  near:p=>Math.abs(p.x-x)<1.1 && p.z>=z-.02 && p.z<z+1.55 && Math.abs(p.y-city.groundAt(p.x,p.z))<.65,
  ...(entrance?{...entrance,mapBase:"estate"}:{}),
  load:()=>resource??=(load().catch(e=>{resource=null;throw e;}))};
}
