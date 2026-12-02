import * as T from 'three';

const up=new T.Vector3(0,1,0);
const standard=(color,roughness=.82)=>new T.MeshStandardMaterial({color,roughness});
const v=(x,y,z)=>new T.Vector3(x,y,z);
function instance(geometry,material,transforms,parent){
 if(!transforms.length)return;
 const mesh=new T.InstancedMesh(geometry,material,transforms.length);
 transforms.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.receiveShadow=true;parent.add(mesh);
}
function shape(p,x=1,y=x,z=x){
 return new T.Matrix4().compose(p,new T.Quaternion(),v(x,y,z));
}
function rod(a,b,r){
 const delta=b.clone().sub(a);
 return new T.Matrix4().compose(a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(up,delta.clone().normalize()),v(r,delta.length(),r));
}
function bloom(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
 const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,0,32,32,32);
 for(const [at,alpha] of [[0,.52],[.2,.28],[.54,.085],[1,0]])gradient.addColorStop(at,'rgba(255,210,144,'+alpha+')');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(canvas);
}

// The shop atlases pack brick, tassels and lantern silk together. Follow only silk triangles
// to locate each original fixture after the building has been scaled, rotated or batched.
function shadeCenters(geometry,code,materialIndex){
 const uv=geometry.attributes.uv,pos=geometry.attributes.position,index=geometry.index;
 if(!uv||!pos)return [];
 const bounds=code==='0345'?[98,187,263,302]:[463,504,293,337];
 const groups=materialIndex===null?[{start:0,count:index?.count??pos.count}]:geometry.groups.filter(g=>g.materialIndex===materialIndex);
 const parent=new Map(),coords=new Map();
 function root(k){while(parent.get(k)!==k){parent.set(k,parent.get(parent.get(k)));k=parent.get(k);}return k;}
 function vertex(i){
  const point=new T.Vector3().fromBufferAttribute(pos,i),key=point.toArray().map(x=>Math.round(x*10000)).join(',');
  if(!parent.has(key)){parent.set(key,key);coords.set(key,point);}
  return key;
 }
 for(const {start,count} of groups)for(let i=start;i<start+count;i+=3){
  const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
  const u=(uv.getX(a)+uv.getX(b)+uv.getX(c))*512/3,v=(uv.getY(a)+uv.getY(b)+uv.getY(c))*512/3;
  if(u<bounds[0]||u>bounds[1]||v<bounds[2]||v>bounds[3])continue;
  const first=root(vertex(a));parent.set(root(vertex(b)),first);parent.set(root(vertex(c)),first);
 }
 const shells=new Map();
 for(const [key,p] of coords){const id=root(key);if(!shells.has(id))shells.set(id,new T.Box3());shells.get(id).expandByPoint(p);}
 return [...shells.values()].map(box=>box.getCenter(new T.Vector3()));
}

