import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';

const plots=[
 {name:'会街别院',x:114,z:195,side:-1,desc:'商街东侧的宅院，穿过门楼可到正堂和两边的厢房。'},
 {name:'会街军营',x:-126,z:213,side:1,desc:'商街西侧的营院，两列方阵分列校场，中间的通道通往营房。'}
];
const width=421,area=width*width,front=27;
function local(p,x,z){return [-(z-p.z)*p.side,(x-p.x)*p.side];}
function world(p,u,v){return {x:p.x+p.side*v,z:p.z-p.side*u};}
function block(root,material,x,y,z,w,h,d){
 const geo=new T.BoxGeometry(w,h,d),pos=geo.attributes.position,uv=geo.attributes.uv,n=geo.attributes.normal;
 if(material.map)for(let i=0;i<pos.count;i++)uv.setXY(i,(Math.abs(n.getX(i))>.5?pos.getZ(i):pos.getX(i))/2,(Math.abs(n.getY(i))>.5?pos.getZ(i):pos.getY(i))/2);
 const mesh=new T.Mesh(geo,material);mesh.position.set(x,y,z);mesh.receiveShadow=true;mesh.castShadow=true;root.add(mesh);return mesh;
}
function enclose(root,m,name){
 // The supplied buildings already include a complete curtain wall and an open gatehouse.
 block(root,m.pave,0,-.145,-3.3,72.6,.29,60.6);
 const c=document.createElement('canvas');c.width=512;c.height=112;const ctx=c.getContext('2d');
 ctx.fillStyle='#372722';ctx.fillRect(0,0,512,112);ctx.strokeStyle='#bf9957';ctx.lineWidth=5;ctx.strokeRect(6,6,500,100);
 ctx.fillStyle='#ecd49a';ctx.font='bold 78px KaiTi, STKaiti, serif';ctx.textAlign='center';ctx.fillText(name,256,82);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 const sign=new T.Mesh(new T.BoxGeometry(2.35,.53,.06),[m.wood,m.wood,m.wood,m.wood,new T.MeshStandardMaterial({map:tex}),m.wood]);sign.position.set(0,5.94,front+.039);root.add(sign);
}
export async function addCompounds(scene,city){
 const [asset,buffer]=await Promise.all([new GLTFLoader().loadAsync('assets/compound48-71.glb'),fetch('assets/compound48.bin').then(r=>{if(!r.ok)throw Error('院落碰撞未加载');return r.arrayBuffer();})]);
 if(buffer.byteLength!==area*3)throw Error('院落碰撞数据尺寸异常');
 const floor=new Int16Array(buffer,0,area),clear=new Uint8Array(buffer,area*2);
 const ground=city.groundAt,blocked=city.blocked,step=city.canStep,head=city.courtyard?.headroom;
 city.hallDoors=[];
 for(const p of plots){
  const back=world(p,0,-8.1);
  city.hallDoors.push({name:p.side<0?"会街别院内厅":"军营正堂",district:p.name,back:[back.x,back.z],returnYaw:-p.side*Math.PI/2,near:pos=>{const [u,v]=local(p,pos.x,pos.z);return Math.abs(u)<1.1&&v< -10.95&&v> -12.1&&Math.abs(pos.y-city.groundAt(pos.x,pos.z))<.6;}});
  p.y=ground(p.x,p.z)+.04;const root=new T.Group();root.name=p.name;root.position.set(p.x,p.y,p.z);root.rotation.y=p.side*Math.PI/2;
  const model=asset.scene.clone(true);model.position.y=.005;model.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;}});
  root.add(model);enclose(root,city.M,p.name);scene.add(root);
  const entry=world(p,0,front+3);
  city.venues.push({name:p.name,...world(p,0,front),entry:new T.Vector3(entry.x,p.y,entry.z),yaw:root.rotation.y,desc:p.desc});
 }
 function sample(x,z){
  for(const p of plots){
   const [u,v]=local(p,x,z);
   if(Math.abs(u)>41.8||v< -37.8||v>45.8)continue;
   const i=Math.round((v+38)*5)*width+Math.round((u+42)*5);

   return {p,i};
  }
 }
 function headroom(q){return clear[q.i]===255?Infinity:clear[q.i]/100;}
 city.groundAt=(x,z,from)=>{const q=sample(x,z);return q&&floor[q.i]>=0?q.p.y+floor[q.i]/100:ground(x,z,from);};
 city.blocked=(x,z,jump=0)=>{const q=sample(x,z);return (q&&(floor[q.i]<0||headroom(q)<jump))||blocked(x,z,jump);};
 city.canStep=(x,z,nx,nz,h)=>step?.(x,z,nx,nz,h)!==false&&(!(sample(x,z)||sample(nx,nz))||Math.abs(city.groundAt(nx,nz,h)-h)<.43);
 if(city.courtyard)city.courtyard.headroom=(x,z)=>{const q=sample(x,z);return Math.min(head?.(x,z)??Infinity,q?headroom(q):Infinity);};
 city.buildingCount+=2;
 const p=plots[1];city.campPosts=[];
 for(const flank of [-1,1])for(let row=0;row<5;row++)for(let file=0;file<5;file++){
  const at=world(p,flank*(2.9+file*1.65),-4.0+row*1.98);
  city.campPosts.push({...at,yaw:p.side*Math.PI/2,flank});
 }
}
