import * as T from 'three';
import {loadActor} from './actor-v3.js?v=59';

export const addresses={
 host:{room:'酒楼内堂',x:1.1,z:6.1,level:0},
 chief:{room:'酒楼内堂',x:-5.3,z:14.5,level:3.41},
 home:{room:'宅院内厅',x:-1.9,z:4.95,level:0}
};
const homeMaterial=new T.MeshStandardMaterial({color:0xffda94,emissive:0xff9a44,emissiveIntensity:.75,roughness:.9});
function part(group,geo,material,x,y,z){
 const mesh=new T.Mesh(geo,material);mesh.position.set(x,y,z);group.add(mesh);return mesh;
}
function oval(group,mat,x,y,z,sizes){
 const mesh=part(group,new T.SphereGeometry(1,16,12),mat,x,y,z);mesh.scale.set(...sizes);return mesh;
}
function houseLamp(room){
 const group=new T.Group();room.scene.add(group);group.position.set(addresses.home.x,0,addresses.home.z);
 const bronze=new T.MeshStandardMaterial({color:0x8e6535,metalness:.42,roughness:.56});
 part(group,new T.CylinderGeometry(.012,.012,1.18,6),bronze,0,3.11,0);
 const rabbit=new T.Group();group.add(rabbit);
 oval(rabbit,homeMaterial,0,2.3,0,[.24,.18,.15]);oval(rabbit,homeMaterial,.17,2.44,0,[.14,.13,.12]);
 for(const side of [-1,1]){oval(rabbit,homeMaterial,.15,2.61,side*.05,[.044,.13,.033]).rotation.z=.25;oval(rabbit,bronze,.25,2.46,side*.085,[.019,.019,.012]);}
 const light=new T.PointLight(0xffc680,4,3);rabbit.add(light);light.position.y=2.3;
 return {update:s=>{rabbit.visible=s.node==='end'||s.escortTour;group.visible=s.node==='home'||rabbit.visible;}};
}
function riceKitchen(room){
 const group=new T.Group();room.scene.add(group);group.position.set(3.92,room.groundAt(3.92,8.9,0),8.9);
 const clay=new T.MeshStandardMaterial({color:0x453326,roughness:.91}),rice=new T.MeshStandardMaterial({color:0xead5a4,roughness:.85});
 part(group,new T.CylinderGeometry(.32,.42,.37,18),clay,0,.19,0);
 part(group,new T.CylinderGeometry(.47,.28,.29,24),clay,0,.51,0);
 part(group,new T.CylinderGeometry(.43,.43,.018,24),rice,0,.661,0);
 const hemp=new T.MeshStandardMaterial({color:0x9d8054,roughness:1});
 for(const [x,z] of [[.62,.42],[.76,-.2]]){oval(group,hemp,x,.29,z,[.25,.32,.23]);part(group,new T.CylinderGeometry(.083,.064,.10,9),hemp,x,.59,z);}
 return {update:s=>{group.visible=['relief','receipt','porridge','tracks','chase','reserve','minister','witness','escort','release'].includes(s.node)||s.node.startsWith('seal');}};
}
export async function populateStoryRoom(room){
 if(room.storyPeople)return;
 const people=[],decor=[];
 if(room.scene.name==='酒楼内堂'){
  for(const [id,name,role,model] of [['host','乔掌柜','八角酒楼掌柜','farmer'],['chief','杜镖头','京畿镖局镖头','guard']]){
   const {x,z,level}=addresses[id],height=id==='host'?1.68:1.81;
   const actor=await loadActor(room.scene,{url:'assets/residents/'+model+'.glb?v=44',height,groundAt:(a,b)=>room.groundAt(a,b,level)});
   actor.root.position.set(x,level,z);actor.root.rotation.y=id==='host'?Math.PI:Math.PI/2;actor.update(.016,0,0);
   people.push({id,name,role,height,actor,x,z});
  }
  decor.push(riceKitchen(room));
 }else if(room.scene.name==='宅院内厅'){
  const {x,z}=addresses.home,root=new T.Object3D();root.position.set(x,0,z);
  people.push({id:'home',name:'宅院门灯',role:'门旁的灯钩',actor:{root},prop:true});
  decor.push(houseLamp(room));
 }
 const guests=room.scene.name==='酒楼内堂'?[
  ['council-witness','陈五','送货脚夫','farmer',-5.35,12.45,3.41,1.68,'council','「算我一票。谁肯等我点完六袋粮，车就交给谁。」'],
  ['council-peer','陆平','同行驿卒','guard',-5.35,16.55,3.41,1.75,'council','「楼下的人把缰绳交上来了。镖头们还等着你开口呢。」']
 ]:room.scene.name==='宅院内厅'?[
  ['home-girl','阿梨','提灯的小姑娘','girl',-1,3.2,0,1.32,'home','「再往门边一点。这样从街口走来，一眼就能认出来了！」']
 ]:[];
 for(const [id,name,role,model,x,z,level,height,during,line] of guests){
  const actor=await loadActor(room.scene,{url:'assets/residents/'+model+'.glb?v=44',height,groundAt:(a,b)=>room.groundAt(a,b,level)});
  actor.root.position.set(x,level,z);actor.root.rotation.y=id==='home-girl'?-.25:Math.PI/2;actor.update(.016,0,0);
  people.push({id,name,role,actor,x,z,height,during,line});
 }
 room.storyPeople=people;room.storyDecor=decor;
}
export function nearStoryPerson(people,player,target,node){
 let best=null,score=Infinity;
 for(const npc of people){
  if(npc.vital?.down||npc.flight)continue;
  if((npc.during&&npc.during!==node)||(npc.prop&&node!=='home'&&node!=='end'))continue;
  const p=npc.actor.root.position;if(Math.abs(player.y-p.y)>1.7)continue;
  const d=Math.hypot(player.x-p.x,player.z-p.z);if(d>=3.1)continue;
  const rank=d+(npc.extra?.4:0)-(target===npc.id?3.2:0);if(rank<score){score=rank;best=npc;}
 }
 return best;
}
// Follow the player's travelled path around corners. After a map jump regroup on nearby walkable ground.
export function accompany(n,city,player,dt,time){
 const p=n.actor.root.position;
 if(!n.trail)n.trail=[];
 const path=n.trail,last=path.at(-1);
 if(p.distanceTo(player)>22&&(last===undefined||last.distanceTo(player)>12||path.length>80)){
  for(const [dx,dz] of [[1.45,1],[-1.45,1],[0,1.8],[0,-1.8]]){
   const x=player.x+dx,z=player.z+dz;
   if(!city.blocked(x,z)&&Math.abs(city.groundAt(x,z,player.y)-player.y)<.38){p.set(x,player.y,z);break;}
  }
  path.length=0;
 }
 if(!path.length||path.at(-1).distanceTo(player)>.32)path.push(player.clone());
 let speed=0;
 if(p.distanceTo(player)>1.65&&path.length){
  const goal=path[0],dx=goal.x-p.x,dz=goal.z-p.z,len=Math.hypot(dx,dz);
  if(len<.18)path.shift();
  else{
   const step=Math.min(len,dt*Math.min(8,2.2+p.distanceTo(player)*.65)),x=p.x+step*dx/len,z=p.z+step*dz/len;
   if(!city.blocked(x,z)){p.x=x;p.z=z;speed=step/Math.max(dt,.001);n.actor.root.rotation.y=Math.atan2(dx,dz);}
   else if(path.length>1)path.shift();
  }
 }else if(path.length>1)path.splice(0,path.length-1);
 n.actor.update(dt,speed,time);
}

