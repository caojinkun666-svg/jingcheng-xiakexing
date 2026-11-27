import * as T from 'three';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';

const silk=new T.TextureLoader().load('assets/plum-silk75.webp');
silk.colorSpace=T.SRGBColorSpace;
silk.wrapS=T.RepeatWrapping;
silk.repeat.x=6;
silk.anisotropy=4;

// Metres in each interior. The fourth value is the underside of the beam or ceiling.
const settings={
 '皇宫内殿':{size:1.42,power:105,points:[15,2,-13].flatMap(z=>[-4.1,3.1].map(x=>[x,5.3,z,z===2?10.21:10.30]))},
 '南郊佛殿':{size:1.18,power:68,points:[-8,6,19,31].flatMap(x=>[-7,7].map(z=>[x,4.85,z,x===6?12.26:12.46]))},
 '天机阁':{size:.70,power:19,points:[[-2.948,1.26,-2.024],[2.725,1.26,-2.113],[-2.2,2.88,1.85,3.96],[2.2,2.88,1.85,3.96],[0,3.1,-3.8,3.99]]},
 wine:{size:.83,power:39,points:[[2.9,3.72,7.2,6.16],[0,4.8,11.25,6.16],[-3.2,3.35,15.5,6.16],[3.4,2.72,20.3,3.36],[-2.8,2.72,25.2,3.36],[-5.3,5.78,14.5,6.16],[5.3,5.78,14.5,6.16]]},
 bedroom:{size:.83,power:34,points:[[-5,3.08,0,4.13],[3,3,-4,4.20],[3,3,4,4.20]]},
 estate:{size:.61,power:21,points:[-8,-4,0,4,8].map(z=>[.35,2.75,z,3.71])}
};
const brass=new T.MeshStandardMaterial({color:0x9a7142,roughness:.46,metalness:.46});
const wood=new T.MeshStandardMaterial({color:0x40271f,roughness:.65});
const tassel=new T.MeshStandardMaterial({color:0x913d32,roughness:.93});
const up=new T.Vector3(0,1,0);

function pendants(points,scale,shade,scene){
 const pieces=new Map();
 function add(g,material,x,y,z){
  g.translate(x,y,z);
  if(!pieces.has(material))pieces.set(material,[]);
  pieces.get(material).push(g);
 }
 for(const [x,y,z,ceiling] of points){
  if(ceiling===undefined)continue; // A pair of freestanding lights belongs to the Tianji model.
  const r=.32*scale,h=.62*scale,top=y+h/2,foot=y-h/2;
  add(new T.CylinderGeometry(r,r*.89,h,6,1,true),shade,x,y,z);
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3,dx=r*.11*Math.sin(a),dz=r*.11*Math.cos(a);
   const axis=new T.Vector3(dx,h,dz);
   const rib=new T.CylinderGeometry(.012*scale,.012*scale,axis.length(),5);
   rib.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,axis.normalize()));
   add(rib,brass,x+r*.945*Math.sin(a),y,z+r*.945*Math.cos(a));
  }
  add(new T.CylinderGeometry(r*1.04,r*.97,.055*scale,6),wood,x,top,z);
  add(new T.CylinderGeometry(r*.46,r*1.08,.10*scale,6),brass,x,top+.055*scale,z);
  add(new T.CylinderGeometry(r*.95,r*.60,.085*scale,6),wood,x,foot-.02*scale,z);
  add(new T.CylinderGeometry(r*.62,r*.57,.024*scale,6),brass,x,foot-.074*scale,z);
  add(new T.CylinderGeometry(.024*scale,.049*scale,.16*scale,8),tassel,x,foot-.162*scale,z);
  const crown=top+.105*scale;
  if(ceiling>crown)add(new T.CylinderGeometry(.012*scale,.012*scale,ceiling-crown,5),wood,x,(ceiling+crown)/2,z);
 }
 for(const [material,parts] of pieces){
  const mesh=new T.Mesh(mergeGeometries(parts),material);
  scene.add(mesh);parts.forEach(p=>p.dispose());
 }
}

export function installRoomLights(room,portal){
 if(room.updateLights)return;
 const scene=room.scene,style=settings[portal.mapBase]??settings[scene.name]??settings.estate;
 const ambient=scene.children.filter(o=>o.isHemisphereLight||o.isDirectionalLight);
 const sky=new T.Color(0xc9d7f3),floor=new T.Color(0x9a7d71),moon=new T.Color(0xb7cbee);
 const fills=ambient.map(l=>({l,day:l.intensity,color:l.color.clone(),ground:l.groundColor?.clone()}));
 const daylight=scene.environmentIntensity;
 const paleSilkRoom=scene.name==='天机阁';
 const skyReduction=paleSilkRoom ? .64 : .53;
 const sunReduction=paleSilkRoom ? .90 : .81;
 const oldLights=scene.children.filter(o=>o.isPointLight);
 const shade=new T.MeshStandardMaterial({map:silk,emissiveMap:silk,emissive:0xffeed0,emissiveIntensity:.08,roughness:.91,side:T.DoubleSide});
 const standing=[];
 if(scene.name==='天机阁')scene.traverse(o=>{
  if(o.isMesh&&o.material?.name==='立灯 · 透光绢面')standing.push([o.material,o.material.emissiveIntensity]);
 });
 const fixtures=new T.Group();fixtures.name='夜间绢灯';scene.add(fixtures);pendants(style.points,style.size,shade,fixtures);
 const candles=style.points.map(([x,y,z,ceiling],i)=>{
  // Reuse the room's daylight fixtures so a large hall never pays for two sets of lights.
  const light=oldLights[i]??new T.PointLight(0xffffff,0,style.size>1?19:11,2);
  if(!light.parent)fixtures.add(light);
  const start=light.intensity,startColor=light.color.clone();
  const destination=new T.Vector3(x,y,z),color=new T.Color(i%3===1?0xffd7a5:0xffbf87);
  light.position.copy(destination);
  return {light,start,startColor,color,power:style.power*(ceiling===undefined ? .38 : 1),phase:i*2.38};
 });
 room.updateLights=(night,time)=>{
  scene.environmentIntensity=daylight*(1-.73*night);
  for(const {l,day,color,ground} of fills){
   l.color.copy(color).lerp(ground?sky:moon,night);
   if(ground)l.groundColor.copy(ground).lerp(floor,night);
   l.intensity=day*(1-(ground ? skyReduction : sunReduction)*night);
  }
  shade.emissiveIntensity=.08+night*1.35;
  for(const [m,intensity] of standing)m.emissiveIntensity=intensity+night*.92;
  for(const {light,start,startColor,color,power,phase} of candles){
   light.color.copy(startColor).lerp(color,night);
   const flame=1+.014*Math.sin(time*1.63+phase)+.007*Math.sin(time*2.81+phase);
   light.intensity=T.MathUtils.lerp(start,power*flame,night);
  }
 };
}
