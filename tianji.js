import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {timberDoor} from './estate-room.js?v=59';

const columns=147,rows=123,cell=.14,count=columns*rows;
async function fetchAsset(path){
 const response=await fetch('assets/'+path);
 if(!response.ok)throw Error('天机阁资源载入失败 '+path);
 return response;
}
async function loadHall(world,wood){
 const [model,nav]=await Promise.all([
  fetchAsset('tianji74.glb.gz').then(async response=>{
   const bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   return new GLTFLoader().parseAsync(bytes,'');
  }),
  fetchAsset('tianji71.bin').then(r=>r.arrayBuffer())
 ]);
 if(nav.byteLength!==count*3+Math.ceil(count*81/8))throw Error('天机阁通行数据尺寸错误');
 const floors=new Int16Array(nav,0,count),clear=new Uint8Array(nav,2*count,count),shell=new Uint8Array(nav,3*count);
 const scene=new T.Scene();scene.name='天机阁';scene.background=new T.Color(0x46382d);
 scene.environment=world.environment;scene.environmentIntensity=.34;scene.add(model.scene);
 model.scene.traverse(o=>{if(o.isMesh&&o.material.map)o.material.map.anisotropy=4;});
 scene.add(new T.HemisphereLight(0xfff1d7,0xa99380,1.38));
 const sun=new T.DirectionalLight(0xffe9c7,1.10);sun.position.set(-5,9,6);scene.add(sun);
 for(const [x,z] of [[-4,1.9],[4,1.9],[0,-3.8]]){const lamp=new T.PointLight(0xffddb1,20,10);lamp.position.set(x,3.1,z);scene.add(lamp);}
 const door=timberDoor(wood);door.rotation.y=Math.PI;door.position.set(0,0,5.04);scene.add(door);
 function index(x,z){const c=Math.round(x/cell)+73,r=Math.round(z/cell)+61;return c>=0&&c<columns&&r>=0&&r<rows?r*columns+c:-1;}
 function groundAt(x,z){return (floors[index(x,z)]??-32768)/100;}
 function headroom(x,z){return (clear[index(x,z)]??0)/100;}
 function blocked(x,z,jump=0){return groundAt(x,z)<-300||jump>headroom(x,z)||(Math.abs(x)<1.15&&Math.abs(z-5.04)<.22);}
 function solid(p){const i=index(p.x,p.z),k=Math.round(p.y/cell);if(i<0||k<0||k>=81)return true;
  if(Math.abs(p.x)<1.15&&Math.abs(p.z-5.04)<.18&&p.y<2.42)return true;
  const bit=k*count+i;return !!(shell[bit>>3]&(1<<(bit&7)));}
 return {scene,seats:[],groundAt,blocked,headroom,canStep:(x,z,nx,nz,h)=>Math.abs(groundAt(nx,nz)-h)<=.32,
  safeCamera:(from,to)=>{const sample=from.clone(),n=Math.max(1,Math.ceil(from.distanceTo(to)/.065));for(let j=1;j<=n;j++){
   sample.lerpVectors(from,to,j/n);if(solid(sample))return sample.lerpVectors(from,to,Math.max(0,j-2)/n);}return to;},
  atExit:p=>Math.abs(p.x)<.85&&p.z>4.51&&p.z<4.99};
}
export function towerDoors(city,world){
 let hall;
 // Both faces are reachable by different staircases. Return to the one used.
 return [-1,1].flatMap(side=>[false,true].map(north=>{
  const x=side*67.27;
  return {
   name:'天机阁',district:'含元殿',arrival:[0,3.52],yaw:0,back:[north?x:side*68,north?-68.45:-62.78],returnYaw:north?0:Math.PI,
   description:'沿梁下格栅步入阁内，走回来时的木门可返回翼楼。',
   near:p=>Math.abs(p.x-x)<1.19&&Math.abs(p.y-22.1)<.68&&
    (north?p.z> -67.05&&p.z< -65.91:p.z< -64.45&&p.z> -65.64),
   load:()=>hall??=(loadHall(world,city.M.wood).catch(error=>{hall=null;throw error;}))
  };
 }));
}
