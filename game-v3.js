import {fitCampFences} from './barricades.js';
import {cityMouse,indoorView} from './play-controls.js';
import {streetImpacts} from './street-impact.js';
import {markDoors} from './door-beacons.js?v=155';
import {outdoorLanding,walkSegment} from './street-navigation.js?v=155';
import {setupActivities} from './activities.js?v=155';
import {createNpcChat} from './npc-chat.js?v=145';
import {createQuestGuide} from './quest-guide.js?v=155';
import {setupNoviceGuide} from './novice-guide.js?v=1';
import {preferences, setupPreferences} from './settings.js?v=155';
import {winePortal} from './wine-room.js?v=81';
import {towerDoors} from './tianji.js?v=74';
import {receptionPortal} from './reception-room.js?v=84';
import {bedchambers} from './bedchamber.js?v=70';
import {placeQingyang} from './qingyang.js?v=70';
import {createWeather} from './weather.js?v=154';
import {installRoomLights} from './room-lights.js?v=84';
import {addBenches,furnishRoom, nearestSeat, advanceSeat} from './seating.js?v=74';
import {addCompounds} from './compounds.js?v=71';
import {finishGateways} from './watchposts.js?v=155';
import {estatePortal} from './estate-room.js?v=59';
import {southShrinePortal} from './shrine-room.js?v=56';
import {createSoundscape} from './soundscape.js?v=145';
import {palaceDoor,palacePortal} from './palace-room.js?v=80';
import {expandPlan,contractPlan,expandWorld,inPalacePrecinct} from './imperial-layout.js?v=81';
import {placeLanternFair} from './lantern-fair.js?v=96';
import {placeTemple} from './temple.js?v=95';
import {placeHanyuan} from './hanyuan.js?v=95';
import {addCourtyard} from './courtyard.js?v=156';
import * as T from 'three';
import {updateLandmarks} from './landmark-detail.js?v=95';
import {buildCity} from './city-v3.js?v=155';
import {redHeroGaits} from './player-gait.js?v=137';
import {loadActor} from './actor-v3.js?v=137';
import {setupCharacters} from './character-panel.js?v=155';
import {placeMount} from './mount.js?v=153';
import {loadNPCs,residentsInSpace} from './npcs-v3.js?v=155';
import {fairVenue} from './street-fair.js?v=138';
import {createMaps} from './map-v3.js?v=155';
import {createStory} from './story-v3.js?v=155';
import {createEscortCargo} from './escort-cargo.js?v=143';
import {createCompanions} from './companions.js?v=134';
import {addresses,populateStoryRoom,nearStoryPerson,stageRelief} from './story-scenes.js?v=147';
const compactGraphics=matchMedia('(max-width:760px), (pointer:coarse)').matches;
const $=s=>document.querySelector(s),scene=new T.Scene(),renderer=new T.WebGLRenderer({canvas:$('#world'),antialias:!compactGraphics,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,compactGraphics?1:1.4));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
import {renderPunch} from './first-person-punch.js?v=153';
import {createPunchFeedback} from './punch-feedback.js?v=155';
const sound=createSoundscape($('#sound-toggle'));
import {createEquipment} from './equipment.js?v=140';
import {createNpcHealth,vitalsOf} from './npc-vitals.js?v=155';
const health=createNpcHealth(),impacts=streetImpacts();
let rewardTimer;
let warmRequest=null,lastWarmedActor=null;
function warmTitleView(){
 if(!document.getElementById('opening')?.open||lastWarmedActor===actor.root)return Promise.resolve();
 if(!warmRequest){let resolve;const promise=new Promise(r=>resolve=r);warmRequest={resolve,promise};}
 return warmRequest.promise;
}
function onImpact(a,b,riding){impacts.burst(room?.scene??scene,a,b,riding);}
function onReward({person,title,money,receipt,line,speak=true}){
 const slip=$('#reward-slip');clearTimeout(rewardTimer);
 slip.querySelector('strong').textContent=title;
 slip.querySelector('output').textContent=(money>0?'铜钱 +'+money+' 文 · ':money<0?'支出 '+(-money)+' 文 · ':'')+receipt;
 slip.querySelector('small').textContent=(person?.name||'街坊')+'：'+line;
 slip.hidden=false;slip.showPopover?.();sound.reward(money);if(speak)chat.thanks(person,line);
 rewardTimer=setTimeout(()=>{slip.hidePopover?.();slip.hidden=true;},5800);
}
const hits=createPunchFeedback(sound,{
 canHit:npc=>!npc.vital?.down&&!story?.isQuestNpc(npc.id),
 onHit:(npc,strike)=>health.hit(npc,strike,room??city,actor.root.position)
});
const camera=new T.PerspectiveCamera(55,innerWidth/innerHeight,.08,2450),hemi=new T.HemisphereLight('#d7edff','#99896b',2),sun=new T.DirectionalLight('#fff2d6',2.7);scene.add(hemi,sun,sun.target);sun.castShadow=true;sun.shadow.mapSize.setScalar(compactGraphics?1024:2048);Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:1,far:250});sun.shadow.normalBias=.025;sun.shadow.bias=-.00015;sun.position.set(-40,90,30);
// Only the first playable frame completes the loading indicator.
function reportOpening(value,label,note=''){
 window.dispatchEvent(new CustomEvent('opening-progress',{detail:{value,label,note}}));
}
reportOpening(4,'正在读取天光与环境');
const texLoader=new T.TextureLoader(),sky=await texLoader.loadAsync('assets/clear-sky57.webp');sky.colorSpace=T.SRGBColorSpace;sky.mapping=T.EquirectangularReflectionMapping;scene.background=sky;scene.environment=sky;scene.environmentIntensity=.38;scene.fog=new T.Fog('#bbdff4',180,550);
const followAnchor=new T.Vector3(),travelAxis=new T.Vector3(0,0,-1);let firstPerson=false,eyePitch=0;let snapCamera=true,boomLength=6,cameraRise=0,cameraFloor=null,playerFloor=0,jumpHeight=0,jumpVelocity=0;let mount=null;let sitting=null,nearSeat=null;let city,actor,maps,story,npcSystem={npcs:[],update(){}},ready=false,near=null,nearNPC=null,yaw=0,pitch=.22,distance=6,overview=false,elapsed=0,actualSpeed=0,currentSpeed=0,dusk=false;const keys=new Set(),up=new T.Vector3(0,1,0),velocity=new T.Vector3(),previous=new T.Vector3(),visited=new Set();
const playerSprintMultiplier=1.25;
const modal=()=>Boolean(document.querySelector('dialog[open]'))||$('#play-help').open;
const destinations=new Set(['open-equipment','street-chat','open-food-shop','summon-mount','save-game','open-activities','climate','perspective','overview','open-journal','quest-map','hero-rank','help-entry']);
document.addEventListener('click',e=>{const button=e.target.closest?.('button');if(button&&destinations.has(button.id))button.closest('dialog[open]')?.close();},true);
$('#help-entry').onclick=()=>{$('#play-help').open=true;keys.clear();};
$('#leave-session').onclick=()=>{story?.savePosition();location.reload();};
for(const [button,panel] of [['#open-pack','#pack'],['#open-characters','#characters']]){
 $(button).onclick=()=>{if(!modal()){keys.clear();$(panel).showModal();}};
 $(panel).addEventListener('close',()=>keys.clear());
}
let toastTimer=0;
const chat=createNpcChat({nearby:()=>!entering&&!sitting&&!mount?.active&&!overview?nearNPC:null,story:()=>story,
 volume:()=>$('#sound-toggle').getAttribute('aria-pressed')==='true'?preferences.volume/100:0,clearKeys:()=>keys.clear()});
