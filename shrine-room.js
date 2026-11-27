import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {timberDoor} from './estate-room.js?v=47';

export function southShrinePortal(city,world){
 const doorX=4.1,doorZ=526.94;
 city.venues.push({name:'南郊主殿',x:doorX,z:doorZ,entry:new T.Vector3(doorX,0,516),yaw:Math.PI,desc:'沿正面石阶走近中央双扇门，可进入佛殿。'});
 let resource;
 async function load(){
  const [model,data,stairs]=await Promise.all([new GLTFLoader().loadAsync('assets/shrine56.glb'),
   fetch('assets/shrine-walk55.bin').then(r=>{if(!r.ok)throw Error('佛殿碰撞未载入');return r.arrayBuffer();}),
   fetch('assets/shrine-aisles55.json').then(r=>{if(!r.ok)throw Error('佛殿台阶未载入');return r.json();})]);
  const count=311*209;
  if(data.byteLength!==3*count+Math.ceil(201*137*65/8))throw Error('佛殿碰撞数据尺寸异常');
  const levels=new Int16Array(data,0,count),clear=new Uint8Array(data,count*2,count),surface=new Uint8Array(data,count*3);
  function index(x,z){
   const c=Math.round((x+12.8)/.16),r=Math.round((z+16.64)/.16);
   return c>=0&&c<311&&r>=0&&r<209?r*311+c:-1;
  }
  function groundAt(x,z){return (levels[index(x,z)]??-32768)/100;}
  function blocked(x,z,jump=0){
   const i=index(x,z);
   return i<0||levels[i]===-32768||jump>clear[i]/100||(x< -11.65&&Math.abs(z)<1.2);
  }
  function solid(x,y,z){
   const c=Math.round((x+13)*4),r=Math.round((z+17)*4),k=Math.round((y+.25)*4);
   if(c<0||c>=201||r<0||r>=137||k<0||k>=65)return true;
   if(x< -11.65&&Math.abs(z)<1.22&&y<2.52)return true;
   const i=(k*137+r)*201+c;return Boolean(surface[i>>3]&(1<<(i&7)));
  }
  function safeCamera(from,to){
   const p=from.clone(),last=p.clone(),n=Math.max(1,Math.ceil(from.distanceTo(to)/.09));
   for(let i=1;i<=n;i++){p.lerpVectors(from,to,i/n);if(solid(p.x,p.y,p.z))break;last.copy(p);}
   return last;
  }
  const scene=new T.Scene();scene.name='南郊佛殿';scene.background=new T.Color(0x33291f);
  scene.environment=world.environment;scene.environmentIntensity=.46;
  let stone;
  model.scene.traverse(o=>{if(o.isMesh){if(o.material.name==='stone')stone=o.material;for(const tex of [o.material.map,o.material.normalMap])if(tex)tex.anisotropy=4;}});
  scene.add(model.scene,new T.HemisphereLight(0xffebce,0xb19c8c,1.42));
  for(const [left,right,side,edge,base] of stairs){
   for(let i=0;i<3;i++){
    const height=(i+1)*(.608-base)/4, x=(left+right)/2, z=side*(edge-1.02+(i+.5)*.34);
    const geometry=new T.BoxGeometry(right-left,height,.34);
    const {position,normal,uv}=geometry.attributes;
    for(let j=0;j<uv.count;j++){
     const u=normal.getX(j)===0?position.getX(j)+x:position.getZ(j)+z;
     const v=normal.getY(j)===0?position.getY(j)+base+height/2:position.getZ(j)+z;
     uv.setXY(j,u,v);
    }
    const tread=new T.Mesh(geometry,stone);
    tread.position.set(x,base+height/2,z);tread.receiveShadow=true;scene.add(tread);
   }
  }
  const sun=new T.DirectionalLight(0xffddac,1.15);sun.position.set(-12,9,6);scene.add(sun);
  for(const x of [-8,6,19,31])for(const z of [-7,7]){
   const lamp=new T.PointLight(0xffdaae,50,18,2);lamp.position.set(x,4.9,z);scene.add(lamp);
  }
  const backing=new T.MeshStandardMaterial({color:0x3e332a,roughness:1});
  function block(x,y,z,w,h,d){
   const m=new T.Mesh(new T.BoxGeometry(w,h,d),backing);m.position.set(x,y,z);scene.add(m);
  }
  block(12,-.305,0,51,.40,34);
  block(12,16.63,0,51,.32,34);
  for(const z of [-16.90,16.90])block(12,8.1,z,51,16.8,.23);
  for(const x of [-13.12,37.15])block(x,8.1,0,.24,16.8,34);
  const exit=timberDoor(city.M.wood);exit.rotation.y=Math.PI/2;exit.position.set(-11.93,.008,0);scene.add(exit);
  return {scene,groundAt,blocked,canStep:(x,z,nx,nz,h)=>Math.abs(groundAt(nx,nz)-h)<.40,
   headroom:(x,z)=>(clear[index(x,z)]??0)/100,safeCamera,atExit:p=>p.x< -11.03&&Math.abs(p.z)<.87};
 }
 return {name:'南郊佛殿',district:'南郊新城区',arrival:[-9,0],yaw:-Math.PI/2,returnYaw:0,back:[doorX,524.0],
  description:'沿中轴可至佛像，走回入口的双扇木门可返回南郊主殿台阶。',
  near:p=>Math.abs(p.x-doorX)<1.14&&p.z>doorZ-1.22&&p.z<doorZ+.07&&Math.abs(p.y-1.30)<.42,
  load:()=>resource??=(load().catch(e=>{resource=null;throw e;}))};
}
