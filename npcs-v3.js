import * as T from 'three';
import {resetFlightPose,updateFlight} from './npc-combat-movement.js?v=147';
import {residentWalk} from './resident-walk.js?v=44';
import {clearBody,settleResidents} from './resident-space.js?v=86';
import {accompany} from './story-scenes.js?v=147';
import {shelterMovement,releaseUmbrellaPose,holdUmbrella} from './shelter.js?v=147';
import {fillMarkets,streetTraffic} from './market-crowd.js?v=147';
import {addFair} from './street-fair.js?v=147';
import {expandWorld} from './imperial-layout.js';
import {palaceUniform,watch} from './palace-guards.js';
import {loadActor} from './actor-v3.js?v=44';
export async function loadNPCs(scene,city,onProgress=()=>{},parkedHorse){
 const specs=[
 {id:'girl',name:'阿梨',role:'提灯的小姑娘',url:'girl',height:1.32,x:23,z:90,carry:true},
 {id:'farmer',name:'小禾',role:'农家少年',url:'farmer',height:1.65,x:-3,z:66,fairFixed:true},
 {id:'smith',name:'周铁匠',role:'铁匠铺匠人',url:'smith-npc',height:1.8,x:74,z:19},
 {id:'merchant',name:'柳娘',role:'裁缝铺掌柜',url:'merchant',height:1.68,x:-19,z:62},
 {id:'official',name:'沈主簿',role:'正阳门文吏',url:'official',height:1.8,x:9,z:25},
 {id:'guard',name:'赵校尉',role:'南城巡守',url:'guard',height:1.9,x:-5,z:42},
 {id:'rider',name:'陆行舟',role:'骑马信使',url:'rider',height:2.9,x:-5,z:98},
 ];specs.push({id:'guard-pair',name:'孙校尉',role:'城门守卫',url:'guard',height:1.9,x:5,z:42},{id:'south-left',yaw:Math.PI,fairFixed:true,name:'南门左卫',role:'城门守卫',url:'guard',height:1.9,x:-5,z:102},{id:'south-right',yaw:Math.PI,fairFixed:true,name:'南门右卫',role:'城门守卫',url:'guard',height:1.9,x:5,z:102},{id:'waiter',name:'阿福',role:'茶楼店小二',url:'farmer',height:1.7,x:-70,z:-27},{id:'vendor',name:'王掌柜',role:'包子摊主',url:'merchant',height:1.7,x:6.2,z:74,yaw:-Math.PI/2});const stalls=city.marketSpots.slice(2,10);
 for(const [i,spot] of stalls.entries()){
  const side=Math.sign(spot.x),buyerX=spot.x-side*1.4;
  specs.push({id:'seller'+i,name:['包子摊主','果品掌柜','布商','茶饮摊主'][i%4],role:'集市商贩',shop:true,url:'merchant',height:1.65,x:spot.x,z:spot.z,yaw:spot.angle});
  specs.push({id:'buyer'+i,name:'采买街坊',role:'集市顾客',url:'farmer',height:1.65,x:buyerX,z:spot.z-1,path:[[buyerX,spot.z-1],[buyerX,spot.z+.8]],speed:1.6});
 }
 const fitUniform=await palaceUniform();
 for(const [index,[x,z]] of [[3.7,-26.1],[25.1,-13.0],[59.5,-38.1],[18.5,-38.3]].entries()){
  for(const side of [-1,1])specs.push({id:'imperial-'+index+'-'+side,name:'宫门宿卫',role:'含元殿宿卫',extra:true,station:true,url:'guard',height:1.87,x:side*x/1.3,z:z/1.3,yaw:-side*.12});
 }
 for(const [post,x,z,line] of [
  ['殿前宿卫',10,-41.3,'前面是含元殿。沿中间的石阶上去，留心脚下的门槛。'],
  ['翼台禁卫',39,-38,'从这里向南望，两边的楼梯都能回到广场。'],
  ['御阶侍卫',12,-45,'请从阶旁通行。等宫灯亮起，我们才换下一班。']
 ]){
  for(const side of [-1,1]){
   const flank=side<0?'西':'东';
   specs.push({id:'terrace-'+post+'-'+side,name:flank+post,role:'皇城值守',line,
    station:true,url:'guard',height:1.87,x:side*x/1.3,z:z/1.3,yaw:-side*.16});
  }
 }
 for(const s of specs){Object.assign(s,expandWorld(s.x*1.3,s.z*1.3));if(s.path)s.path=s.path.map(([x,z])=>{const p=expandWorld(x*1.3,z*1.3);return [p.x,p.z];});}
 // These routes are world coordinates from the southern district's walkable height field.
 const southernResidents=[
  ['罗嫂','布行伙计','merchant',4,280,4,286,'那匹青布晾好了，正要送去裁衣。'],
  ['陈五','送货脚夫','farmer',-12,292,-12,298,'趁着街上人少，多送一趟货。'],
  ['魏伯','守门人','guard',10,286,10,292,'进了门往前走，就是新城的十字街。'],
  ['小荻','采花童','girl',-6,318,-6,324,'你看，篮子里还留着两枝新花。'],
  ['林掌柜','香料商','merchant',8,346,8,352,'这袋桂皮，隔着纸包也闻得出来。'],
  ['许墨','抄书人','official',-8,372,-8,378,'我在找一方新砚，旧的磨出了个浅窝。'],
  ['阿槿','绣娘','merchant',6,408,6,414,'今日绣一双燕子，配春衣正好。'],
  ['石安','铺路匠','farmer',-6,438,-6,444,'昨日补的石缝，今早已经干透了。'],
  ['杜巡丁','巡街人','guard',6,472,6,478,'过十字路口时留心来马。'],
  ['小满','放学的孩子','girl',-4,514,-4,520,'先生让我数清这条街上有几座门楼。'],
  ['沈婆婆','卖茶人','merchant',-106,388,-100,388,'歇歇脚吧，炉上的水刚开。'],
  ['卢青','木作学徒','farmer',-78,388,-72,388,'师傅让我来量铺门的尺寸。'],
  ['郑书办','账房先生','official',-46,392,-40,392,'等这笔账结了，我也去街口喝碗茶。'],
  ['玉笙','丝线商','merchant',42,384,48,384,'同样一束青丝，到了太阳底下颜色就亮了。'],
  ['陆平','驿卒','guard',74,392,80,392,'我来替驿站取信，稍后还要回去喂马。'],
  ['小荷','卖花姑娘','girl',110,386,116,386,'这一束是留给巷口阿婆的。'],
  ['何九','竹匠','farmer',-72,312,-66,312,'好竹篾得顺着纹理劈。'],
  ['苏娘','点心铺东家','merchant',76,312,82,312,'新蒸的糕点出笼时，整条巷子都能闻见。'],
  ['方砚','教书先生','official',-68,470,-62,470,'学生们今天学的是二十四节气。'],
  ['周禾','菜农','farmer',68,474,74,474,'刚送完一担新菜，正想在街口坐坐。']
 ];
 if(city.courtyard)for(const [index,[name,role,url,x,z,ex,ez,line]] of southernResidents.entries()){
  specs.push({id:'south-resident-'+(index+1),district:'south',name,role,url,line,x,z,
   height:({girl:1.34,guard:1.86,official:1.77,farmer:1.69,merchant:1.65})[url],
   path:[[x,z],[ex,ez]],speed:.65+(index%4)*.14});
 }
 // Surveyed in final world coordinates, including the northern precinct and southern extension.
 const openSpaceResidents=[
  ["陈砚秋","访友书生","official",162,-76,166,-76,"穿过这座院门，就到朋友家了。"],
  ["柳絮","绣线商","merchant",152,-45,156,-45,"今早的线刚染好。"],
  ["韩青","学徒","farmer",179,-8,183,-8,"我正沿街认各家的铺号。"],
  ["小筠","街坊孩童","girl",147,15,147,19,"这条街最先听见卖糖的吆喝。"],
  ["杜蓉","采荷人","merchant",-160,-127,-156,-127,"岸边的新荷露出了叶尖。"],
  ["周石","修桥匠","farmer",-126,-130,-122,-130,"石栏的榫口刚刚校好。"],
  ["阿蒲","拾花童","girl",-172,-55,-168,-55,"风从湖面过来，连花香都带来了。"],
  ["黎舟","船家","farmer",-139,-29,-139,-25,"今天湖面平，午后好行船。"],
  ["许安","巡城卫","guard",-91,-13,-87,-13,"清早开门，暮鼓归营。"],
  ["郑槐","值日书吏","official",89,-14,93,-14,"我要赶在午前送到这封文书。"],
  ["孙桐","园丁","farmer",-45,-145,-41,-145,"北墙根的老树今年又长高了。"],
  ["陶琬","抄经人","merchant",37,-145,41,-145,"出门散散步，回去落笔更稳。"],
  ["小枣","赶集孩童","girl",-83,80,-79,80,"我替家里看看今天的新枣。"],
  ["范泉","茶商","merchant",75,107,75,111,"过了街口便能闻见新焙的茶。"],
  ["罗望","挑担人","farmer",-113,128,-109,128,"挑担走大路，石板平稳。"],
  ["霍宁","巡街卫","guard",119,53,123,53,"马匹多的街口，大家慢些走。"],
  ["宋连","木匠","farmer",-53,311,-49,311,"我的铺子里还留着一块好榆木。"],
  ["叶蓁","戏班伶人","merchant",-56,119,-52,119,"再过一折便轮到我上场，先在台前听听板眼。"],
  ["白墨","账房","official",-86,465,-82,465,"午后得回去核一遍账册。"],
  ["小豆","新城孩童","girl",4,434,8,434,"我认得这条街上每一棵树。"]
 ];
 for(const [i,[name,role,url,x,z,ex,ez,line]] of openSpaceResidents.entries()){
  specs.push({id:'open-space-'+(i+1),district:'open',name,role,url,line,x,z,
   height:({girl:1.32,guard:1.85,official:1.76,farmer:1.70,merchant:1.65})[url],
   path:[[x,z],[ex,ez]],speed:.76+(i%5)*.085});
 }
 function residentOptions(role,seed){
  const rig=role==='merchant'||role==='official'?role+'-rig':role;
  return {url:'assets/residents/'+rig+'.glb?v=86',walkStyle:role,walkSeed:(seed*.61803398875)%1};
 }
 // The blue stage robe belongs to the opera troupe. Other townspeople use ordinary street clothes.
 for(const spec of specs){
  if(spec.url==='merchant'&&spec.name!=='叶蓁'){
   spec.url=/嫂|娘|婆婆|阿槿|柳絮|杜蓉|陶琬|玉笙/.test(spec.name)?'girl':'farmer';
  }
 }
 for(const [index,post] of (city.campPosts??[]).entries()){
  specs.push({...post,id:'camp-sentry-'+index,name:post.flank<0?'左队营兵':'右队营兵',role:'会街营兵',line:'此处是会街军营，入营可从两队之间通行。',district:'camp',station:true,fairFixed:true,extra:true,url:'guard',height:1.73+(index*7%13)*.01});
 }
 for(const [i,post] of city.watchPosts.entries()){
  specs.push({...post,id:'gate-watch-'+i,name:post.gate+(post.side<0?'左卫':'右卫'),role:'值门军士',district:'gate',station:true,fairFixed:true,extra:true,url:'guard',height:1.79+(i%4)*.025});
 }
 specs.find(n=>n.id==='imperial-0--1').extra=false;
 specs.push({id:'minister',name:'顾衡',role:'京畿赈务使',url:'official-rig',x:-8,z:294,height:1.78,line:'我在核对各棚报来的领粮数。'});
 const npcs=[];let loaded=0;
 await Promise.all(specs.map(async (spec,index)=>{try{const actor=await loadActor(scene,{...(spec.path?residentOptions(spec.url,index):{url:'assets/residents/'+spec.url+'.glb?v=86'}),height:spec.height,groundAt:city.groundAt,carry:spec.carry});if(spec.station)fitUniform(actor);actor.root.position.set(spec.x,0,spec.z);actor.root.rotation.y=spec.yaw??(spec.id==='official'?-Math.PI/2:0);if(spec.station||spec.district)actor.update(.016,0,0);const npc={...spec,actor,targetIndex:1};npcs.push(npc);onProgress(++loaded,specs.length);}catch(e){console.error('NPC '+spec.id,e);throw e;}}));
 // Several extra citizens reuse the supplied rigged assets, with distinct routes and heights.
 for(const [i,url,height,x,a,b]of [[0,'farmer',1.7,-60,47,52],[1,'guard',1.88,9,-110,-88],[2,'girl',1.25,42,77,89],[3,'farmer',1.6,-91,62,67]]){
  const actor=await loadActor(scene,{...residentOptions(url,i+specs.length),height,groundAt:city.groundAt,carry:url==='girl'});const start=expandWorld(x*1.3,a*1.3),end=expandWorld(x*1.3,b*1.3);actor.root.position.set(start.x,0,start.z);npcs.push({id:'citizen'+i,name:['挑担少年','北街巡守','看灯的孩子','赶集少年'][i],role:'京城百姓',url,actor,path:[[start.x,start.z],[end.x,end.z]],speed:url==='girl'?1.55:1.85,targetIndex:1,extra:true});}
 await fillMarkets(scene,city,npcs,parkedHorse);
 const fair=await addFair(scene,city,npcs,parkedHorse);
 settleResidents(city,npcs,parkedHorse);
 // The stage is built below a scaled map group. Keep the same actor and world pose
 // while giving physics, dialogue and the crowd index a common coordinate system.
 if(city.stageResident){
  const singer=city.stageResident;
  scene.attach(singer.actor.root);singer.x=singer.actor.root.position.x;singer.z=singer.actor.root.position.z;
  // Measured at the performer's foot and shoulders, down the west steps into the lane.
  singer.path=[[-55.9,110.9],[-57.34,110.42],[-58.78,110.42],[-59.5,109.94],[-60.94,109.94],[-62.38,109.94],[-63.82,109.94],[-65.26,109.94],[-66.7,109.22],[-68.14,107.78],[-69.58,106.34],[-71.02,104.9],[-72.46,103.46],[-73.9,102.02],[-75.34,100.58],[-76.54,99.38]];singer.pathDirection=1;
  singer.targetIndex=1;singer.speed=.96;singer.pauseUntil=4;
  const gait=await residentWalk('crowd1',singer.actor,singer.height,(x,z)=>city.groundAt(x,z,singer.actor.root.position.y),[],0);
  let walking=false;
  singer.actor={...gait,update(dt,speed,time){
   if(singer.flight||speed>.035){walking=true;gait.update(dt,speed,time);return;}
   if(walking){for(const b of Object.values(gait.bones))b.bone.quaternion.copy(b.rest);walking=false;}
   singer.perform(time);
  }};
  npcs.push(singer);
 }
 return {...residentsInSpace(city,npcs,parkedHorse),fair};
}
export function residentsInSpace(city,npcs,parkedHorse){
 // Three updates invisible descendants during its world-matrix pass. Resume from
 // the current root transform when a distance-culled resident comes back into view.
 for(const npc of npcs){
  const root=npc.actor.root;
  if(root.updateMatrixWorld===T.Object3D.prototype.updateMatrixWorld){
   root.updateMatrixWorld=function(force){
    if(this.visible)T.Object3D.prototype.updateMatrixWorld.call(this,force);
   };
  }
 }
 const traffic=streetTraffic(city,npcs,parkedHorse),seekCover=shelterMovement(city,traffic,parkedHorse);
 function update(frameDt,time,viewer,onFootfall,horse){
  traffic.refresh(viewer,horse);
  for(const npc of npcs){
  let dt=frameDt;
  if(npc.vital?.down||npc.flight){
   if(npc.weatherTrip)seekCover.cancel(npc);
   releaseUmbrellaPose(npc);if(npc.rainUmbrella)npc.rainUmbrella.visible=false;
   if(npc.vital?.down){npc.actualSpeed=0;resetFlightPose(npc);continue;}
   if(updateFlight(npc,city,traffic,parkedHorse,dt,time))continue;
  }
  if(npc.inConversation){
   if(!npc.station&&!npc.fairFixed&&npc.id!=='rider'){
    const root=npc.actor.root,heading=Math.atan2(viewer.x-root.position.x,viewer.z-root.position.z);
    root.rotation.y+=Math.atan2(Math.sin(heading-root.rotation.y),Math.cos(heading-root.rotation.y))*(1-Math.exp(-4*dt));
   }
   npc.actor.update(dt,0,time);continue;
  }
  if(npc.awaitEscortContact&&viewer&&npc.actor.root.position.distanceTo(viewer)<5)npc.awaitEscortContact=false;
  if(npc.id==='minister'&&city.storyEscort&&!npc.awaitEscortContact){accompany(npc,city,viewer,dt,time);traffic.track(npc);continue;}
  if(npc.district&&viewer){
   const distance=Math.hypot(npc.actor.root.position.x-viewer.x,npc.actor.root.position.z-viewer.z);
   npc.actor.root.visible=distance<(npc.model!==undefined?72:120);
   if(npc.model!==undefined&&npc.actor.root.visible&&distance>(horse?34:12)&&!npc.yielding){
    npc.elapsed=(npc.elapsed??0)+frameDt;
    if(npc.elapsed<(distance>34?.17:.075))continue;
    dt=Math.min(npc.elapsed,.24);npc.elapsed=0;
   }
   if(!npc.actor.root.visible)continue;
  }
  if(npc===city.stageResident&&npc.path?.length>2){
   const root=npc.actor.root,p=root.position,goal=npc.path[npc.targetIndex];
   const dx=goal[0]-p.x,dz=goal[1]-p.z,d=Math.hypot(dx,dz);
   let speed=0;
   if(time>=npc.pauseUntil){
    if(d<.0001){
     const end=npc.targetIndex===0||npc.targetIndex===npc.path.length-1;
     if(end){npc.pathDirection=-npc.pathDirection;npc.pauseUntil=time+5;}
     npc.targetIndex+=npc.pathDirection;
    }else{
     const facing=Math.atan2(dx,dz),turn=Math.atan2(Math.sin(facing-root.rotation.y),Math.cos(facing-root.rotation.y));
     root.rotation.y+=Math.sign(turn)*Math.min(Math.abs(turn),dt*3.5);
     const step=Math.min(d,dt*npc.speed*Math.max(0,Math.cos(turn)));
     const x=p.x+dx*step/d,z=p.z+dz*step/d,y=city.groundAt(x,z,p.y);
     if(step>.00001&&clearBody(city,x,z)&&Math.abs(y-p.y)<=.46&&city.canStep?.(p.x,p.z,x,z,p.y)!==false&&!traffic.crowded(npc,x,z)&&!parkedHorse?.(x,z,p.y)){
      p.set(x,y,z);traffic.track(npc);speed=step/dt;
     }
    }
   }
   npc.actualSpeed=speed;npc.actor.update(dt,speed,time);continue;
  }
  if(npc===city.stageResident&&!npc.path){npc.actor.update(dt,0,time);continue;}
  releaseUmbrellaPose(npc);
  if(traffic.avoidance(npc,horse,time,dt)){holdUmbrella(npc,city.weather?.wet);traffic.track(npc);continue;}
  if(seekCover(npc,time,dt)){holdUmbrella(npc,city.weather?.wet);continue;}
  if(npc.station){if(npc.standRecovery>0){npc.actor.update(dt,0,time);npc.standRecovery-=dt;}npc.actor.root.rotation.y=npc.yaw;watch(npc.actor,time+npc.x*.37+npc.z*.11);continue;}
  let moved=0, turn=0;
  if(npc.browseYaw!=null&&npc.pauseUntil>time){
   const root=npc.actor.root,err=Math.atan2(Math.sin(npc.browseYaw-root.rotation.y),Math.cos(npc.browseYaw-root.rotation.y));
   const delta=Math.sign(err)*Math.min(Math.abs(err),dt*1.5);root.rotation.y+=delta;turn=delta/Math.max(.001,dt);
  }
  if(npc.path && !(npc.pauseUntil>time) && dt>0){
   const root=npc.actor.root, p=root.position, target=npc.path[npc.targetIndex];
   const dx=target[0]-p.x, dz=target[1]-p.z, distance=Math.hypot(dx,dz);
   if(distance>.018){
    const heading=Math.atan2(dx,dz), error=Math.atan2(Math.sin(heading-root.rotation.y),Math.cos(heading-root.rotation.y));
    const delta=Math.sign(error)*Math.min(Math.abs(error),dt*Math.min(3.1,.45+4*Math.abs(error)));
    root.rotation.y+=delta;turn=delta/dt;
    const aligned=Math.max(0,Math.cos(error))**4;
    const desired=aligned*Math.min(npc.speed,Math.sqrt(2*1.65*distance));
    const speed=npc.actualSpeed||0;
    const step=Math.min(distance,Math.max(0,speed+Math.max(-1.95*dt,Math.min(1.45*dt,desired-speed)))*dt);
    const x=p.x+dx*step/distance,z=p.z+dz*step/distance;
    if(step>0&&clearBody(city,x,z)&&city.canStep?.(p.x,p.z,x,z,p.y)!==false&&Math.abs(city.groundAt(x,z,p.y)-p.y)<=.32&&!parkedHorse?.(x,z,p.y)){
     let nx=x,nz=z;
     if(traffic.crowded(npc,nx,nz)){
      const right=npc.passingSide??1;
      for(const angle of [right*.84,-right*.84,right*1.46,-right*1.46]){
       const sx=p.x+Math.sin(heading+angle)*step,sz=p.z+Math.cos(heading+angle)*step;
       if(!clearBody(city,sx,sz)||parkedHorse?.(sx,sz,p.y)||city.canStep?.(p.x,p.z,sx,sz,p.y)===false||
          Math.abs(city.groundAt(sx,sz,p.y)-p.y)>.32||traffic.crowded(npc,sx,sz))continue;
       nx=sx;nz=sz;npc.passingSide=Math.sign(angle);break;
      }
     }
     if(!traffic.crowded(npc,nx,nz)){p.x=nx;p.z=nz;traffic.track(npc);moved=step/dt;}
    }
    else if(step>0){npc.targetIndex=1-npc.targetIndex;npc.pauseUntil=time+.75;}
   }else{
    npc.targetIndex=1-npc.targetIndex;
    npc.pauseUntil=time+(npc.browseYaw!=null?2.8+npc.phase*2:0)+(npc.id.startsWith('buyer')||npc.district==='south'?2.2:.35)+Math.abs(Math.sin(npc.path[0][0]))*.8;
   }
  }
  npc.actor.update(dt,moved,time,npc.path?turn:0);npc.actualSpeed=moved;
  const beat=npc.actor.footBeat;
  if(onFootfall&&viewer&&moved>.2&&npc.footBeat!==undefined&&beat!==npc.footBeat){
   const p=npc.actor.root.position,distance=p.distanceTo(viewer);
   if(distance<7)onFootfall(p.x-viewer.x,p.z-viewer.z,distance);
  }
  npc.footBeat=beat;
 }}
 return {npcs,update,blocksMove:traffic.blocksMove};
}
export const storySteps=[
 {npc:'girl',objective:'在灯会街找到阿梨，问问她为何发愁。',title:'一盏未亮的灯',text:'今晚庙会要挂祈福灯，可我的灯骨断了。爹爹出远门前说，灯亮起来，他就认得回家的路。你能帮我修好吗？',action:'答应帮她修灯',item:'破损花灯'},
 {npc:'farmer',objective:'找农家少年小禾，借一段结实的竹篾。',title:'竹篾与归途',text:'修灯要有韧性的竹篾。我刚从村里带来一捆，给你两片。周铁匠在内城东边，他能打一个小铁扣把灯骨接牢。',action:'收下竹篾',item:'细竹篾'},
 {npc:'smith',objective:'去铁匠铺，请周铁匠修好灯骨。',title:'炉边的约定',text:'好竹篾！我打只轻巧的铁扣，夹住断口。街里这些灯，照的都是各家的念想。灯皮还缺一条红绸，去问问裁缝铺的柳娘。',action:'收下修好的灯骨',item:'修复灯骨'},
 {npc:'merchant',objective:'去裁缝店找柳娘，补好花灯红绸。',title:'红绸针脚',text:'这块红绸原是给小女做衣裳留下的，正好给灯收边。我再绣一朵小花。庙会用火要登记，带着灯去正阳门找沈主簿吧。',action:'接过红绸花灯',item:'红绸花灯'},
 {npc:'official',objective:'去正阳门找沈主簿，领取灯会凭帖。',title:'城门灯帖',text:'替孩子修灯，也是好事。凭帖给你，灯会期间可以通行。去向巡守赵校尉报个名，他正帮庙会照看人流。',action:'领取灯会凭帖',item:'灯会凭帖'},
 {npc:'guard',objective:'向南城巡守赵校尉出示灯会凭帖。',title:'灯下巡城',text:'凭帖看过了。灯市人多，慢些走。南门的陆行舟刚带回一封北边来的家书，你说的那个小姑娘，兴许就是收信的人。',action:'记下信使的消息',item:'信使口信'},
 {npc:'rider',objective:'去南门附近找骑马信使陆行舟。',title:'远路家书',text:'信上写着阿梨的名字，是她爹托我带回来的：“勿念，春暖即归。记得替爹点一盏灯。”劳烦你把家书和灯一同带给她。',action:'收好家书',item:'远方家书'},
 {npc:'girl',objective:'回到灯会街，把花灯和家书交给阿梨。',title:'灯火归京',text:'灯修好了，爹爹也来信了！谢谢你。今晚这盏灯就挂在街口，愿赶路的人都平安归家。你看，整条街都亮起来了。',action:'一起点亮花灯',item:'京城人情 · 完成'},
];