// Stage the delivery at the NPC's actual stop, using the same ground and collision survey as the player.
export function stageRelief(scene,city,npcs){
 const cart=new T.Group();cart.name='赈粮车';scene.add(cart);
 const timber=city.M.wood,iron=new T.MeshStandardMaterial({color:0x473f36,roughness:.68,metalness:.34});
 const board=(w,h,d,x,y,z)=>part(cart,new T.BoxGeometry(w,h,d),timber,x,y,z);
 board(1.28,.11,1.85,0,.63,0);
 for(const x of [-.61,.61]){
  board(.075,.2,1.85,x,.78,0);board(.075,.075,1.25,x,.56,1.45);
  const wheel=part(cart,new T.TorusGeometry(.49,.053,8,28),iron,x*1.18,.51,0);wheel.rotation.y=Math.PI/2;
  for(let i=0;i<5;i++){
   const spoke=board(.05,.91,.035,x*1.18,.51,0);spoke.rotation.x=i*Math.PI/5;
  }
 }
 board(1.59,.11,.11,0,.51,0);board(.1,.53,.12,0,.27,-.69);
 for(const [x,y,z] of [[-.27,.88,-.51],[.27,.88,-.50],[-.27,.88,.12],[.27,.88,.13],[0,1.18,-.31],[0,1.18,.27]]){
  oval(cart,city.M.cloth,x,y,z,[.3,.24,.37]);part(cart,new T.CylinderGeometry(.08,.07,.1,7),city.M.cloth,x,y+.23,z-.07);
 }
 cart.visible=false;const solid=city.blocked;
 city.blocked=(x,z,...extra)=>{
  if(cart.visible){
   const dx=Math.abs(x-cart.position.x),dz=z-cart.position.z;
   if((dx<.95&&Math.abs(dz)<1.07)||(Math.abs(dx-.61)<.18&&dz>.8&&dz<2.16))return true;
  }
  return solid(x,z,...extra);
 };
 const spots=new Map();
 function spot(id){
  if(spots.has(id))return spots.get(id);
  const n=npcs.find(o=>o.id===id);if(!n)return null;
  for(const dx of [-2.7,2.7,-4,4,0])for(const dz of [2.8,-2.8,4.6,-4.6]){
   const x=n.x+dx,z=n.z+dz,h=city.groundAt(x,z);
   if([[-.85,-1],[.85,-1],[-.85,2],[.85,2],[0,0]].some(([a,b])=>solid(x+a,z+b)||Math.abs(city.groundAt(x+a,z+b)-h)>.22))continue;
   const pos=new T.Vector3(x,h,z);spots.set(id,pos);return pos;
  }
  return null;
 }
 const location={receipt:'south-right',porridge:'south-resident-11',chase:'south-resident-15',release:'south-left'};
 return state=>{
  const id=location[state.node],position=id&&spot(id);cart.visible=!!position;
  if(position)cart.position.copy(position);
 };
}
