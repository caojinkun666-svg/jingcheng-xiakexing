import {qingyangPlot,winePlot,formerWinePlot,templeFairPlot,bedroomPlots,estateLocal,fairStalls} from './landmark-layout.js';
import {installMountains} from './mountains.js?v=61';
import {installNightLamps} from './night-lamps.js?v=154';
import {installNightMarket} from './night-market.js?v=96';
import * as T from 'three';

const seasons=['春','夏','秋','冬'],forecasts=[['晴'],['晴'],['晴'],['晴','雪','雪']];
const foliage=[0xb7c98f,0x91aa76,0xd69453,0xadb4a6],ground=[0xa59b81,0xa29a78,0xb29a79,0xdadbd7];
export async function createWeather(scene,city,sun,hemi,portals){
 const response=await fetch('assets/fair/street-clearance.bin');
 if(!response.ok)throw Error('檐下区域未载入');
 const roof=new Uint8Array(await response.arrayBuffer());
 const masks=await fetch('assets/shelter57.json').then(r=>r.json());
 for(const m of Object.values(masks))m.bits=Uint8Array.from(atob(m.b),c=>c.charCodeAt(0));
 function under(k,x,z){const m=masks[k],c=Math.floor((x-m.x)*4),r=Math.floor((z-m.z)*4),i=r*m.w+c;
  return c>=0&&r>=0&&c<m.w&&r<m.h&&Boolean(m.bits[i>>3]&(1<<(i&7)));
 }
 let markets=-1;const districts=new Map(),sector=(x,z)=>Math.floor(x/12)+','+Math.floor(z/12);
 function covered(x,z){
  const spots=city.marketCover??[];
  if(markets!==spots.length){
   markets=spots.length;districts.clear();
   for(const b of spots)for(let i=Math.floor((b.x-b.w)/12);i<=Math.floor((b.x+b.w)/12);i++)
    for(let j=Math.floor((b.z-b.d)/12);j<=Math.floor((b.z+b.d)/12);j++){
     const k=i+','+j;if(!districts.has(k))districts.set(k,[]);districts.get(k).push(b);
    }
  }
  if(districts.get(sector(x,z))?.some(b=>Math.abs(x-b.x)<b.w&&Math.abs(z-b.z)<b.d&&under(b.asset,-b.side*(z-b.z),b.side*(x-b.x))))return true;
  const q=qingyangPlot,inn=winePlot,old=formerWinePlot,fair=templeFairPlot;
  if(Math.abs(x-q.x)<=q.halfWidth&&Math.abs(z-q.z)<=q.halfDepth)return under('qingyang',x-q.x,z-q.z);
  if(Math.abs(x)<23&&Math.abs(z+200)<33)return false;
  const {u,v}=estateLocal(x,z);
  function roofAt(px,pz){const c=Math.floor((px+225)*2),r=Math.floor((pz+245)*2),i=r*900+c;return c>=0&&r>=0&&c<900&&r<1640&&!!(roof[i>>3]&(1<<(i&7)));}
  if(Math.abs(u)<15&&Math.abs(v)<18)return roofAt(161.2+2*u,-111.8+2*v);
  if(Math.abs(x-161.2)<29&&Math.abs(z+111.8)<35)return false;
  for(const b of bedroomPlots){
   if(Math.abs(x-b.x)<9.1&&Math.abs(z-b.z)<6.5)return roofAt(b.oldX+x-b.x,b.oldZ+z-b.z);
   if(Math.abs(x-b.oldX)<9&&Math.abs(z-b.oldZ)<6.5)return false;
  }
  if(fairStalls.some(([sx,sz])=>Math.abs(x-sx)<4.2&&Math.abs(z-sz)<2.6))return true;
  if(Math.abs(x-old.x)<=old.halfWidth&&Math.abs(z-old.z)<=old.halfDepth)return false;
  if(Math.abs(x-inn.x)<=inn.halfWidth&&Math.abs(z-inn.z)<=inn.halfDepth){x+=old.x-inn.x;z+=old.z-inn.z;}
  else if(Math.abs(x-fair.x)<34&&Math.abs(z-fair.z)<9){
   if(Math.abs(x-fair.x)<10.4&&Math.abs(z-fair.z)<7.6)return true;
   return false;
  }
  const c=Math.floor((x+225)*2),r=Math.floor((z+245)*2),i=r*900+c;
  return c>=0&&r>=0&&c<900&&r<1640&&!!(roof[i>>3]&(1<<(i&7)));
 }
 // Shade upward-facing stone and roof surfaces throughout the outdoor districts.
 const snowCover={value:0},exterior=new Set();
 scene.traverse(o=>{
  if(!o.isMesh||o.isSkinnedMesh||o.parent?.isBone)return;
  o.geometry.computeBoundingBox();const size=o.geometry.boundingBox.getSize(new T.Vector3());
  if(Math.max(size.x,size.z)<3)return;
  for(const m of Array.isArray(o.material)?o.material:[o.material]){
   if(!m.isMeshStandardMaterial||m.transparent||m.alphaTest>.1||exterior.has(m))continue;
   exterior.add(m);const old=m.onBeforeCompile,cacheKey=m.customProgramCacheKey();
   m.onBeforeCompile=function(shader,renderer){old.call(this,shader,renderer);shader.uniforms.seasonalSnow=snowCover;
    shader.fragmentShader='uniform float seasonalSnow;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nfloat snowFacing = dot(normal, normalize(mat3(viewMatrix)*vec3(0.,1.,0.))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.69,.77)*(.64+.36*sqrt(clamp(dot(diffuseColor.rgb,vec3(.3,.59,.11))*4.,0.,1.))),seasonalSnow*smoothstep(.48,.93,snowFacing));');
   };
   m.customProgramCacheKey=()=>cacheKey+'-season57';m.needsUpdate=true;
  }
 });
 const system={wet:false,covered};city.weather=system;
 const button=document.querySelector('#climate'),panel=document.querySelector('#weather-panel'),season=document.querySelector('#season'),weather=document.querySelector('#weather'),cycle=document.querySelector('#season-cycle');
 const period=panel.querySelector('#period'),caption=button.querySelector('span');
 const [illuminate,mountains]=await Promise.all([installNightLamps(scene,city,portals),installMountains(scene)]);
 const market=await installNightMarket(scene,city);
 button.onclick=()=>{if(!panel.open)panel.showModal();};
 const stops={dawn:.025,day:.42,dusk:.825,night:.92};
 const periodAt=t=>t<.05?'dawn':t<.80?'day':t<.85?'dusk':'night';
 const smooth=T.MathUtils.smoothstep;
 const nightAt=t=>1-smooth(t,0,.05)+smooth(t,.80,.85);
 const daylight=new T.Color('#fff1d2'),twilight=new T.Color('#ffac77'),moon=new T.Color('#c0d2f7');
 const skyDay=hemi.color.clone(),skyNight=new T.Color('#bbcdef');
 const dayFog=new T.Color('#bbdff4'),wetFog=new T.Color('#a6b7c6'),eveningFog=new T.Color('#c69e90'),nightFog=new T.Color('#26344b');
 let phase=stops.day,desired=phase,dayCount=0,night=0,previousPeriod='',wetBlend=0;
 let elapsed=0,seasonIndex=0,kind='晴',summary='';
 const initialRoof=city.M.roof.color.clone(),basePave=city.M.pave.color.clone();
 function apply(s,k){
  snowCover.value=s===3?(k==="雪"?.61:.32):0;seasonIndex=s;kind=k;system.wet=k!=='晴';summary=seasons[s]+' · '+k;season.selectedIndex=s;weather.value=k;caption.textContent=summary;button.setAttribute('aria-label','四时天候，'+summary);
  city.M.leaf.color.setHex(foliage[s]);city.M.dirt.color.setHex(ground[s]);
  city.M.roof.color.copy(initialRoof).lerp(new T.Color(0xe3ebf2),s===3?.55:0);
  city.M.pave.color.copy(basePave).lerp(new T.Color(s===3?0xdfe5e7:0x655e51),s===3?.47:k==='雨'?.3:0);city.M.pave.roughness=k==='雨'?.45:.94;
 }
 function manual(){if(cycle.checked)desired=phase;cycle.checked=false;apply(season.selectedIndex,weather.value);}
 season.onchange=manual;weather.onchange=manual;
 period.onchange=()=>{cycle.checked=false;desired=stops[period.value];previousPeriod='';};
 cycle.onchange=()=>{desired=phase;dayCount=seasonIndex*4;previousPeriod='';if(cycle.checked)apply(seasonIndex,forecasts[seasonIndex][dayCount%forecasts[seasonIndex].length]);};
 const count=560,points=new Float32Array(count*3),lines=new Float32Array(count*6),seeds=[];
 for(let i=0;i<count;i++)seeds.push([Math.random()*26,Math.random()*13,Math.random()*26]);
 const make=(array,material,Type)=>{const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(array,3).setUsage(T.DynamicDrawUsage));const o=new Type(geometry,material);o.frustumCulled=false;scene.add(o);return o;};
 const rain=make(lines,new T.LineBasicMaterial({color:0xc8deee,transparent:true,opacity:.49,depthWrite:false}),T.LineSegments);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=32;const ctx=canvas.getContext('2d'),dot=ctx.createRadialGradient(16,16,0,16,16,16);dot.addColorStop(0,'#fff');dot.addColorStop(.65,'#fff');dot.addColorStop(1,'transparent');ctx.fillStyle=dot;ctx.fillRect(0,0,32,32);
 const flakes=make(points,new T.PointsMaterial({size:.075,map:new T.CanvasTexture(canvas),transparent:true,opacity:.9,depthWrite:false}),T.Points);
 const mod=(x,d)=>((x%d)+d)%d;
 apply(0,'晴');
 return {get label(){return summary;},get night(){return night>.56;},get nightAmount(){return night;},update(dt,p,indoor){
  elapsed+=dt;
  if(cycle.checked){
   const next=phase+dt/1200,days=Math.floor(next);phase=next%1;desired=phase;
   if(days){dayCount+=days;const s=Math.floor(dayCount/4)%4;apply(s,forecasts[s][dayCount%forecasts[s].length]);}
   const current=periodAt(phase);
   if(previousPeriod!==current){period.value=current;previousPeriod=current;}
  }else{
   const gap=((desired-phase+1.5)%1)-.5;
   phase=(phase+Math.sign(gap)*Math.min(Math.abs(gap),dt*.105)+1)%1;
  }
  night=nightAt(phase);
  const twilightWeight=4*night*(1-night);
  wetBlend=T.MathUtils.damp(wetBlend,system.wet?1:0,1.15,dt);
  sun.color.copy(daylight).lerp(twilight,twilightWeight).lerp(moon,night*night);
  sun.intensity=(2.7-2.47*night)*(1-.53*wetBlend);
  hemi.color.copy(skyDay).lerp(skyNight,night);
  // Broad moonlight keeps the paving readable between warm street lanterns.
  const court=city.courtyard;
  const south=indoor||!court?0:smooth(p.z,249,285)*(1-smooth(Math.abs(p.x),court.half-14,court.half+8))*
   (1-smooth(p.z,court.centerZ+court.half-10,court.centerZ+court.half+10));
  hemi.intensity=(2-.98*night+.42*south*night)*(1-.19*wetBlend);
  scene.environmentIntensity=(.38-.209*night)*(1-.15*wetBlend);
  scene.backgroundBlurriness=.17*wetBlend;scene.backgroundRotation.y=elapsed*.0019;
  scene.backgroundIntensity=(1-.974*night)*(1-.42*wetBlend);
  scene.fog.color.copy(dayFog).lerp(wetFog,wetBlend).lerp(eveningFog,.72*twilightWeight).lerp(nightFog,night);
  city.redLantern.emissiveIntensity=.25+2.6*night;
  mountains(seasonIndex,kind,night,wetBlend,dt);
  illuminate(night,p,indoor,dt);
  system.marketGlow=night;market(night,p,indoor,elapsed,wetBlend,dt);
  rain.visible=!indoor&&kind==='雨';flakes.visible=!indoor&&kind==='雪';
  if(!rain.visible&&!flakes.visible)return;
  const snow=flakes.visible,geom=(snow?flakes:rain).geometry,arr=snow?points:lines;
  for(let i=0;i<count;i++){
   const [a,b,c]=seeds[i],h=mod(b-elapsed*(snow?1.15:11.7)-p.y,13)+p.y-.9;
   const x=mod(a+elapsed*(snow?.32:1.1)+(snow?Math.sin(elapsed+c)*.38:0)-p.x,26)+p.x-13,z=mod(c-p.z,26)+p.z-13;
   if(covered(x,z)){const j=i*(snow?3:6);arr.fill(0,j,j+(snow?3:6));continue;}
   if(snow)points.set([x,h,z],3*i);else lines.set([x,h,z,x-.035,h+.42,z],6*i);
  }
  geom.attributes.position.needsUpdate=true;
 }};
}
