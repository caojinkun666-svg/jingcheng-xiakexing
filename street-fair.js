import * as T from 'three';
import {loadActor} from './actor-v3.js?v=44';
import {inPalacePrecinct} from './imperial-layout.js?v=81';
import {GLTFLoader} from './vendor/GLTFLoader.js';

const base='assets/fair/';
const stageScale=2;
const linkStage={x:-64,z:202};
const fairVenue={name:'会街戏棚',x:linkStage.x,z:linkStage.z,w:15*stageScale,d:8*stageScale,
 entry:new T.Vector3(linkStage.x,0,linkStage.z+19),desc:'新旧城之间的街后戏棚。台上轮番唱做，台前留有观戏的空场。'};

let library;
function loadFair(){
 if(!library){
  const loader=new GLTFLoader();
  const collision=fetch(base+'stall-collision50.json').then(r=>{
   if(!r.ok)throw Error('摊位碰撞数据未载入');
   return r.json();
  });
  library=Promise.all([loader.loadAsync(base+'stall.glb?v=44'),loader.loadAsync(base+'show.glb'),loader.loadAsync('assets/tent46.glb'),fetch(base+'playhouse-floor.bin').then(r=>{
   if(!r.ok)throw Error('戏棚台面未载入');return r.arrayBuffer();
  }),fetch(base+'street-clearance.bin').then(r=>{if(!r.ok)throw Error('街区占地数据未载入');return r.arrayBuffer();}),collision]).then(([stall,show,tent,field,survey,collisionData])=>{
   const models=new Map();
   for(const asset of [stall,show])for(const model of asset.scene.children){
    model.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;
     if(asset===stall)for(const material of Array.isArray(m.material)?m.material:[m.material]){
      if(material.map)material.map.anisotropy=4;
     }}});
    const box=new T.Box3().setFromObject(model,true);
    models.set(model.name,{model,size:box.getSize(new T.Vector3())});
   }
   const canopy=tent.scene;
   canopy.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;if(o.material.map)o.material.map.anisotropy=4;}});
   canopy.name='booth-c';models.set('booth-c',{model:canopy,size:new T.Box3().setFromObject(canopy,true).getSize(new T.Vector3())});
   const deck=new Int16Array(field);
   if(deck.length!==127*71)throw Error('戏棚台面数据异常');
   const roofs=new Uint8Array(survey);
   if(roofs.length!==184500)throw Error('街区占地尺寸异常');
   for(const profile of Object.values(collisionData.profiles)){
    profile.bits=Uint8Array.from(atob(profile.bits),v=>v.charCodeAt(0));
    if(profile.bits.length!==Math.ceil(profile.cols*profile.rows*profile.levels/8))throw Error('摊位碰撞尺寸异常');
   }
   return {models,deck,roofs,collisionData};
  }).catch(e=>{library=null;throw e;});
 }
 return library;
}
function bindStage(scene,space,assets){
 const {x,z}=linkStage,y=space.groundAt(x,z);
 const stage=assets.models.get('playhouse').model.clone();stage.scale.setScalar(stageScale);stage.position.set(x,y,z);scene.add(stage);
 // The closed plinth sits behind the source apron. Both original side staircases stay clear.
 const baseGeo=new T.Mesh(new T.BoxGeometry(10.3,.91,5.8),space.M.wood);
 baseGeo.position.set(0,.45,0);baseGeo.receiveShadow=true;stage.add(baseGeo);
 const previousGround=space.groundAt,previousBlocked=space.blocked,previousStep=space.canStep;
 // Keep a human-sized stair flight alongside the enlarged apron.
 const stairX=-7.15,stairBack=7.46,tread=.32,steps=11,rise=1.98/steps,stairWidth=1.50;
 const stairs=new T.Group();stairs.scale.setScalar(1/stageScale);stage.add(stairs);
 for(let i=0;i<steps;i++){
  const h=(steps-i)*rise,step=new T.Mesh(new T.BoxGeometry(stairWidth,h,tread),space.M.wood);
  step.position.set(stairX,h/2,stairBack+(i+.5)*tread);step.receiveShadow=step.castShadow=true;stairs.add(step);
 }
 function deck(px,pz){
  const treadIndex=Math.floor((pz-z-stairBack)/tread);
  if(Math.abs(px-x-stairX)<=stairWidth/2 && treadIndex>=0 && treadIndex<steps)return (steps-treadIndex)*rise*100/stageScale;
  const col=Math.round(((px-x)/stageScale+7.6)/.12),row=Math.round(((pz-z)/stageScale+4.2)/.12);
  return col>=0&&col<127&&row>=0&&row<71?assets.deck[row*127+col]:0;
 }
 space.groundAt=(px,pz,from)=>{const level=deck(px,pz);return level>0?Math.max(y+stageScale*level/100,previousGround(px,pz,from)):previousGround(px,pz,from);};
 space.blocked=(px,pz,jump)=>deck(px,pz)<0||previousBlocked(px,pz,jump);
 space.canStep=(ax,az,bx,bz,from)=>{
  if((deck(ax,az)>0||deck(bx,bz)>0)&&Math.abs(space.groundAt(bx,bz,from)-from)>.34)return false;
  return previousStep?.(ax,az,bx,bz,from)!==false;
 };
 return stage;
}

