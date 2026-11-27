import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';

export const palaceDoor={x:0,z:-92.05};
const exitDoor={x:-.62,z:24.38};

function door(texture,wood,facade=false){
 const group=new T.Group(),w=3.72,h=4.22;
 const slab=(x,y,z,width,height,depth,material)=>{
  const m=new T.Mesh(new T.BoxGeometry(width,height,depth),material);
  m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;group.add(m);
 };
 const face=new T.MeshStandardMaterial({map:texture,roughness:.64});
 slab(0,h/2,0,w,h,.22,[wood,wood,wood,wood,face,wood]);
 for(const side of [-1,1])slab(side*(w/2+.11),h/2,.015,.22,h,.37,wood);
 slab(0,h+.13,.015,w+.58,.26,.40,wood);
 if(facade){
  const outer=3.9,jamb=w/2+.22,top=6.35;
  const panel=new T.MeshStandardMaterial({color:0x642a1c,roughness:.8});
  for(const side of [-1,1]){
   const mid=side*(outer+jamb)/2,width=outer-jamb;
   slab(mid,(h+.26)/2,-.08,width,h+.26,.23,panel);
   for(const y of [.18,1.52,3.98])slab(mid,y,.055,width,.12,.12,wood);
   slab(mid,2.1,.055,.10,4.1,.12,wood);
  }
  // The original roof soffit crosses the bay at 27.7–27.9 m; join it from the 17.3 m landing.
  const soffit=10.72;
  slab(0,(top+soffit)/2,-.38,outer*2,soffit-top,.57,wood);
  const plaque=document.createElement('canvas');plaque.width=768;plaque.height=248;
  const brush=plaque.getContext('2d');
  brush.fillStyle='#263331';brush.fillRect(0,0,768,248);
  brush.strokeStyle='#ae8d4c';brush.lineWidth=7;brush.strokeRect(12,12,744,224);
  brush.lineWidth=2;brush.strokeRect(23,23,722,202);
  brush.fillStyle='#e1bd6d';brush.textAlign='center';brush.textBaseline='middle';brush.font='bold 147px KaiTi, STKaiti, serif';
  brush.fillText('含 元 殿',384,129,650);
  const inscription=new T.CanvasTexture(plaque);inscription.colorSpace=T.SRGBColorSpace;
  const painted=new T.MeshStandardMaterial({map:inscription,roughness:.77});
  slab(0,top+1.40,.055,4.3,1.39,.36,[wood,wood,wood,wood,painted,wood]);
  slab(0,top+.09,.035,outer*2+.14,.19,.48,wood);
  const sill=h+.26;
  slab(0,(sill+top)/2,-.10,outer*2,top-sill,.23,panel);
  for(let i=-9;i<=9;i++)slab(i*.407,(sill+top)/2,.055,.072,top-sill,.12,wood);
  for(const y of [sill+.07,sill+.53,sill+1,top-.08])slab(0,y,.09,outer*2,.075,.105,wood);
 }
 return group;
}

export async function palacePortal(city,world){
 const texture=await new T.TextureLoader().loadAsync('assets/hanyuan-door36.jpg');
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 const outside=door(texture,city.M.red,true),doorY=city.groundAt(palaceDoor.x,palaceDoor.z);
 outside.name='含元殿正门';outside.position.set(palaceDoor.x,doorY,palaceDoor.z);world.add(outside);
 const blockedCity=city.blocked;
 city.blocked=(x,z,jump)=>blockedCity(x,z,jump)||(Math.abs(x-palaceDoor.x)<4.04&&Math.abs(z-palaceDoor.z)<.35);
 let resource=null;
 async function load(){
  const loader=new GLTFLoader();
  const [hall,dais,response]=await Promise.all([
   loader.loadAsync('assets/palace-shell80.glb'),
   loader.loadAsync('assets/imperial-dais80.glb'),
   fetch('assets/imperial-floor80.bin')
  ]);
  if(!response.ok)throw Error('内殿地面载入失败');
  const heights=new Int16Array(await response.arrayBuffer());
  if(heights.length!==123*253)throw Error('内殿地面尺寸异常');
  const scene=new T.Scene();scene.name='皇宫内殿';scene.background=new T.Color(0x221811);
  scene.environment=world.environment;scene.environmentIntensity=.35;
  scene.add(hall.scene,dais.scene,new T.HemisphereLight(0xffedcc,0xc7a18d,1.8));
  const daylight=new T.DirectionalLight(0xffecd1,1.55);daylight.position.set(5,12,14);scene.add(daylight);
  for(const z of [-18,-7,5,17]){
   const light=new T.PointLight(0xffca84,65,20,2);light.position.set(-.62,5.5,z);scene.add(light);
  }
  const back=door(texture,city.M.red);back.name='内殿出口';back.rotation.y=Math.PI;back.position.set(exitDoor.x,.21,exitDoor.z);scene.add(back);
  function height(x,z){
   const c=Math.round((x+12.4)*5),r=Math.round((z+25.2)*5);
   return c>=0&&c<123&&r>=0&&r<253?heights[r*123+c]/100:-327.68;
  }
  function blocked(x,z){return [[0,0],[.2,0],[-.2,0],[0,.2],[0,-.2]].some(([dx,dz])=>height(x+dx,z+dz)<-1);}
  function safeCamera(from,to){
   const n=Math.ceil(from.distanceTo(to)/.16);let t=0;
   for(let i=1;i<=n;i++){
    const f=i/n,x=T.MathUtils.lerp(from.x,to.x,f),z=T.MathUtils.lerp(from.z,to.z,f);
    if(blocked(x,z))break;
    t=f;
   }
   return from.clone().lerp(to,t);
  }
  return {scene,groundAt:height,blocked,canStep:(x,z,nx,nz,h)=>Math.abs(height(nx,nz)-h)<.34,
   safeCamera,atExit:p=>Math.abs(p.x-exitDoor.x)<1.72&&p.z>exitDoor.z-1.0};
 }
 return {near:p=>Math.abs(p.x-palaceDoor.x)<1.72&&p.z>=palaceDoor.z&&p.z-palaceDoor.z<1.05&&Math.abs(p.y-doorY)<.55,
  load:()=>resource??=(load().catch(error=>{resource=null;throw error;}))};
}
