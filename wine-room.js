import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {timberDoor} from './estate-room.js?v=59';

const cell=.14, cols=161, rows=265, levels=3, heightCells=52, count=cols*rows;
const exitX=2.94, exitZ=3.99;
function cellAt(x,z){
 const i=Math.round(x/cell)+80,j=Math.round(z/cell)+7;
 return i>=0&&i<cols&&j>=0&&j<rows?j*cols+i:-1;
}

async function loadDiningRoom(world,wood,currentFloor){
 const [asset,response,seatData]=await Promise.all([
  new GLTFLoader().loadAsync('assets/wine-interior74.glb'),
  fetch('assets/wine-interior73.bin'),fetch('assets/wine-seats73.json')
 ]);
 if(!response.ok||!seatData.ok)throw Error('酒楼室内数据载入失败');
 const buffer=await response.arrayBuffer(),stride=count*levels;
 if(buffer.byteLength!==stride*3+Math.ceil(count*heightCells/8))throw Error('酒楼楼层数据不完整');
 const floors=new Int16Array(buffer,0,stride),clearance=new Uint8Array(buffer,stride*2,stride);
 const shell=new Uint8Array(buffer,stride*3);
 const scene=new T.Scene();scene.name='酒楼内堂';
 scene.background=new T.Color(0x44392e);scene.environment=world.environment;scene.environmentIntensity=.29;
 asset.scene.traverse(o=>{if(o.isMesh&&o.material.map)o.material.map.anisotropy=4;});
 scene.add(asset.scene,new T.HemisphereLight(0xffe8cc,0xb6a497,1.85));
 const windowLight=new T.DirectionalLight(0xffebd3,1.45);windowLight.position.set(-8,12,6);scene.add(windowLight);
 for(const [x,y,z] of [[0,4.9,14],[-4,3,20],[4,3,8],[1,4.8,26]]){
  const light=new T.PointLight(0xffd4a3,25,12);light.position.set(x,y,z);scene.add(light);
 }
 const door=timberDoor(wood);door.position.set(exitX,.08,exitZ);scene.add(door);
 function surface(x,z,from=currentFloor()){
  const i=cellAt(x,z);if(i<0)return -1;
  let nearest=-1,difference=Infinity;
  for(let l=0;l<levels;l++){
   const k=l*count+i,h=floors[k];
   if(h===-32768)continue;
   const delta=Math.abs(h/100-from);if(delta<difference){difference=delta;nearest=k;}
  }
  return nearest;
 }
 function groundAt(x,z,from){const k=surface(x,z,from);return k<0?0:floors[k]/100;}
 function blocked(x,z,jump=0,from=currentFloor()){
  const k=surface(x,z,from);return k<0||jump>clearance[k]/100||(Math.abs(x-exitX)<1.06&&z<exitZ+.20);
 }
 function safeCamera(from,to){
  const n=Math.ceil(from.distanceTo(to)/.07),p=new T.Vector3();
  for(let j=1;j<=n;j++){
   p.lerpVectors(from,to,j/n);const i=cellAt(p.x,p.z),k=Math.round(p.y/cell),b=k*count+i;
   if(i<0||k<0||k>=heightCells||(shell[b>>3]&(1<<(b&7))))return p.lerpVectors(from,to,(j-1)/n);
  }
  return to;
 }
 return {scene,seats:await seatData.json(),groundAt,blocked,safeCamera,
  canStep:(x,z,nx,nz,h)=>{const k=surface(nx,nz,h);return k>=0&&Math.abs(floors[k]/100-h)<=.315;},
  headroom:(x,z)=>{const k=surface(x,z);return k<0?0:clearance[k]/100;},
  atExit:p=>p.y<.65&&Math.abs(p.x-exitX)<.87&&p.z<exitZ+.65};
}

export function winePortal(city,world,currentFloor){
 const inn=city.venues.find(v=>v.name==='酒楼');
 const x=inn.x,z=inn.z+6.84;
 let loaded;
 return {name:'酒楼内堂',district:'南城市井',mapBase:'wine',arrival:[exitX,5.60],yaw:Math.PI,
  returnYaw:Math.PI,back:[x,z+2.5],description:'穿过一层堂厅，可沿中间的木梯登上两侧回廊。原路走近木门即可回到酒楼门前。',
  near:p=>Math.abs(p.x-x)<1.03&&p.z>z-.08&&p.z<z+1.08&&Math.abs(p.y-city.groundAt(p.x,p.z))<.55,
  load:()=>loaded??=(loadDiningRoom(world,city.M.wood,currentFloor).catch(e=>{loaded=null;throw e;}))};
}