// World metres. Each proposal is checked against the loaded floor, buildings, horses and residents.
const sites=[
 ['旧城灯市',-8,91,'booth-a',1],['旧城灯市',9,122,'booth-b',-1],['西市',-31,119,'booth-d',1],
 ['东市',36,61,'booth-c',-1],['宅院街',148,-46,'booth-a',1],['湖畔',-144,-34,'booth-d',1],
 ['宫城',-26,-42,'booth-b',1],['天坛街',93,-112,'booth-a',-1],
 ['会街',-9,177,'booth-b',1],['会街',10,198,'booth-a',-1],['会街戏棚',-48,216,'booth-d',-1],
 ['会街',-9,221,'booth-c',1],['新城门市',-9,301,'booth-d',1],['新城南街',11,347,'booth-b',-1],
 ['新城东市',43,394,'booth-a',-1],['新城西市',-43,381,'booth-c',1],['新城南街',-9,430,'booth-a',1],
 ['新城北巷',60,472,'booth-d',-1],
 ['西市',-94,126,'booth-b',1],['旧城东市',74,110,'booth-a',-1],['旧城东巷',106,60,'booth-b',-1],
 ['宅院街',170,-68,'booth-c',-1],['宅院南街',145,14,'booth-b',1],
 ['湖畔南街',-120,-25,'booth-c',-1],['宫城东街',79,-18,'booth-b',-1],['庙市',78,-136,'booth-d',1],
 ['会街南口',26,168,'booth-b',-1],['会街北口',30,232,'booth-c',-1],['会街戏棚',-84,221,'booth-b',1],
 ['新城南市',-58,310,'booth-c',1],['新城东街',82,312,'booth-d',-1],['新城西街',-85,389,'booth-a',1],
 ['新城东街',86,391,'booth-b',-1],['新城北街',-65,469,'booth-b',1],['新城门市',15,497,'booth-c',-1]
];
const guestFacing=[-1.55,-.56,-.32,-.6,-.9,1.3,0,.2,.05,0,-.45,0,0,1.57,0];
function distanceToSegment(x,z,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],u=T.MathUtils.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
 return Math.hypot(x-a[0]-u*dx,z-a[1]-u*dz);
}
function findSpot(x,z,accept,limit,step){
 if(accept(x,z))return [x,z];
 for(let r=step;r<=limit;r+=step){
  const samples=Math.ceil(2*Math.PI*r/step);
  for(let i=0;i<samples;i++){
   const a=i*2*Math.PI/samples,px=x+r*Math.cos(a),pz=z+r*Math.sin(a);
   if(accept(px,pz))return [px,pz];
  }
 }
 throw Error('附近没有合适的落脚点 '+x+', '+z);
}
export {fairVenue};
export async function addFair(scene,space,npcs,parkedHorse){
 const assets=await loadFair(),decor=[],boxes=[],added=[],children=[];
 const stage=bindStage(scene,space,assets);
 const previousBlocked=space.blocked;
 const {profiles,cell,layer}=assets.collisionData;
 function hitsStall(b,x,z,h){
  const dx=x-b.x,dz=z-b.z;
  if(Math.abs(dx)>b.w+.25||Math.abs(dz)>b.d+.25)return false;
  const p=b.profile;
  const col=Math.floor((-b.side*dz-p.x0)/cell),row=Math.floor((b.side*dx-p.z0)/cell);
  if(col<0||col>=p.cols||row<0||row>=p.rows)return false;
  const feet=space.groundAt(x,z)+h-b.y;
  const low=Math.max(0,Math.floor((feet+.14)/layer));
  const high=Math.min(p.levels-1,Math.floor((feet+1.72)/layer));
  for(let k=low;k<=high;k++){
   const i=(k*p.rows+row)*p.cols+col;
   if(p.bits[i>>3]&(1<<(i&7)))return true;
  }
  return false;
 }
 space.blocked=(x,z,h=0)=>previousBlocked(x,z,h)||boxes.some(b=>hitsStall(b,x,z,h));
 const flat=(x,z,w,d,checkRoof=true)=>{
  const y=space.groundAt(x,z);
  if(checkRoof){
   const left=Math.floor((x-w+225)*2),right=Math.floor((x+w+225)*2),back=Math.floor((z-d+245)*2),front=Math.floor((z+d+245)*2);
   if(left<0||right>=900||back<0||front>=1640)return false;
   for(let row=back;row<=front;row++)for(let col=left;col<=right;col++){
    const bit=row*900+col;if(assets.roofs[bit>>3]&(1<<(bit&7)))return false;
   }
  }
  for(const u of [-1,0,1])for(const v of [-1,0,1]){
   const px=x+u*w,pz=z+v*d;
   if(space.blocked(px,pz)||parkedHorse?.(px,pz,y)||Math.abs(space.groundAt(px,pz,y)-y)>.19)return false;
  }
  return true;
 };
 const peopleNear=(x,z,clearance)=>npcs.some(n=>{
  const p=n.actor.root.position;return Math.abs(p.y-space.groundAt(x,z))<1.5&&Math.hypot(p.x-x,p.z-z)<clearance;
 });
 function person(name,role,asset,x,y,z,heading,phase,fixed,animation){
  const src=assets.models.get(asset),body=src.model.clone(),root=new T.Group(),poses=[];
  root.add(body);scene.add(root);root.position.set(x,y,z);root.rotation.y=heading;
  body.traverse(m=>{if(m.morphTargetDictionary)poses.push(m);});
  function update(dt,speed,time){
   const t=time+phase;
   for(const m of poses){
    const k=animation==='play'?1:animation==='sell'?.19+.39*(space.weather?.marketGlow??0):.19,turn=m.morphTargetDictionary.Turn,gesture=m.morphTargetDictionary.Gesture;
    if(turn!==undefined)m.morphTargetInfluences[turn]=k*(.50+.48*Math.sin(t*.88));
    if(gesture!==undefined)m.morphTargetInfluences[gesture]=k*(.5+.5*Math.sin(t*1.47+.55*Math.sin(t*.47)));
   }
   if(animation==='play')body.rotation.y=.12*Math.sin(t*.72);
   if(!fixed||speed>0)root.position.y=space.groundAt(root.position.x,root.position.z,root.position.y);
  }
  const actor={root,model:body,visual:body,bones:{},rigged:false,update,getState:()=>({clip:animation==='play'?'表演':role})};
  const id='fair-'+added.length;
  const n={id,name,role,district:'fair',extra:true,fairFixed:fixed,actor,height:src.size.y};
  update(0,0,0);npcs.push(n);added.push(n);return n;
 }
 for(const [district,cx,cz,asset,side] of sites){
  if(inPalacePrecinct(cx,cz))continue;
  const {size,model}=assets.models.get(asset);
  const profile=profiles[asset],scale=profile.scale;
  const w=scale*size.z/2,d=scale*size.x/2;
  const spot=findSpot(cx,cz,(x,z)=>{
   if(inPalacePrecinct(x,z,w,d))return false;
   if(cz>153&&cz<251&&Math.abs(x)<7+w)return false;
   if(Math.abs(cx)<16&&(cz>275||cz>80&&cz<150)&&Math.abs(x)<4.1+w)return false;
   if(Math.abs(x-linkStage.x)<16+w&&Math.abs(z-linkStage.z-3)<15+d)return false;
   if(boxes.some(b=>Math.abs(x-b.x)<b.w+w+.8&&Math.abs(z-b.z)<b.d+d+.8))return false;
   if(space.groundAt(x,z)>.65)return false;
   if(!flat(x,z,w+.35,d+.35)||peopleNear(x,z,Math.hypot(w,d)+.7))return false;
   return !npcs.some(n=>n.path&&distanceToSegment(x,z,...n.path)<Math.hypot(w,d)+.5);
  },24,1);
  const [x,z]=spot,obj=model.clone(),y=space.groundAt(x,z);obj.scale.setScalar(scale);obj.position.set(x,y,z);obj.rotation.y=side*Math.PI/2;scene.add(obj);decor.push(obj);
  (space.marketCover??=[]).push({x,z,w,d,side,asset,stall:obj});
  const stools={'booth-a':[[-.48,-.42,.48]],'booth-b':[[.36,-.4,.56]],'booth-c':[[-1.19,-.08,.38],[-.86,-.5,.38],[-4.24,.68,.38],[-3.02,.68,.52]],'booth-d':[[-2.4,-1.81,.5],[-1.96,2.82,.5],[2.9,-2.43,.5],[1.24,-1.06,.4]]};
  for(const [u,v,h] of stools[asset]??[])space.seats.push({x:x+side*v,z:z-side*u,y:y+h,angle:side*Math.PI/2});
  boxes.push({x,y,z,w,d,side,profile});
  const [vx,vz]=findSpot(x+side*(w+.60),z+d*.44,(xx,zz)=>!inPalacePrecinct(xx,zz,.30,.30)&&flat(xx,zz,.30,.30)&&!peopleNear(xx,zz,.86),5,.38);
  person(district+'摊主','摊主',decor.length%2?'vendor-a':'vendor-c',vx,space.groundAt(vx,vz),vz,side*Math.PI/2,decor.length,true,'sell');
 }
 const old=space.stagePerformer();
 for(const [cx,cz,isOld] of [[old.x,old.z,true],[linkStage.x,linkStage.z,false]]){
  const troupe=isOld?[['support',-1.65,.64,0],['musician',1.57,.42,1.55]]:[['lead',0,1.30,0],['dance',-2.35,.62,.55],['support',2.35,.42,.10],['singer',1.45,-1.00,-1.45]];
  for(const [asset,dx,dz,yaw] of troupe){
   const spacing=isOld?1:stageScale;
   const x=cx+dx*spacing,z=cz+dz*spacing,y=isOld?space.groundAt(x,z,old.y):space.groundAt(x,z);
   person('戏班演员','戏曲演员',asset,x,y,z,yaw,dx*2.3,true,'play');
  }
  const first=isOld?6.1:10.8;
  for(let k=0;k<15;k++){
   const col=k%5-2,row=Math.floor(k/5),seed=Math.sin(k*7.1);
   const spot=findSpot(cx+col*(isOld?1.43:2.1)+Math.sign(col)*.42+seed*.21,cz+first+row*1.42+.19*Math.cos(k*3.7),
    (x,z)=>z>cz+4.3&&flat(x,z,.29,.29,!isOld)&&!peopleNear(x,z,1.08),6,.44);
   const [x,z]=spot;person('看戏街坊','观众','guest-'+k,x,space.groundAt(x,z),z,Math.atan2(cx-x,cz-z)+guestFacing[k],k*.79,false,'watch');
  }
 }
 const starts=[[-10,94],[19,119],[-72,133],[147,-47],[-139,-33],[-35,-42],[90,-111],[-6,172],[-50,209],[-7,225],[8,303],[-36,388],[39,392],[-7,432]];
 for(const [cx,cz] of starts){
  let end;
  const [x,z]=findSpot(cx,cz,(x,z)=>{
   if(!flat(x,z,.28,.28)||peopleNear(x,z,1.08))return false;
   for(const [dx,dz] of [[0,2.6],[2.6,0],[0,-2.6],[-2.6,0]]){
    let ok=true;for(let i=1;i<=8;i++){const px=x+dx*i/8,pz=z+dz*i/8;if(!flat(px,pz,.25,.25)||Math.abs(space.groundAt(px,pz)-space.groundAt(x,z))>.22){ok=false;break;}}
    if(ok){end=[x+dx,z+dz];return true;}
   }return false;
  },12,.6);
  const phase=children.length*.37,height=1.17+.08*(.5+.5*Math.sin(phase*9));
  const actor=await loadActor(scene,{url:base+'citizen-doll.glb?v=127',height,walkStyle:'crowdDoll',walkSeed:phase%1,groundAt:space.groundAt});
  actor.root.position.set(x,space.groundAt(x,z),z);actor.root.rotation.y=Math.atan2(end[0]-x,end[1]-z);actor.update(.016,0,phase);
  const n={id:'fair-child-'+children.length,name:'梳双髻的小姑娘',role:'街坊孩童',district:'fair',extra:true,height,actor,path:[[x,z],end],targetIndex:1,speed:.83+phase%0.24};
  children.push(n);npcs.push(n);
 }
 return {decor,stage,people:added,children};
}