setupActivities(()=>keys.clear());
setupPreferences(sound,()=>keys.clear(),toast);
const noviceGuide=setupNoviceGuide();
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3500);}
let weatherSystem,updateRelief;
let doorMarkers,doorHere=null,preparing=null,cycleCharacter;
const prepared=new WeakMap(),decorated=new WeakMap(),warmFailures=new WeakMap();
let portals=[],currentPortal=null,room=null,entering=false;
function contact(from,to,side,reach,kind){
 if(!actor||entering||modal()||sitting||mount?.active)return false;
 return hits.contact(actor,(room?.fairResidents??npcSystem).npcs,null,room?.scene??scene,room??city,jumpHeight,from,to,side,elapsed,reach,kind,story?.actionFactor??1);
}
const equipment=createEquipment({getActor:()=>actor,groundAt:(x,z,from)=>(room??city).groundAt(x,z,from),contact,swing:sound.weapon,clearKeys:()=>keys.clear()});
const freight=createEscortCargo(scene);
const companions=createCompanions(id=>story?.setPet(id),toast,()=>keys.clear());
// A save can be made in the saddle. Only check horses after cancelling the ride,
// when the horse is once again part of the on-foot collision set.
function landingOnFoot(walk,x,z,from){
 const origin={x,z,y:walk.groundAt(x,z,from)};
 if(!mount?.blocksFoot(x,z,origin.y))return origin;
 const people=room?.fairResidents??npcSystem;
 for(const radius of [.85,1.25,1.7,2.3]){
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8,dx=radius*Math.cos(a),dz=radius*Math.sin(a);
   const p=walkSegment(walk,origin,x+dx,z+dz);
   if(!p||room?.atExit(p)||mount.blocksFoot(p.x,p.z,p.y))continue;
   if(people?.blocksMove?.(p.x,p.z,p.x,p.z,p.y,.32,1.82))continue;
   return p;
  }
 }
 return origin;
}
function teleport(x,z,from){
 if(!actor)return;
 health.clearFocus();freight.reset();companions.reset();equipment.cancel();sound.travel();mount?.cancel();actor.cancelPunch();
 sitting=null;near=nearNPC=nearSeat=doorHere=null;jumpHeight=0;jumpVelocity=0;
 const p=landingOnFoot(room??city,x,z,from);
 playerFloor=cameraFloor=p.y;cameraRise=0;snapCamera=true;actor.root.position.set(p.x,p.y,p.z);
 currentSpeed=actualSpeed=0;overview=false;keys.clear();actor.resetSupport();actor.update(.016,0,elapsed);
}
function capturePlace({manual=false}={}){
 if(!window.gameDebug?.npcsLoaded||entering||document.body.classList.contains('at-title'))return null;
 const point=sitting?.from??actor.root.position;
 const place={room:currentPortal?.name??null,door:currentPortal?.back??null,
   x:point.x,z:point.z,floor:sitting?.floor??playerFloor,yaw,pitch,facing:actor.root.rotation.y};
 if(manual){
  place.skin=cycleCharacter.current();
  if(!place.skin)return null;
 }
 return place;
}
async function restorePlace(place,{manual=false}={}){
 if(entering||!place||![place.x,place.z,place.floor,place.yaw,place.pitch,place.facing].every(Number.isFinite))return false;
 if(place.room==='青羊宫内厅'){
  const gate=city.venues.find(v=>v.name==='青羊宫')?.entry;
  if(!gate)return false;
  place={...place,x:gate.x,z:gate.z,floor:city.groundAt(gate.x,gate.z),room:null,door:null};
 }
 const entrances=place.room?portals.filter(p=>p.name===place.room):[];
 const target=entrances.length===1?entrances[0]:entrances.find(p=>p.back[0]===place.door?.[0]&&p.back[1]===place.door?.[1]);
 if(place.room&&!target)return false;
 let {x,z,floor}=place;
 if(target){
  const inside=await prepareInterior(target);
  const y=inside.groundAt(x,z,floor);
  if(!Number.isFinite(y)||Math.abs(y-floor)>.45||inside.blocked(x,z,0,y)||inside.atExit({x,y,z})){
   [x,z]=target.arrival;floor=0;
  }
 }else if(city.blocked(x,z,0,floor)){
  const safe=outdoorLanding(city,x,z)??outdoorLanding(city,0,133.9);
  if(!safe)return false;
  x=safe.x;z=safe.z;floor=city.groundAt(x,z);
 }
 // Opening from the title screen must respect the character selected there.
 if(manual&&place.skin&&!await cycleCharacter.select(place.skin))return false;
 if(target&&currentPortal!==target){await enterInterior(target);if(currentPortal!==target)return false;}
 if(!target&&room)leaveInterior(true);
 teleport(x,z,floor);
 yaw=place.yaw;pitch=place.pitch;actor.root.rotation.y=place.facing;
 return true;
}
function leaveInterior(reset=false){
 if(!room)return;
 mount?.setInterior(null);scene.add(actor.root);room=null;document.body.classList.remove('palace-interior');
 near=nearNPC=nearSeat=null;
 teleport(reset?0:currentPortal.back[0],reset?133.9:currentPortal.back[1]);
 yaw=reset?0:(currentPortal.returnYaw??Math.PI);actor.root.rotation.y=yaw+Math.PI;
 $('#district').textContent=currentPortal.district;currentPortal=null;$('#prompt').style.display='none';
}
function syncStoryRoom(loaded,state){
 for(const d of loaded.storyDecor)d.update(state);
 const active=loaded.storyPeople.filter(n=>{
  if(n.during)n.actor.root.visible=n.during===state.node&&!n.vital?.hidden;
  if(!n.prop)vitalsOf(n);
  return !n.prop&&(!n.during||n.during===state.node);
 });
 if(loaded.fairResidents?.npcs.length===active.length&&active.every(n=>loaded.fairResidents.npcs.includes(n)))return;
 for(const n of active)delete n.trafficCell;
 loaded.fairResidents=residentsInSpace(loaded,active,mount?.blocksFoot,{onImpact});
}
function prepareInterior(portal){
  if(!prepared.has(portal)){
   const task=portal.load().then(loaded=>{
    if(!decorated.has(loaded)){
     const dress=async()=>{furnishRoom(loaded,city.M.wood);installRoomLights(loaded,portal);await populateStoryRoom(loaded);return loaded;};
     decorated.set(loaded,dress().catch(error=>{decorated.delete(loaded);throw error;}));
    }
    return decorated.get(loaded);
   }).catch(error=>{prepared.delete(portal);throw error;});
   prepared.set(portal,task);
  }
  return prepared.get(portal);
}
async function enterInterior(portal){
 if(entering||room&&currentPortal===portal)return;doorHere=null;
 entering=true;keys.clear();toast('正在进入'+portal.name+'…');
 try{
  const loaded=await prepareInterior(portal);
  syncStoryRoom(loaded,story.state);
  portal.visitedRoom=loaded;currentPortal=portal;room=loaded;mount?.setInterior(room);room.scene.add(actor.root);
  document.body.classList.add('palace-interior');near=nearNPC=nearSeat=null;
  teleport(...portal.arrival);yaw=portal.yaw;pitch=.12;actor.root.rotation.y=yaw+Math.PI;
  $('#district').textContent=portal.name;$('#status').textContent=portal.description;
  $('#prompt').style.display='none';toast('已进入'+portal.name);
 }catch(e){console.error(e);toast(portal.name+'载入失败，请在门口按 F 重试。');}
 finally{entering=false;}
}
function showVenue(){if(!near)return;visited.add(near.name);near.btn.classList.add('visited');$('#title').textContent=near.name;$('#desc').textContent=near.desc;$('#reference').style.display=near.ref?'block':'none';if(near.ref)$('#reference').src='assets/'+near.ref+'.webp';$('#detail').showModal();keys.clear();}
window.gameDebug={modelReady:false,npcsLoaded:false};
async function initialise(){try{const cityRoot=new T.Group();scene.add(cityRoot);reportOpening(8,'正在铺设街巷与城楼');city=await buildCity(cityRoot);const S=1.3;cityRoot.scale.set(S,1,S);const blocked=city.blocked,ground=city.groundAt;city.blocked=(x,z,jump=0)=>{const p=contractPlan(x/S,z/S);return blocked(p.x,p.z,jump);};city.groundAt=(x,z,from)=>{const p=contractPlan(x/S,z/S);return ground(p.x,p.z,from);};city.collisions=city.collisions.map(b=>({...b,x:b.x*S,z:b.z*S,w:b.w*S,d:b.d*S}));const point=(x,z)=>{const p=expandPlan(x,z);return {x:p.x*S,z:p.z*S};};
 city.venues=city.venues.map(v=>{const p=point(v.entry.x,v.entry.z);return {...v,...point(v.x,v.z),entry:new T.Vector3(p.x,v.entry.y,p.z)};});
 city.seats=city.seats.map(seat=>({...seat,...point(seat.x,seat.z)}));
 city.gateSizes=city.gateSizes.map(g=>({...g,...point(g.x,g.z),width:g.width*S*(g.height===36?2:1),depth:g.depth*S*(g.height===36?2:1)}));
 reportOpening(27,'正在搭建皇城宫殿');await placeHanyuan(scene,city);
 reportOpening(33,'正在安置寺院');await placeTemple(scene,city);
 reportOpening(38,'正在连接宫门');portals=[{...await palacePortal(city,scene),name:'皇宫内殿',district:'紫禁宫城',arrival:[-.62,19.4],yaw:0,back:[palaceDoor.x,palaceDoor.z+2.6],description:'沿中轴可至御座，原路走近宫门可离殿。'},estatePortal(city,scene)];const actorOptions={authored:true,onFootfall:sound.foot,onStrike:sound.punch,onContact:contact,groundAt:(x,z)=>sitting?sitting.floor:(room??city).groundAt(x,z,playerFloor)};reportOpening(42,'正在准备主角');actor=await loadActor(scene,{...actorOptions,gaits:redHeroGaits,url:'assets/player-hero119.glb'});actor.root.position.set(0,.08,133.9);actor.root.rotation.y=Math.PI;actor.update(.016,0,0);ready=true;
 reportOpening(46,'正在布置南郊庭院');
 await addCourtyard(scene,city);portals.push(southShrinePortal(city,scene));
 reportOpening(50,'正在布置院落与道观');
 await addCompounds(scene,city);await placeQingyang(scene,city);
 portals.push(winePortal(city,scene,()=>playerFloor),...bedchambers(city,scene),...towerDoors(city,scene),receptionPortal(city,scene));
 for(const door of city.hallDoors)portals.push(estatePortal(city,scene,door));

 addBenches(scene,city,city.M.wood,[[112,208],[-122,200]]);
 reportOpening(56,'正在设置城门');await finishGateways(scene,city);
 reportOpening(60,'正在张挂灯市花灯');await placeLanternFair(scene,city);
 reportOpening(65,'正在准备四时天色');weatherSystem=await createWeather(scene,city,sun,hemi,portals);
 fitCampFences(scene,city);city.venues.push(fairVenue);doorMarkers=markDoors(scene,city,portals);
 for(const v of city.venues){const b=document.createElement('button');b.textContent='○ '+v.name;b.onclick=()=>{if(maps?.travelOutside(v.entry.x,v.entry.z))yaw=v.yaw??0;else toast('附近没有可达的室外落点');};$('#places').append(b);v.btn=b;}
 story=createStory({onReward,capturePlace,restorePlace,clearMovement:()=>keys.clear(),onCollapse:()=>{
   if(room)leaveInterior(true);else teleport(0,133.9);
   mount?.home();yaw=0;actor.root.rotation.y=Math.PI;
 },onLine:chat.line,onChoice:chat.choice,onAccept:chat.accept,getNPCs:()=>npcSystem.npcs,escortReady:()=>npcSystem.npcs.find(n=>n.id==='minister'&&!n.vital?.down)?.actor.root.position.distanceTo(actor.root.position)<9,toast,onUpdate:s=>{
  noviceGuide.syncStory(s);
  for(const [id,value] of [['cash',s.cash],['rep',s.rep],['xp',s.xp]]){
   document.getElementById('hero-'+id).textContent=String(value);
  }
  companions.select(s.pet??null);
  city.storyEscort=!s.mainPaused&&s.node==='escort';updateRelief?.(s);
  if(room)syncStoryRoom(room,s);
  if(s.items.includes('京城人情 · 完成'))city.redLantern.emissiveIntensity=2;
 },onComplete:()=>{city.redLantern.emissiveIntensity=2;toast('「灯火归京」完成：花灯点亮，家书送达。');}});
 reportOpening(70,'正在安置坐骑');mount=await placeMount(scene,city,actor,sound.hoof,sound.neigh,(...args)=>{const people=room?.fairResidents??npcSystem;return args[7]?people.bumpMove?.(...args):people.blocksMove?.(...args);});
 cycleCharacter=setupCharacters(actor,actorOptions,()=>{equipment.cancel();if(!mount.active){actor.update(0,0,elapsed,jumpHeight);if(sitting)actor.sit(sitting.seat,sitting.weight);}});
 const summon=$('#summon-mount');summon.disabled=false;
 summon.onclick=()=>{
  if(entering||modal())return;
  if(sitting||jumpHeight>.01){toast('请先站稳再召马。');return;}
  const message=mount.summon((x,z)=>(room?.fairResidents??npcSystem).npcs.some(n=>!n.vital?.down&&Math.hypot(x-n.actor.root.position.x,z-n.actor.root.position.z)<1.4&&Math.abs(n.actor.root.position.y-actor.root.position.y)<2));
  toast(message);summon.blur();
 };
 window.prepareArrivalActor=cycleCharacter.prepare;window.dispatchEvent(new Event('arrival-actors-ready'));
 maps=createMaps({city,getRoom:()=>room,getPortal:()=>currentPortal,leaveRoom:leaveInterior,portals,getPlayer:()=>actor.root,getNPCs:()=>npcSystem.npcs,getQuestTarget:()=>story.guideTarget||story.target,isAccepted:()=>!!story.guideTarget,getQuestAddress:id=>addresses[id],teleport,toast});
 window.gameDebug={modelReady:true,npcsLoaded:false,mount:mount.state,horses:mount.list,gateSizes:city.gateSizes,gateSegments:city.gateSegments.length,jumpState:()=>({height:jumpHeight,velocity:jumpVelocity}),seats:city.seats,isSitting:()=>Boolean(sitting),venues:city.venues.map(v=>({name:v.name,x:v.entry.x,z:v.entry.z})),teleport,getPosition:()=>actor.root.position.toArray(),blocked:city.blocked,groundAt:city.groundAt,animation:()=>actor.getState(),getMotion:()=>({speed:actualSpeed,facing:actor.root.rotation.y}),buildingCount:city.buildingCount,renderStats:()=>renderer.info.render,cameraTrace:()=>({yaw,y:camera.position.y,aim:followAnchor.y,pitch:camera.rotation.x}),cameraDistance:()=>camera.position.distanceTo(actor.root.position),npcs:()=>npcSystem.npcs.map(n=>({id:n.id,name:n.name,rigged:n.actor.rigged,position:n.actor.root.position.toArray(),speed:n.actualSpeed||0,bones:Object.keys(n.actor.bones).length,state:n.actor.getState()})),story:()=>({stage:story.stage,target:story.target}),mapToWorld:maps.mapToWorld,worldToMap:maps.worldToMap,safeLocation:maps.safeLocation};

 reportOpening(74,'正在迎接京城街坊');
 $('#npcstatus').textContent='正在迎接街坊……';
 npcSystem=await loadNPCs(scene,city,(n,total)=>{
  $('#npcstatus').textContent=`街坊载入 ${n}/${total}`;
  if(n===total)reportOpening(84,'正在布置灯市人群');
  else reportOpening(74+Math.floor(10*n/total),'正在迎接京城街坊',`已就位 ${n} / ${total} 位街坊`);
 },mount.blocksFoot,onImpact);
 // Quest speakers on the street must have an approach from the gates, including in wet weather.
 const stops={merchant:['裁缝店',2.5,1.0],waiter:['茶楼',2.2,.8],smith:['铁匠铺',2.1,1.3],farmer:['灯会',-2,1.4],girl:['灯会',3.4,1.8],'open-space-18':['戏院',2.3,.65],'open-space-10':['天坛祈年殿',2.7,1.6],'open-space-8':['湖心日晷',2.1,.8]};
 for(const n of npcSystem.npcs){
  if(!story.isQuestNpc(n.id)||n.prop||n.id==='rider')continue;
  const p=n.actor.root.position,site=stops[n.id],place=site&&city.venues.find(v=>v.name===site[0]);
  const spot=place?outdoorLanding(city,place.entry.x+site[1],place.entry.z+site[2]):outdoorLanding(city,p.x,p.z);
  if(spot&&(place||spot.adjusted)){p.set(spot.x,city.groundAt(spot.x,spot.z),spot.z);n.x=p.x;n.z=p.z;
   if(n.path){n.path=undefined;n.actualSpeed=0;}}
  if(n.path?.some(([x,z])=>outdoorLanding(city,x,z)?.adjusted!==false)){n.path=undefined;n.actualSpeed=0;}
  n.fairFixed=true;
 }
 reportOpening(90,'正在准备首屏光影');updateRelief=stageRelief(scene,city,npcSystem.npcs);reportOpening(98,'正在确认入城位置');if(story.state.place)await restorePlace(story.state.place);$('#open-companions').disabled=false;$('#save-game').disabled=false;document.querySelector('#open-equipment').disabled=false;window.gameDebug.npcsLoaded=true;
 const fresh=story.stage==='gate'&&!story.state.place;
 if(fresh){yaw=0;pitch=.22;actor.root.rotation.y=Math.PI;}
 const titleSkin=()=>document.querySelector('#title-choose [data-traveller][aria-pressed="true"]')?.dataset.traveller??'hero';
 let changingSkin=Promise.resolve();
 function titleSelect(id,confirm){
  const act=async()=>{
   if(confirm)return cycleCharacter.select(id);
   await cycleCharacter.prepare(id);
   if(id!==titleSkin()||!document.getElementById('opening')?.open)return false;
   return cycleCharacter.preview(id);
  };
  const change=changingSkin.then(act);changingSkin=change.catch(()=>false);return change;
 }
 async function preview(id){
  if(await titleSelect(id,false)&&!document.body.classList.contains('in-prologue'))await warmTitleView();
 }
 window.gameEntry={fresh,preview,select:id=>titleSelect(id,true),warm:warmTitleView,enter(){noviceGuide.start();}};
 // Warm the actual selected mesh and spawn view together. A playing film keeps the 3D renderer idle.
 await preview(titleSkin()).catch(()=>{});
 window.dispatchEvent(new Event('opening-ready'));$('#npcstatus').textContent=`全城街坊 ${npcSystem.npcs.length} 人`;story.update();
 for(const n of npcSystem.npcs){vitalsOf(n);if(n.extra)continue;const label=document.createElement('span');label.className='npc-label';label.textContent=n.name;$('#npc-labels').append(label);n.label=label;}
 }catch(e){window.dispatchEvent(new CustomEvent('opening-error',{detail:{message:e?.message||e?.target?.currentSrc||'场景资源解析失败'}}));$('#status').textContent='载入失败：'+e.message;toast('素材载入失败，请刷新页面。');console.error(e);}}