export async function installNightMarket(scene,city){
 const loader=new T.TextureLoader();
 const [silk,paper,steamMap,plum]=await Promise.all(['festival60','window60','steam60','plum-silk75'].map(name=>loader.loadAsync('assets/'+name+'.webp')));
 plum.wrapS=T.RepeatWrapping;plum.repeat.x=3;
 for(const texture of [silk,paper,steamMap,plum])texture.colorSpace=T.SRGBColorSpace;
 silk.wrapS=paper.wrapS=paper.wrapT=T.RepeatWrapping;
 const windows=new Set([city.M.glass]);
 city.M.glass.emissiveMap=paper;
 const masks=await Promise.all(['0340','0327','0339','0338','0342','0345','0344','0515','0461','0333'].map(async code=>{
  const shade=code==='0345'||code==='0342';
  const tex=await loader.loadAsync(shade?'assets/facade-'+code+'-77.webp':'assets/window-'+code+'-60.webp');tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;return [code,tex];
 }));
 const byCode=new Map(masks);
 const shadeCache=new WeakMap(),doorLights=[],cells=new Map();
 scene.updateMatrixWorld(true);
 function addDoor(p){
  // Adjacent silk panels occasionally have separate UV seams. Share their light.
  const ix=Math.floor(p.x),iz=Math.floor(p.z);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)
   if(cells.get((ix+dx)+','+(iz+dz))?.some(other=>p.distanceToSquared(other)<.34*.34))return;
  const key=ix+','+iz;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(p);
  doorLights.push({p,power:24,color:0xffad7e,door:true});
 }
 scene.traverse(obj=>{
  if(!obj.isMesh)return;
  const multi=Array.isArray(obj.material);
  (multi?obj.material:[obj.material]).forEach((m,slot)=>{
   const code=m.name.match(/nt_r(\d{4})/i)?.[1],tex=byCode.get(code);
   if(!tex||!m.isMeshStandardMaterial||!m.map)return;
   m.emissiveMap=tex;windows.add(m);
   if(code!=='0345'&&code!=='0342')return;
   const geometry=obj.geometry,key=code+':'+slot;
   if(!shadeCache.has(geometry))shadeCache.set(geometry,new Map());
   const cache=shadeCache.get(geometry);
   if(!cache.has(key))cache.set(key,shadeCenters(geometry,code,multi?slot:null));
   const local=cache.get(key),world=new T.Matrix4();
   for(let i=0;i<(obj.isInstancedMesh?obj.count:1);i++){
    if(obj.isInstancedMesh){obj.getMatrixAt(i,world);world.premultiply(obj.matrixWorld);}else world.copy(obj.matrixWorld);
    for(const center of local)addDoor(center.clone().applyMatrix4(world));
   }
  });
 });
 windows.forEach(m=>{m.emissive.set(0xffe9cb);m.emissiveIntensity=0;m.needsUpdate=true;});
 const group=new T.Group();group.name='夜市灯棚与蒸食';scene.add(group);
 const poles=[],ropes=[],brass=[],tassels=[],red=[],gold=[],lightsAt=[...doorLights],glints=[];
 const wood=standard(0x725131),cord=standard(0x493323),bronze=standard(0xbd904b,.55);
 const redSilk=new T.MeshStandardMaterial({map:silk,emissiveMap:silk,emissive:0xffcaa6,roughness:.84});
 const goldSilk=new T.MeshStandardMaterial({map:plum,emissiveMap:plum,emissive:0xffe4bc,roughness:.87});
 for(const {p} of doorLights)glints.push(p.x,p.y,p.z);
 for(const lamp of city.festivalLights){
  glints.push(lamp.p.x,lamp.p.y,lamp.p.z);
  if(lamp.power)lightsAt.push(lamp);
 }
 const street=scene.getObjectByName('京城街灯').userData;
 const posts=street.layout.filter(site=>site.name==='市街路肩').flatMap(site=>street.anchors.slice(site.start,site.start+site.count));
 const selected=new Map();
 function tip(post){
  if(selected.has(post))return selected.get(post);
  const offset=Math.sign(post.x)*.30,top=post.clone().add(v(offset,5.75,0));
  poles.push(rod(post.clone().add(v(offset,2.06,0)),top,.047));
  for(const h of [2.1,2.22])brass.push(rod(post.clone().add(v(0,h,0)),post.clone().add(v(offset,h,0)),.034));
  selected.set(post,top);return top;
 }
 const spans=[];
 function lantern(point,amber,size){
  const sx=.35*size,sy=(amber?.43:.39)*size;
  (amber?gold:red).push(shape(point,sx,sy,sx));
  for(const direction of [-1,1]){
   brass.push(shape(point.clone().add(v(0,direction*sy*.94,0)),sx*.54,.05*size,sx*.54));
  }
  tassels.push(shape(point.clone().add(v(0,-sy-.12*size,0)),.026*size,.22*size,.026*size));
  glints.push(point.x,point.y,point.z);
 }
 // Strings follow each frontage. Gates and junctions keep clear sky over the riding lane.
 for(const side of [-1,1]){
  const edge=posts.filter(p=>Math.sign(p.x)===side).sort((a,b)=>a.z-b.z);
  for(let j=1;j<edge.length;j++){
   const a=edge[j-1],b=edge[j];
   if(b.z-a.z>26||b.z-a.z<7)continue;
   const steps=Math.ceil(a.distanceTo(b));let clear=true;
   for(let i=0;i<=steps;i++){
    const p=a.clone().lerp(b,i/steps);
    if(city.streetOverlaps(p.x,p.z,.65,.65)||city.weather.covered(p.x,p.z)||city.groundAt(p.x,p.z)>a.y+1){clear=false;break;}
   }
   if(!clear)continue;
   const start=tip(a),end=tip(b),length=start.distanceTo(end),n=Math.max(3,Math.floor(length/2.45));
   const curve=t=>{const p=start.clone().lerp(end,t);p.y-=.62*4*t*(1-t);return p;};
   for(let i=1;i<=14;i++)ropes.push(rod(curve((i-1)/14),curve(i/14),.018));
   for(let i=0;i<n;i++){
    const p=curve((i+.5)/n),drop=.16+.075*(i%2),center=p.clone().add(v(0,-drop-.38,0));
    ropes.push(rod(p,center,.015));lantern(center,(i+spans.length)%3===1,.89+.12*(i%2));
    if(i===Math.floor(n/2))lightsAt.push({p:center,power:74,color:0xffb27a});
   }
   spans.push(a.z);
  }
 }
 const cylinder=new T.CylinderGeometry(1,1,1,8),orb=new T.LatheGeometry([[.38,-1],[.76,-.82],[.96,-.46],[1,.03],[.96,.47],[.75,.83],[.38,1]].map(([x,y])=>new T.Vector2(x,y)),20);
 function buildLanterns(parent){
  instance(cylinder,wood,poles,parent);instance(cylinder,cord,ropes,parent);instance(cylinder,bronze,brass,parent);
  instance(cylinder,standard(0x9c3527),tassels,parent);instance(orb,redSilk,red,parent);instance(orb,goldSilk,gold,parent);
  const positions=new T.Float32BufferAttribute(glints,3),g=new T.BufferGeometry();g.setAttribute('position',positions);
  const material=new T.PointsMaterial({map:glow,size:2.15,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0});
  parent.add(new T.Points(g,material));halos.push(material);
  for(const array of [poles,ropes,brass,tassels,red,gold,glints])array.length=0;
 }
 const glow=bloom(),halos=[];buildLanterns(group);
 const ray=new T.Raycaster(),down=v(0,-1,0);
 function findCounter(b){
  const y=city.groundAt(b.x,b.z),obj=b.stall;
  obj.updateWorldMatrix(true,true);ray.far=.97;
  // Probe four corners as well so the whole steamer sits on one level surface.
  function top(x,z){
   ray.set(v(x,y+1.5,z),down);
   return ray.intersectObject(obj,true).find(hit=>hit.face&&hit.normal?.clone().transformDirection(hit.object.matrixWorld).y>.88)?.point.y;
  }
  for(const u of [.36,.60,.09,-.22,-.54])for(const t of [0,.28,-.3,.53,-.55]){
   const x=b.x+b.side*u*b.w,z=b.z+b.d*t,h=top(x,z);
   if(h===undefined)continue;
   if([[-.20,-.17],[.20,-.17],[-.20,.17],[.20,.17]].every(([dx,dz])=>Math.abs(top(x+dx,z+dz)-h)<.045))return v(x,h,z);
  }
 }
 const bamboo=standard(0xbb7c40),dumpling=standard(0xf4dfb6),steamers=[],steamSprites=[];
 const steamMaterial=new T.SpriteMaterial({map:steamMap,transparent:true,depthWrite:false,color:0xffeee2,opacity:.45});
 function dressStalls(stalls){
  const baskets=[],bands=[],food=[];
  for(const [i,b] of stalls.entries()){
   const p=findCounter(b);if(!p)continue;
   // Clamp a small lantern to the sampled counter, inside its rim and clear of the street.
   const base=p.clone().add(v(-b.side*.20,0,.17)),top=base.clone().add(v(0,.94,0)),hook=top.clone().add(v(b.side*.24,0,0));
   poles.push(rod(base,top,.023));brass.push(rod(top,hook,.018));
   const center=hook.clone().add(v(0,-.25,0));ropes.push(rod(hook,center,.009));lantern(center,i%4===0,.48);
   lightsAt.push({p:center,power:18,color:0xffc593});
   if(b.asset==='booth-a')continue;
   // Existing tall cookware can be above the sampled worktop. Steam from its lid.
   ray.set(p.clone().add(v(0,.82,0)),down);ray.far=.8;
   const pot=ray.intersectObject(b.stall,true)[0];
   if(pot&&pot.point.y>p.y+.12){steamers.push(pot.point.clone());continue;}
   baskets.push(shape(p.clone().add(v(0,.09,0)),.24,.18,.24));
   for(const h of [.035,.142,.18])bands.push(shape(p.clone().add(v(0,h,0)),.247,.018,.247));
   for(let j=0;j<5;j++){const angle=j*2*Math.PI/5;food.push(shape(p.clone().add(v(.13*Math.sin(angle),.197,.13*Math.cos(angle))),.060,.054,.060));}
   steamers.push(p.clone().add(v(0,.23,0)));
  }
  buildLanterns(group);
  instance(new T.CylinderGeometry(1,1,1,20),bamboo,baskets,group);
  instance(new T.CylinderGeometry(1,1,1,20),standard(0x815732),bands,group);
  instance(new T.SphereGeometry(1,10,7),dumpling,food,group);
  group.userData.stalls=stalls.length;group.userData.steamers=steamers.length;group.userData.steamPoint=steamers[0]?.toArray();
 }
 const pool=Array.from({length:4},()=>{const l=new T.PointLight(0xffbb86,0,16,2);group.add(l);return {l,source:null};});
 for(let i=0;i<12;i++){const s=new T.Sprite(steamMaterial.clone());s.visible=false;group.add(s);steamSprites.push(s);}
 group.userData.doorLanterns=doorLights.length;group.userData.spans=spans.length;group.userData.windowMaterials=windows.size;
 let prepared=false,cell='',active=[],hot=[];
 return function update(night,p,inside,time,wet,dt){
  group.visible=!inside;
  for(const m of windows)m.emissiveIntensity=night*2.05;
  redSilk.emissiveIntensity=.035+night*1.91;goldSilk.emissiveIntensity=.02+night*1.54;
  if(inside)return;
  if(!prepared&&city.marketCover?.length){dressStalls(city.marketCover);prepared=true;cell='';}
  for(const h of halos)h.opacity=night*.30;
  const key=Math.floor(p.x/3)+','+Math.floor(p.z/3);
  if(key!==cell){
   cell=key;
   active=[];
   const nearby=lightsAt.filter(a=>a.p.distanceToSquared(p)<400).sort((a,b)=>a.p.distanceToSquared(p)-b.p.distanceToSquared(p));
   for(const a of nearby){
    if(a.door&&active.some(b=>b.door&&a.p.distanceToSquared(b.p)<5.76))continue;
    active.push(a);if(active.length===pool.length)break;
   }
   hot=steamers.filter(a=>a.distanceToSquared(p)<480).sort((a,b)=>a.distanceToSquared(p)-b.distanceToSquared(p)).slice(0,4);
  }
  for(const slot of pool){
   if(slot.source&&!active.includes(slot.source)){
    slot.l.intensity=T.MathUtils.damp(slot.l.intensity,0,7,dt);
    if(slot.l.intensity<.2)slot.source=null;
   }
   if(!slot.source){
    slot.source=active.find(a=>!pool.some(s=>s.source===a));
    if(slot.source){slot.l.position.copy(slot.source.p);slot.l.color.set(slot.source.color);}
   }
   if(slot.source&&active.includes(slot.source)){
    const a=slot.source,target=night*a.power*(1-T.MathUtils.smoothstep(a.p.distanceTo(p),11,19));
    slot.l.intensity=T.MathUtils.damp(slot.l.intensity,target,5,dt);
   }
  }
  steamSprites.forEach((s,i)=>{
   const origin=hot[Math.floor(i/3)];s.visible=!!origin;if(!origin)return;
   const f=(time*.43+i/3+origin.z*.073)%1,t=f<0?f+1:f;
   s.position.copy(origin);s.position.y+=.08+t*.78;s.position.x+=t*(.13+wet*.10)+Math.sin(time*.9+i)*t*.066;
   s.scale.set(.29+.46*t,.35+.70*t,1);
   s.material.opacity=Math.sin(t*Math.PI)*(.24+.24*night)*(1-.24*wet);
  });
 };
}
