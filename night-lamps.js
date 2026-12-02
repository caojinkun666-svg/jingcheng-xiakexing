import * as T from 'three';
import {qingyangPlot,estateAt} from './landmark-layout.js';
import {southStreets} from './street-right-of-way.js';
import {gate} from './district-gate.js?v=39';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';

// Lamps follow the streets, with additional pairs at civic buildings and courtyard entrances.
export async function installNightLamps(scene,city,portals){
 const silk=await new T.TextureLoader().loadAsync('assets/plum-silk75.webp');
 silk.colorSpace=T.SRGBColorSpace;silk.wrapS=T.RepeatWrapping;silk.repeat.x=4;silk.anisotropy=4;
 const anchors=[],layout=[];
 // Reserve the walking axis all the way through each gate and back to the foot of each stair.
 const approaches=portals.map(p=>({x:p.back[0],z:p.back[1],yaw:p.returnYaw??Math.PI,half:1.95,depth:6}));
 for(const g of city.mapGates)approaches.push({...g,half:3.65,depth:g.offset+4});
 const feet=[[0,0],[-.27,-.27],[.27,-.27],[-.27,.27],[.27,.27]];
 function footing(x,z){
  // Include the outer rim, lantern overhang and a player's clearance outside the kerb.
  if(city.streetOverlaps(x,z,.85,.85))return null;
  if(approaches.some(a=>{
   const dx=x-a.x,dz=z-a.z,c=Math.cos(a.yaw),s=Math.sin(a.yaw);
   return Math.abs(c*dx-s*dz)<a.half && Math.abs(s*dx+c*dz)<a.depth;
  }))return null;
  if([...city.watchPosts,...city.campPosts,...city.seats].some(p=>Math.hypot(x-p.x,z-p.z)<1.35))return null;
  if(anchors.some(p=>Math.hypot(x-p.x,z-p.z)<2.2))return null;
  const y=city.groundAt(x,z);
  if(!Number.isFinite(y)||city.weather.covered(x,z)||feet.some(([a,b])=>city.blocked(x+a,z+b,.05)||Math.abs(city.groundAt(x+a,z+b)-y)>.075))return null;
  return new T.Vector3(x,y,z);
 }
 function group(name,points){
  if(points.some(p=>!p))return false;
  layout.push({name,start:anchors.length,count:points.length});anchors.push(...points);return true;
 }
 // The bounds follow the four edges of each open court, inside the surrounding buildings.
 const estate=city.venues.find(v=>v.name==='宅院');
 const courts=[
  ['会街别院',92,121,181.5,208.5],['会街军营',-133,-104,199.5,226.5],
  ['青羊宫',qingyangPlot.x-4.5,qingyangPlot.x+14.5,qingyangPlot.z-11.2,qingyangPlot.z+11.2],['含元殿前庭',-34,34,-44,-31],
  ['南郊佛殿前庭',-4.2,13.6,502.6,519],
 ];
 if(estate){const a=estateAt(-5.6,8.25),b=estateAt(5.6,4.85);courts.push(['宅院',a.x,b.x,a.z,b.z]);}
 for(const [name,left,right,back,front] of courts){
  const corners=[];
  for(const x of [left,right])for(const z of [back,front]){
   const inwardX=x===left?1:-1,inwardZ=z===back?1:-1;
   let point=null;
   for(const inset of [0,.45,.9,1.4,1.9,2.4]){
    point=footing(x+inwardX*inset,z+inwardZ*inset);
    if(point)break;
   }
   corners.push(point);
  }
  group(name+'四角',corners);
 }
 function flank(name,x,z,yaw,width,depths=[0,.65,1.3,-.65]){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  for(const depth of depths)for(const extra of [0,.6,1.2,1.8,2.4]){
   const pair=[-1,1].map(side=>footing(x+c*(width+extra)*side+s*depth,z-s*(width+extra)*side+c*depth));
   if(group(name,pair))return;
  }
 }
 for(const g of city.mapGates){
  // These two southern gates have their level stone aprons beside the portal itself.
  const apron=g.name==='南郊西门'?-.5:g.name==='南郊南门'?.5:null;
  const depth=apron??g.offset+.85;
  flank(g.name,g.x+Math.sin(g.yaw)*depth,g.z+Math.cos(g.yaw)*depth,g.yaw,apron===null?5.4:4,[0,1,2,3,4,5,6,8,-1,-2]);
 }
 for(const p of portals){
  if(p.name==='天机阁')continue; // The narrow tower landings share the palace forecourt lighting.
  const yaw=p.returnYaw??Math.PI;
  const apron=p.name==='皇宫内殿'?-8:p.name==='南郊佛殿'?-2.5:0;
  const width=p.name==='皇宫内殿'?4:p.name==='南郊佛殿'?4.5:3.45;
  flank(p.name,p.back[0]+Math.sin(yaw)*apron,p.back[1]+Math.cos(yaw)*apron,yaw,width,[0,.65,1.3,-.65,2.1,3.1,4]);
 }
 for(const v of city.venues.filter(v=>v.name==='会街别院'||v.name==='会街军营'||v.name==='青羊宫')){
  flank(v.name+'院门',v.entry.x,v.entry.z,v.yaw,5.4);
 }
 // Pavements along the market and the connecting commercial street, away from intersections.
 for(const z of [72,88,103,125,172,188,208,227])flank('市街路肩',0,z,0,8.1,[0,-1.2,1.2,-2.4,2.4]);
 // Keep both sides lit at real road edges. If a pair does not fit a frontage, slide it
 // along the street or omit that stop; never move either post onto the carriageway.
 const southLamps=new Set();
 if(city.courtyard){
  for(const street of southStreets){
   if(street.name==='新城门道')continue;
   const northSouth=street.d>street.w;
   const length=northSouth?street.d:street.w, width=northSouth?street.w:street.d;
   const spacing=street.name==='新城东西大街'?21:24;
   const stops=Math.max(1,Math.floor((length-14)/spacing));
   for(let i=0;i<stops;i++){
    const distance=(i-(stops-1)/2)*spacing;
    for(const drift of [0,1.8,-1.8,3.6,-3.6,5.4,-5.4]){
     const x=street.x+(northSouth?0:distance+drift),z=street.z+(northSouth?distance+drift:0);
     const sides=[-1,1].map(side=>{
      const stepX=northSouth?side:0,stepZ=northSouth?0:side;
      const apron=street.name==='新城南北大街'?4.4:street.name==='新城东西大街'?3.4:1.65;
      for(const shift of [0,.7,1.4,2.1,3.2,-.65]){
       const offset=width*.5+apron+shift;
       const point=footing(x+stepX*offset,z+stepZ*offset);
       if(!point||point.y>1.25||Math.abs(point.y-city.groundAt(x,z))>.26)continue;
       return point;
      }
      return null;
     });
     if(group(street.name,sides)){sides.forEach(p=>southLamps.add(p));break;}
    }
   }
  }
 }
 // Hang lanterns on the masonry returns, beyond the open door leaves.
 const wallLamps=[],brackets=[];
 if(city.courtyard){
  for(const side of [-1,1])for(const z of [gate.front+4.5,gate.back-4.5]){
   const foot=city.groundAt(gate.x,z);
   const head=new T.Vector3(gate.x+side*(gate.halfWidth-.67),foot+.57,z);
   wallLamps.push(head);
   brackets.push(new T.Vector3(head.x+side*.30,head.y,z));
   southLamps.add(head);
  }
 }
 const heads=anchors.concat(wallLamps);
 const metal=new T.MeshStandardMaterial({color:0x563c2b,metalness:.38,roughness:.55});
 const paper=new T.MeshStandardMaterial({map:silk,emissiveMap:silk,emissive:0xffcc85,roughness:.93,emissiveIntensity:0});
 const lamp=new T.Group();lamp.name='京城街灯';lamp.userData.anchors=anchors;lamp.userData.layout=layout;scene.add(lamp);
 function batch(geometry,material,height,points=heads){
  const mesh=new T.InstancedMesh(geometry,material,points.length);
  const m=new T.Matrix4();points.forEach((v,i)=>mesh.setMatrixAt(i,m.makeTranslation(v.x,v.y+height,v.z)));lamp.add(mesh);
 }
 batch(new T.CylinderGeometry(.095,.15,2.25,8),metal,1.125,anchors);
 if(brackets.length)batch(new T.BoxGeometry(.70,.07,.075),metal,3.28,brackets);
 batch(new T.CylinderGeometry(.31,.22,.14,8),metal,2.26);
 batch(new T.CylinderGeometry(.31,.26,.65,8,1,true),paper,2.64);
 const ribParts=[];
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4;
  const start=new T.Vector3(.263*Math.sin(a),-.325,.263*Math.cos(a));
  const end=new T.Vector3(.315*Math.sin(a),.325,.315*Math.cos(a));
  const rib=new T.CylinderGeometry(.012,.012,start.distanceTo(end),5);
  rib.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),end.clone().sub(start).normalize()));
  const middle=start.lerp(end,.5);rib.translate(middle.x,middle.y,middle.z);ribParts.push(rib);
 }
 const rim=new T.CylinderGeometry(.316,.314,.036,8);rim.translate(0,.304,0);ribParts.push(rim);
 const lower=new T.CylinderGeometry(.275,.27,.032,8);lower.translate(0,-.30,0);ribParts.push(lower);
 batch(mergeGeometries(ribParts),metal,2.64);ribParts.forEach(g=>g.dispose());
 const cap=new T.LatheGeometry([[.39,0],[.415,.024],[.31,.048],[.18,.105],[.075,.19],[.045,.235]].map(p=>new T.Vector2(...p)),8);
 batch(cap,metal,2.966);
 batch(new T.SphereGeometry(.065,8,6),metal,3.23);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
 const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32);
 grad.addColorStop(0,'rgba(255,211,130,.78)');grad.addColorStop(.32,'rgba(255,166,74,.39)');grad.addColorStop(1,'rgba(255,145,60,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
 const halo=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-1});
 batch(new T.PlaneGeometry(3.4,3.4).rotateX(-Math.PI/2),halo,.025,anchors.filter(p=>!southLamps.has(p)));
 const southHalo=halo.clone();
 if(southLamps.size)batch(new T.PlaneGeometry(9.5,9.5).rotateX(-Math.PI/2),southHalo,.028,anchors.filter(p=>southLamps.has(p)));
 const lights=Array.from({length:3},()=>{const l=new T.PointLight(0xffcf9c,0,14,2);scene.add(l);return l;});
 const previous=city.blocked;
 const cells=new Map(),cell=(i,j)=>i+','+j;
 for(const a of anchors)for(let i=Math.floor((a.x-.24)/4);i<=Math.floor((a.x+.24)/4);i++)
  for(let j=Math.floor((a.z-.24)/4);j<=Math.floor((a.z+.24)/4);j++){
   const k=cell(i,j);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(a);
  }
 city.blocked=(x,z,...args)=>Boolean(cells.get(cell(Math.floor(x/4),Math.floor(z/4)))?.some(a=>Math.hypot(x-a.x,z-a.z)<.185))||previous(x,z,...args);
 let tile='',near=[];
 const assigned=lights.map(()=>null);
 return function illuminate(night,p,inside,seconds){
  paper.emissiveIntensity=.04+night*1.48;halo.opacity=night*.16;southHalo.opacity=night*.36;
  const id=Math.floor(p.x/3)+','+Math.floor(p.z/3);
  if(tile!==id){
   tile=id;
   const priority=a=>a.distanceTo(p)-(assigned.includes(a)?1.2:0);
   near=heads.slice().sort((a,b)=>priority(a)-priority(b)).slice(0,lights.length);
  }
  const dt=Math.min(seconds,.10);
  lights.forEach((light,i)=>{
   if(!near.includes(assigned[i])&&light.intensity<.10){
    assigned[i]=near.find(a=>!assigned.includes(a))??null;
    light.intensity=0;
    if(assigned[i]){light.position.copy(assigned[i]);light.position.y+=2.63;}
   }
   const a=assigned[i];let intensity=0;
   if(a&&near.includes(a)&&!inside){
    const street=southLamps.has(a);
    light.distance=street?23:14;
    intensity=night*(wallLamps.includes(a)?22:street?78:34)*(1-T.MathUtils.smoothstep(a.distanceTo(p),street?12:8,street?25:17));
   }
   light.intensity=T.MathUtils.damp(light.intensity,intensity,9,dt);
  });
 };
}