initialise();
function interactWithHorse(){
 if(!mount||sitting||jumpHeight>.001)return false;
 if(mount.active||mount.calledNearby)return true;
 if(!mount.nearby())return false;
 const pos=actor.root.position,d=mount.distance();
 return (!nearSeat||d<Math.hypot(pos.x-nearSeat.x,pos.z-nearSeat.z))&&(!nearNPC||d<nearNPC.actor.root.position.distanceTo(pos));
}
addEventListener('keydown',e=>{const k=e.key.toLowerCase();
 if(document.body.classList.contains('at-title'))return;
 if($('#play-help').open&&['5','escape'].includes(k)){e.preventDefault();if(!e.repeat){$('#play-help').open=false;mouse.capture();}return;}
 if(k==='5'){
  if(!ready||entering||modal()||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.isComposing||e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])'))return;
  e.preventDefault();
  const help=$('#play-help');help.open=!help.open;keys.clear();if(help.open)mouse.release();
  return;
 }
 if(k==='2'){
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.target?.closest?.('input,textarea,select,[contenteditable=true]'))return;
  if(!ready||entering||(modal()&&!$('#companions').open))return;
  e.preventDefault();if($('#companions').open){$('#companions').close();mouse.capture();}else companions.open();
  return;
 }
 if(entering)return;
 if(k==='m'&&maps&&$('#map').open){
  if(!e.repeat){$('#map').close();mouse.capture();}
  return;
 }
 if(modal())return;
 if(room&&k==='g'&&nearNPC&&!sitting&&!mount?.active){keys.clear();story.talk(nearNPC);return;}
 if(room&&['g','r'].includes(k)){if(k==='r')leaveInterior(true);return;}
 if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();
 if(e.repeat)return;
 if(k==='m'&&maps){keys.clear();maps.open();return;}
 keys.add(k);
 if(k==='q'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target?.closest?.('input,textarea,[contenteditable=true]')){
  if(ready&&npcSystem&&!overview&&!sitting&&!mount?.active&&jumpHeight<=.001&&jumpVelocity===0){const move=equipment.startForm();if(move){e.preventDefault();toast(move);}}return;
 }
 if(k==='3'&&cycleCharacter&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.isComposing){if(mount?.active||sitting||equipment.inForm){toast('请先下马、起身或收招，再更换角色');return;}void cycleCharacter().then(toast);return;}
 if(k==='1'){$('#summon-mount').click();return;}if(k===' '&&mount?.active){mount.jump();return;}if(k==='f'&&nearNPC&&!sitting&&!mount?.active&&nearNPC.id===story?.target){keys.clear();story.talk(nearNPC);return;}if(k==='f'&&doorHere&&!room&&!mount?.active&&!sitting){void enterInterior(doorHere);return;}if(k==='f'&&interactWithHorse()){const before=mount.state().mode,msg=mount.toggle();if(mount.state().mode!==before)sound.tack();if(mount.active)actor.cancelPunch();if(msg)toast(msg);return;}if(mount?.active&&['g','f',' '].includes(k))return;if(k==='g'){if(near)showVenue();else if(nearNPC){keys.clear();story.talk(nearNPC);}}if(k==='f'){if(sitting){sitting.rising=true;}else if(nearSeat&&jumpHeight<=.001){actor.cancelPunch();sitting={seat:nearSeat,from:actor.root.position.clone(),yaw:actor.root.rotation.y,floor:playerFloor,t:0,weight:0,rising:false};keys.clear();currentSpeed=0;}else if(nearNPC){keys.clear();story.talk(nearNPC);}}if(k===' '&&ready&&!equipment.inForm&&!sitting&&jumpHeight<=.001){jumpVelocity=5.2;sound.jump();}if(k==='v'&&!e.ctrlKey&&!e.altKey&&!e.metaKey)toggleView();if(k==='r'&&ready){teleport(0,133.9);mount?.home();yaw=0;}});addEventListener('keyup',e=>{keys.delete(e.key.toLowerCase());if(e.key==='Control'){document.body.classList.remove('free-cursor');}});addEventListener('blur',()=>{keys.clear();if(equipment.inForm)equipment.cancel();});
