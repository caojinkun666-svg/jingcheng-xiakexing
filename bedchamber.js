import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {timberDoor} from './estate-room.js?v=59';

const columns=137,rows=161,cell=.14,count=columns*rows;
let template;
async function readRoom(){
 const [model,response]=await Promise.all([new GLTFLoader().loadAsync('assets/bedchamber70.glb'),fetch('assets/bedchamber70.bin')]);
 if(!response.ok)throw Error('寝宫通行数据未载入');
 const data=await response.arrayBuffer();
 if(data.byteLength!==count*3+Math.ceil(count*81/8))throw Error('寝宫通行数据不完整');
 model.scene.traverse(o=>{if(o.isMesh&&o.material.map)o.material.map.anisotropy=4;});
 return {model:model.scene,floor:new Int16Array(data,0,count),clear:new Uint8Array(data,count*2,count),shell:new Uint8Array(data,count*3)};
}
function makeRoom(data,world,wood,name){
 const scene=new T.Scene();scene.name=name;
 scene.add(data.model.clone(true));scene.background=new T.Color(0x382b24);
 scene.environment=world.environment;scene.environmentIntensity=.36;
 scene.add(new T.HemisphereLight(0xffecd2,0xb3a296,1.48));
 const sun=new T.DirectionalLight(0xffe0ac,1.15);sun.position.set(-7,8,4);scene.add(sun);
 for(const [x,z] of [[-5,0],[3,-4],[3,4]]){const light=new T.PointLight(0xffd8ac,34,13);light.position.set(x,3.6,z);scene.add(light);}
 const backer=new T.MeshStandardMaterial({color:0x4e392a,roughness:1});
 function backing(w,h,d,x,y,z){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),backer);mesh.position.set(x,y,z);scene.add(mesh);}
 backing(18.15,.22,21.65,0,-.13,0);backing(18.15,.16,21.65,0,10.36,0);
 for(const s of [-1,1]){backing(.14,10.42,21.65,9.01*s,5.12,0);backing(18.15,10.42,.14,0,5.12,10.75*s);}
 const exit=timberDoor(wood);exit.rotation.y=Math.PI/2;exit.position.set(-8.06,.45,0);scene.add(exit);
 function index(x,z){const c=Math.round(x/cell)+68,r=Math.round(z/cell)+80;return c>=0&&c<columns&&r>=0&&r<rows?r*columns+c:-1;}
 const groundAt=(x,z)=>(data.floor[index(x,z)]??-32768)/100;
 function blocked(x,z,jump=0){const i=index(x,z);return i<0||data.floor[i]===-32768||jump>data.clear[i]/100||(x< -7.84&&Math.abs(z)<1.08);}
 function solid(p){const i=index(p.x,p.z),k=Math.round(p.y/cell);if(i<0||k<0||k>=81)return true;
  if(p.x< -7.86&&Math.abs(p.z)<1.12&&p.y<2.96)return true;
  const s=k*count+i;return Boolean(data.shell[s>>3]&(1<<(s&7)));}
 return {scene,seats:[],groundAt,blocked,headroom:(x,z)=>(data.clear[index(x,z)]??0)/100,
  canStep:(x,z,nx,nz,h)=>Math.abs(groundAt(nx,nz)-h)<.32,
  safeCamera:(from,to)=>{const p=from.clone(),n=Math.max(1,Math.ceil(from.distanceTo(to)/.065));for(let i=1;i<=n;i++){p.lerpVectors(from,to,i/n);if(solid(p))return p.lerpVectors(from,to,(i-1)/n);}return to;},
  atExit:p=>p.x< -7.46&&Math.abs(p.z)<.72};
}
export function bedchambers(city,world){
 return city.bedroomFacades.slice().sort((a,b)=>a.x-b.x).map(({x,z},i)=>{
  const name=['西一寝宫','西二寝宫','东一寝宫','东二寝宫'][i];
  const base=city.groundAt(x,z+.63);
  const door=timberDoor(city.M.wood);door.position.set(x,base,z+.13);world.add(door);
  const leaves=[];
  for(const side of [-1,1]){
   const pivot=new T.Group();pivot.position.x=.97*side;
   const parts=door.children.filter(o=>o.isMesh&&o.position.x*side>0&&Math.abs(o.position.x)<1);
   door.add(pivot);for(const part of parts){pivot.add(part);part.position.x-=pivot.position.x;}leaves.push(pivot);
  }
  const recess=new T.Mesh(new T.BoxGeometry(1.98,2.3,.065),new T.MeshStandardMaterial({color:0x261c19,roughness:1}));recess.position.set(0,1.15,-.105);door.add(recess);
  let room;
  function swing(){return new Promise(resolve=>{const start=performance.now();function step(now){const u=Math.min(1,(now-start)/460);const a=u*u*(3-2*u)*1.14;leaves[0].rotation.y=-a;leaves[1].rotation.y=a;if(u<1)requestAnimationFrame(step);else resolve();}requestAnimationFrame(step);});}
  const reset=()=>leaves.forEach(leaf=>leaf.rotation.y=0);
  return {name,district:'京城胡同',mapBase:'bedroom',arrival:[-6.7,0],yaw:-Math.PI/2,back:[x,z+2.85],returnYaw:Math.PI,
   description:'可沿寝宫过道游览，走近来时的木门即可返回原来的门前。',
   near:p=>Math.abs(p.x-x)<.96&&p.z>z+.24&&p.z<z+1.38&&Math.abs(p.y-city.groundAt(p.x,p.z))<.65,
   load:async()=>{try{const [data]=await Promise.all([template??=(readRoom().catch(e=>{template=null;throw e;})),swing()]);return room??=makeRoom(data,world,city.M.wood,name);}finally{reset();}}};
 });
}