$('#talk').addEventListener('close',()=>{
 if(nearNPC)nearNPC.inConversation=false;
 for(const n of npcSystem.npcs)n.inConversation=false;
 keys.clear();
});
$('#story-journal').addEventListener('close',()=>keys.clear());
$('#close').onclick=()=>$('#detail').close();$('#overview').onclick=()=>{overview=!overview;snapCamera=true;if(overview)mouse.release();else mouse.capture();};
function toggleView(){
 if(!ready||modal()||entering)return;
 overview=false;firstPerson=!firstPerson;snapCamera=true;
 const label=firstPerson?'第一人称':'第三人称';
 $('#perspective').textContent=label+' V';
 $('#perspective').setAttribute('aria-pressed',String(firstPerson));
 toast(label);
}
$('#perspective').onclick=()=>{toggleView();if(!overview)mouse.capture();};
$('#quest-map').onclick=()=>{keys.clear();maps?.open();};
const view=renderer.domElement;
const mouse=cityMouse(view,()=>ready&&!modal()&&!entering&&!overview&&!document.body.classList.contains('at-title'),(dx,dy)=>{
 yaw-=dx*.004*(preferences.look/100);
 if(firstPerson)eyePitch=T.MathUtils.clamp(eyePitch-dy*.003*(preferences.look/100),-1.25,1.25);
 else pitch=T.MathUtils.clamp(pitch+dy*.003*(preferences.look/100),-.12,1.1);
});
view.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||e.ctrlKey||keys.has('control')||!ready||modal()||overview||sitting||mount?.active||entering||document.body.classList.contains('at-title'))return;
 if(e.pointerType==='mouse'&&!equipment.attack()){if(firstPerson)actor.root.rotation.y=yaw+Math.PI;actor.punch();}
});
renderer.domElement.addEventListener('wheel',e=>{e.preventDefault();if(firstPerson&&!overview)return;distance=T.MathUtils.clamp(distance+e.deltaY*.008,3.4,15);},{passive:false});
const probePoint=new T.Vector3(),probeRay=new T.Vector3();
function cameraSafe(from,to){
 const end=city.qingyangCamera?.(from,to)??to;
 probeRay.subVectors(end,from);
 const reach=probeRay.length();
 if(reach<.001)return end;
 probeRay.divideScalar(reach);
 function blockedAt(distance){
  const p=probePoint.copy(from).addScaledVector(probeRay,distance);
  if(city.insidePalaceBase(p.x,p.y,p.z))return true;
  const legacy=contractPlan(p.x/1.3,p.z/1.3);
  for(const b of city.collisions){
   if(b.type==='water'||b.type==='plot'||p.y>=(b.type==='prop'?2.2:b.type==='wall'?5:9))continue;
   const x=b.offset?p.x-b.offset.x*1.3:legacy.x*1.3;
   const z=b.offset?p.z-b.offset.z*1.3:legacy.z*1.3;
   if(Math.abs(x-b.x)<b.w/2+.22&&Math.abs(z-b.z)<b.d/2+.22)return true;
  }
  return false;
 }
 // March once at a fixed interval, then refine only the first occupied segment.
 let clear=0;
 for(let sample=.12;;sample+=.18){
  const at=Math.min(sample,reach);
  if(blockedAt(at)){
   let hit=at;
   for(let i=0;i<5;i++){
    const mid=(clear+hit)/2;
    if(blockedAt(mid))hit=mid;else clear=mid;
   }
   return from.clone().addScaledVector(probeRay,Math.max(.015,clear-.08));
  }
  if(at>=reach)return end;
  clear=at;
 }
}
const sunlightOffset=new T.Vector3(-40,90,30);
const shadowRight=new T.Vector3(sunlightOffset.z,0,-sunlightOffset.x).normalize();
const shadowUp=new T.Vector3().crossVectors(sunlightOffset,shadowRight).normalize();
function followSun(position){
 const target=sun.target.position.copy(position);
 const texel=(sun.shadow.camera.right-sun.shadow.camera.left)/sun.shadow.mapSize.x;
 for(const axis of [shadowRight,shadowUp]){
  const coordinate=position.dot(axis);
  target.addScaledVector(axis,Math.round(coordinate/texel)*texel-coordinate);
 }
 sun.position.copy(target).add(sunlightOffset);
 sun.target.updateMatrixWorld();
}

const guide=createQuestGuide(preferences);
const clock=new T.Clock();camera.position.set(0,4,111);let hudTimer=0;
function renderPlayView(activeScene){
 const eyeView=firstPerson&&!overview;
 const punch=eyeView ? actor.punchWeight() : 0;
 if(eyeView&&equipment.visibleWeapon&&actor.bones.R_Finger2_0)renderPunch(actor,1,activeScene,camera,renderer,true);
 else if(punch>0)renderPunch(actor,punch,activeScene,camera,renderer);
 else{
  const visible=actor.visual.visible;
  if(eyeView||(!overview&&boomLength<.48))actor.visual.visible=false;
  try{renderer.render(activeScene,camera);}finally{actor.visual.visible=visible;}
 }
 if(warmRequest){lastWarmedActor=actor.root;const {resolve}=warmRequest;warmRequest=null;resolve();}
}
// Account for time at the boundary of each playable interval, independent of render FPS.
let lastHungerTime=performance.now(),hungerRunning=false;
function syncHungerClock(){
 const now=performance.now();
 if(hungerRunning)story.advanceHunger((now-lastHungerTime)/1000);
 lastHungerTime=now;
 hungerRunning=Boolean(story&&window.gameDebug?.npcsLoaded&&!document.hidden&&!entering&&!modal()&&!document.body.classList.contains('at-title'));
}
new MutationObserver(syncHungerClock).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
document.addEventListener('visibilitychange',syncHungerClock);
setInterval(syncHungerClock,500);
function frame(){requestAnimationFrame(frame);const realDt=clock.getDelta(),dt=Math.min(realDt,.065);
if(equipment.inForm&&(modal()||overview||entering||sitting||mount?.active))equipment.cancel();if($('#activities').open||(document.getElementById('opening')?.open&&(!warmRequest||document.body.classList.contains('in-prologue'))))return;elapsed+=dt;if(!ready){renderer.render(scene,camera);return;}const player=actor.root,walk=room??city;playerFloor=sitting?.floor??walk.groundAt(player.position.x,player.position.z,playerFloor);weatherSystem?.update(realDt,player.position,Boolean(room));city?.updateFestival?.(weatherSystem?.nightAmount??0);room?.updateLights(weatherSystem?.nightAmount??0,elapsed);dusk=weatherSystem?.night??false;equipment.restore();hits.restore();previous.copy(player.position);sound.update(player.position.x,player.position.z,!!room,dusk,modal(),yaw);let x=0,z=0;if(!entering&&!modal()&&!sitting&&(!equipment.inForm||equipment.mobileForm)){x=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);z=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);}const riding=mount?.update(dt,elapsed,x,z,yaw,keys.has('shift'))??false;
 const equipmentDt=equipment.inForm?realDt:dt;
 if(!riding){const moving=Boolean(x||z);currentSpeed=T.MathUtils.damp(currentSpeed,moving?(keys.has('shift')?actor.runSpeed*playerSprintMultiplier*(story?.actionFactor??1):actor.walkSpeed):0,12,dt);
 if(moving||equipment.inForm){
  if(equipment.inForm&&!moving)equipment.formStep(equipmentDt,velocity);
  else velocity.set(x,0,z).normalize().applyAxisAngle(up,yaw).multiplyScalar(currentSpeed*dt);
  const steps=Math.max(1,Math.ceil(velocity.length()/.14)),p=player.position;
  const terrainFree=(nx,nz)=>!walk.blocked(nx,nz,jumpHeight,playerFloor)&&walk.canStep?.(p.x,p.z,nx,nz,playerFloor)!==false&&!mount?.blocksFoot(nx,nz,playerFloor+jumpHeight);
  function advance(nx,nz){
   if((nx===p.x&&nz===p.z)||!terrainFree(nx,nz)||(room?.fairResidents??npcSystem).bumpMove?.(p.x,p.z,nx,nz,playerFloor+jumpHeight))return false;
   p.x=nx;p.z=nz;playerFloor=walk.groundAt(nx,nz,playerFloor);return true;
  }
  for(let i=0;i<steps;i++){
   const dx=velocity.x/steps,dz=velocity.z/steps;
   if(advance(p.x+dx,p.z+dz))continue;
   const horizontal=advance(p.x+dx,p.z),vertical=advance(p.x,p.z+dz);
   if(horizontal||vertical)continue;
   const len=Math.hypot(dx,dz);if(!len)continue;
   for(const sign of [1,-1]){
    const sx=(dx*.60-dz*sign*.80)/len,sz=(dz*.60+dx*sign*.80)/len;
    if(terrainFree(p.x+sx*.5,p.z+sz*.5)&&advance(p.x+sx*len,p.z+sz*len))break;
   }
  }
  const movedX=player.position.x-previous.x,movedZ=player.position.z-previous.z;
  if(moving&&Math.hypot(movedX,movedZ)>1e-5){
   noviceGuide.walk(movedX,movedZ);
   const target=Math.atan2(movedX,movedZ),delta=target-player.rotation.y;
   const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
   player.rotation.y=target-T.MathUtils.clamp(turn,-Math.PI/3,Math.PI/3)*Math.exp(-dt*18);
  }
  if(moving&&equipment.mobileForm)equipment.followHeading(player.rotation.y);}
 if(firstPerson&&!overview&&actor.punchWeight()>0)player.rotation.y=yaw+Math.PI;
 actualSpeed=Math.hypot(player.position.x-previous.x,player.position.z-previous.z)/Math.max(dt,.001);if(jumpVelocity!==0||jumpHeight>0){jumpVelocity-=14*dt;jumpHeight=Math.max(0,jumpHeight+jumpVelocity*dt);const headroom=(room?room.headroom?.(player.position.x,player.position.z):city.courtyard?.headroom(player.position.x,player.position.z))??Infinity;if(jumpHeight>headroom){jumpHeight=Math.max(0,headroom);jumpVelocity=Math.min(0,jumpVelocity);}if(jumpHeight===0){jumpVelocity=0;sound.land();}}actor.update(dt,equipment.inForm&&(!moving||!equipment.mobileForm)?0:actualSpeed,elapsed,jumpHeight);if(sitting&&advanceSeat(sitting,actor,dt))sitting=null;}
 else{playerFloor=mount.floor;actualSpeed=Math.abs(mount.state().speed);currentSpeed=0;}
 const clearance=equipment.inForm?(room??city.courtyard)?.headroom?.(player.position.x,player.position.z):undefined;
 equipment.update(equipmentDt,room?.scene??scene,Boolean(riding||sitting||entering),clearance);
 if(room && !riding && !sitting && room.atExit(player.position)){leaveInterior();return;}
 doorHere=null;
 if(!room&&doorMarkers){
  const doors=doorMarkers(player.position,elapsed);doorHere=doors.near;
  const warm=doors.warm;
  if(warm&&!riding&&!entering&&!modal()&&!preparing&&!prepared.has(warm)&&elapsed>(warmFailures.get(warm)??-1)){
   preparing=warm;prepareInterior(warm).catch(()=>warmFailures.set(warm,elapsed+30)).finally(()=>{preparing=null;});
  }
 }

 if(room){const h=mount?.active?mount.state():null;room.fairResidents.update(dt,elapsed,player.position,sound.neighbour,h?.mode==='ridden'?h:null);}
 freight.update(dt,player,!room&&!entering,story?.cargoKey,city.groundAt);
 if(story?.speaker)story.speaker.inConversation=true;
 if(!room){city.update(elapsed,dt);const horse=mount?.active?mount.state():null;npcSystem.update(dt,elapsed,player.position,sound.neighbour,horse?.mode==='ridden'?horse:null);}hits.update(dt,room?.scene??scene);impacts.update(dt);companions.update(room?.scene??scene,walk,player,playerFloor,riding,dt);maps?.update(dt);
 // Average nearby tread heights along the actual direction of travel. Ignore cliffs and other floors.
 const strideX=player.position.x-previous.x,strideZ=player.position.z-previous.z;
 if(Math.hypot(strideX,strideZ)>.001)travelAxis.set(strideX,0,strideZ).normalize();
 let sum=playerFloor*2,weight=2;
 for(const offset of [-.55,-.28,.28,.55]){
  const px=player.position.x+travelAxis.x*offset,pz=player.position.z+travelAxis.z*offset;
  const h=walk.groundAt(px,pz,playerFloor);
  if(Math.abs(h-playerFloor)<.43&&!walk.blocked(px,pz)){sum+=h;weight++;}
 }
 const goal=sum/weight;
 // A critically damped spring preserves velocity across individual step edges.
 cameraFloor??=goal;const omega=7,decay=Math.exp(-omega*dt),delta=cameraFloor-goal,b=cameraRise+omega*delta;
 cameraFloor=goal+(delta+b*dt)*decay;cameraRise=(cameraRise-omega*b*dt)*decay;
 const eyeBase=player.position.clone();eyeBase.y=cameraFloor+jumpHeight+(mount?.lift??0);
 if(snapCamera)followAnchor.copy(eyeBase);else followAnchor.lerp(eyeBase,1-Math.exp(-dt*14));
 eyeBase.copy(followAnchor);const target=eyeBase.clone().add(new T.Vector3(0,1.28,0));let dest;if(firstPerson&&!overview){
  // Follow world movement directly. Walking, punches and animated head turns
  // affect the character rig only; mouse look still responds on this frame.
  dest=player.position.clone();
  dest.y=cameraFloor+jumpHeight+actor.eyeHeight;
  if(riding){
   dest.y+=mount.lift;
   mount.stabilizeRiderCamera(dest);
  }else if(sitting){
   dest.y+=sitting.weight*(sitting.seat.y-playerFloor+.09-actor.rideHipOffset.y);
  }
  target.copy(dest);target.x-=Math.sin(yaw)*Math.cos(eyePitch);target.y+=Math.sin(eyePitch);target.z-=Math.cos(yaw)*Math.cos(eyePitch);
  scene.fog.near=180;scene.fog.far=550;
 }else if(overview){dest=new T.Vector3(0,340,230);scene.fog.near=380;scene.fog.far=680;}else if(room){
 const solution=indoorView(room,target,yaw,pitch,distance),allowed=solution.allowed;
 boomLength=snapCamera?allowed:Math.min(allowed,T.MathUtils.damp(boomLength,allowed,8,dt));
 dest=target.clone().addScaledVector(solution.dir,Math.max(.005,boomLength));
 }else{dest=new T.Vector3(Math.sin(yaw)*distance,1.6+Math.sin(pitch)*distance,Math.cos(yaw)*distance).add(eyeBase);const offset=dest.clone().sub(target),allowed=(room?room.safeCamera(target,dest):cameraSafe(target,dest)).distanceTo(target);
 const teaDistance=Math.max(Math.abs(player.position.x-expandWorld(-91,-37.7).x)-6,Math.abs(player.position.z-expandWorld(-91,-37.7).z)-3.6);
 const boomGoal=Math.min(allowed,T.MathUtils.lerp(2.5,offset.length(),T.MathUtils.smoothstep(teaDistance,0,3)));
 boomLength=snapCamera?boomGoal:Math.min(allowed,T.MathUtils.damp(boomLength,boomGoal,9,dt));dest=target.clone().addScaledVector(offset.normalize(),boomLength);
 scene.fog.near=180;scene.fog.far=550;}if(overview)camera.position.lerp(dest,1-Math.exp(-dt*8));else camera.position.copy(dest);snapCamera=false;camera.lookAt(overview?new T.Vector3(0,0,-4):target);followSun(player.position);
 const nearClip=((firstPerson&&!overview)||room||(!overview&&boomLength<1)) ? .08 : .24;
 if(camera.near!==nearClip){camera.near=nearClip;camera.updateProjectionMatrix();}
 camera.updateMatrixWorld();
 health.update({time:elapsed,world:room?.scene??scene,space:walk,
  player:player.position,camera,parkedHorse:mount?.blocksFoot,canShow:!entering&&!overview&&!modal(),
  storyNode:story?.stage,outdoor:{space:city,npcs:npcSystem.npcs},release:hits.clearNpc});
 guide.update({id:modal()||entering||overview||!window.gameDebug.npcsLoaded?null:story.guideTarget,scene:room?.scene??scene,
  room,walk,player:player.position,floor:playerFloor,npcs:room?.storyPeople??npcSystem.npcs,addresses,portals,exit:room?maps.exitPoint():null,time:elapsed});
 nearSeat=nearestSeat(walk,player.position);
 if(room){
  nearNPC=nearStoryPerson(room.storyPeople,player.position,story?.target,story?.stage);
  const focus=nearNPC&&!sitting&&!mount?.active&&!modal();
  const hint=focus?(nearNPC.prop?'F · 查看门灯':(nearNPC.id===story.target||!nearSeat&&!interactWithHorse()?'F':'G')+' · 与'+nearNPC.name+'交谈'):sitting?"F · 起身" :nearSeat&&!mount?.active?"F · 坐下休息":mount?.active?'骑行中 · 空格跳跃 · F 下马':mount?.nearby()?'坐骑在身旁 · F 上马':'';
  $('#prompt').textContent=hint;$('#prompt').style.display=hint?'block':'none';renderPlayView(room.scene);return;
 }
 near=city.venues.find(v=>Math.hypot(player.position.x-v.entry.x,player.position.z-v.entry.z)<4.4);nearNPC=nearStoryPerson(npcSystem.npcs,player.position,story?.target,story?.stage);

 let hint='';
 if(!entering&&!modal()){
  if(nearNPC&&nearNPC.id===story?.target&&!mount?.active&&!sitting)hint='F · 与'+nearNPC.name+'交谈';
  else if(doorHere&&!mount?.active&&!sitting)hint='F · 进入'+doorHere.name;
  else if(interactWithHorse()){
   const mode=mount.state().mode;
   hint=mode==='free'?'驿马 · F 上马':mode==='ridden'?'W 前行 · S 后退 · Shift 策马奔跑 · 空格跳跃 · F 下马':mode==='dismount'?'正在下马…':'正在上马…';
  }else if(sitting)hint='F · 起身';
  else if(nearSeat)hint='F · 坐下休息';
  else if(nearNPC)hint=`F · 与${nearNPC.name}交谈`;
  if(near&&!mount?.active)hint+=(hint?'　':'')+'G · 查看'+near.name;
 }
 const prompt=$('#prompt');
 if(prompt.textContent!==hint)prompt.textContent=hint;
 prompt.style.display=hint?'block':'none';
 for(const npc of npcSystem.npcs){if(!npc.label)continue;const p=npc.actor.root.position,dist=p.distanceTo(player.position);if(npc.vital?.down||!npc.actor.root.visible||dist>19||overview||modal()){npc.label.style.display='none';continue;}const screen=p.clone().add(new T.Vector3(0,npc.height+.25,0)).project(camera);npc.label.style.display=screen.z<1&&Math.abs(screen.x)<1&&Math.abs(screen.y)<1?'block':'none';npc.label.style.left=(screen.x*.5+.5)*innerWidth+'px';npc.label.style.top=(-screen.y*.5+.5)*innerHeight+'px';npc.label.classList.toggle('quest-target',npc.id===story?.target);}
 hudTimer+=dt;if(hudTimer>.2){hudTimer=0;$('#district').textContent=near?near.name:city.courtyard?.inside(player.position.x,player.position.z)?'南郊新城区':player.position.z>31?'南城市井':inPalacePrecinct(player.position.x,player.position.z)?'紫禁宫城':player.position.x< -43&&player.position.z< -40?'湖畔街区':'京城胡同';$('#status').textContent=`${city.buildingCount} 座建筑 · ${mount?.active?'骑乘':actualSpeed>(actor.walkSpeed+actor.runSpeed)*.5?'疾跑':actualSpeed>.1?'行走':'驻足'} · ${weatherSystem?.label??"晴"}`;}
 updateLandmarks(camera);renderPlayView(scene);}
frame();addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});


