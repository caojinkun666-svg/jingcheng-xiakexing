import {renderInventory,bindFoodActions,refreshServing} from './inventory.js?v=143';
import {foodByName,fullReserve,normalizeReserve,fullness,condition,effectiveness,replenish,collapse} from './provisions.js?v=128';
import {setupFoodShop} from './food-shop.js?v=128';
import {replyTo} from './npc-lines.js?v=86';
const greeting=n=>replyTo(n,'你好',null,0,null);
import {beats,chapters,errands,escortOrders} from './story-chapters.js?v=155';

const $=id=>document.getElementById(id);
const key='jingcheng.campaign76';
import {setupSavePanel} from './save-panel.js?v=133';
const skills=['智力','敏捷','力量'];
const questNpcIds=new Set([...Object.values(beats).map(b=>b.npc),...errands.flatMap(e=>[e.giver,e.to])]);
const orderAt = new Map(escortOrders.flatMap(order=>order.nodes.map(id=>[id,order])));
const cargoByOrder={play:'costume',seal:'ledger',wage:'wages'};
const loads=new Map(escortOrders.flatMap(order=>order.cargoStages.map(id=>[id,cargoByOrder[order.id]])));
const nextOrder = state => escortOrders.find(order=>!state.escortReceipts.includes(order.id));
const awaitingAcceptance = node => ['gate','job','relief','end'].includes(node);
function totalExperience(state){
  return Math.max(0,Math.floor(Number.isFinite(state.questExperience)?state.questExperience:(Number(state.xp)||0)*10));
}
function rankAt(total){
  // Thresholds rise by forty experience with each level: 100, 140, 180...
  const completed=Math.floor((Math.sqrt(6400+80*total)-80)/40);
  return {level:completed+1,progress:total-(20*completed*completed+80*completed),required:100+40*completed};
}
function freshCampaign(){
 return {escortFlags:[],escortReceipts:[],escortTour:false,node:'gate',mainAccepted:false,cash:100,foodReserve:fullReserve,xp:0,rep:0,memory:'',route:'',items:[],log:[],side:{},skills:Object.fromEntries(skills.map(k=>[k,0]))};
}
function restoreCampaign(saved){
 const fresh=freshCampaign();
 return {...fresh,mainAccepted:!awaitingAcceptance(saved.node),...saved,
  questExperience:totalExperience(saved),foodReserve:normalizeReserve(saved.foodReserve),
  items:(saved.items??[]).map(n=>n==='市集吃食'?'包子':n),skills:{...fresh.skills,...saved.skills},
  escortFlags:Array.isArray(saved.escortFlags)?saved.escortFlags.filter(v=>typeof v==='string'):[],
  escortReceipts:escortOrders.filter(order=>Array.isArray(saved.escortReceipts)&&saved.escortReceipts.includes(order.id)).map(order=>order.id),
  escortTour:!!saved.escortTour&&orderAt.has(saved.node)};
}
function loadState(){
 const fresh=freshCampaign();
 try{
  const saved=JSON.parse(localStorage.getItem(key)||'null');
  if(saved&&(saved.node==='end'||beats[saved.node]))return restoreCampaign(saved);
  const index=Number(localStorage.getItem('jingcheng-story03')),oldCash=localStorage.getItem('jingcheng-cash');
  if(oldCash!==null&&Number.isFinite(+oldCash))fresh.cash=Math.max(0,+oldCash);
  if(Number.isInteger(index)&&index>0){
   const count=Math.min(8,index);
   fresh.node=count===8?'job':'lamp'+count;
   for(let i=0;i<count;i++)fresh.items.push(beats['lamp'+i].actions[0].item);
   fresh.mainAccepted=!awaitingAcceptance(fresh.node);
   fresh.log.push('旧游记接续 · 灯火归京');fresh.xp=count*3;fresh.rep=count;
  }
 }catch{}
 return fresh;
}
export function createStory({getNPCs,onComplete,onReward=()=>{},toast,onLine=()=>{},onChoice=()=>{},onAccept=()=>{},onUpdate=()=>{},onCollapse,clearMovement,capturePlace,restorePlace,escortReady=()=>true}){
 let state=loadState(),speaker=null,tracking=errands.find(j=>j.id===state.tracking)||null;
 state.questExperience=totalExperience(state);
 $('hero-rank').onclick=()=>{clearMovement();$('rank-panel').showModal();};
 function gainExperience(points){
  const before=rankAt(state.questExperience).level;
  state.questExperience+=points;
  const after=rankAt(state.questExperience).level;
  if(after>before&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
    $('hero-rank').animate([{filter:'brightness(1)'},{filter:'brightness(1.85)'},{filter:'brightness(1)'}],950);
  return '经验 +'+points+(after>before?' · 升至 '+after+' 级':'');
 }
 const names={host:'乔掌柜',chief:'杜镖头',home:'宅院门灯',minister:'顾衡','open-space-18':'叶蓁','open-space-8':'黎舟','south-resident-2':'陈五',merchant:'柳娘',smith:'周铁匠',waiter:'阿福'};
 const current=()=>beats[state.node];
 function name(id){return getNPCs().find(n=>n.id===id)?.name||names[id]||id;}
 function unlocked(job){
  if(sideTarget(job))return true;
  return (!job.afterEscort||state.escortReceipts.includes(job.afterEscort))&&(!job.requires||state.side[job.requires]===3)&&state.xp>=(job.needXp||0)&&state.rep>=(job.needRep||0);
 }
 function sideTarget(job){return state.side[job.id]===1?job.to:state.side[job.id]===2?job.giver:null;}
 function target(){return (tracking&&sideTarget(tracking))||(!state.mainPaused&&current()?.npc)||null;}
 function list(parent,lines){parent.replaceChildren(...lines.map(t=>{const e=document.createElement('li');e.textContent=t;return e;}));}
 function button(parent,label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;parent.append(b);return b;}
 function deliveryNotes(id){
  const has=flag=>state.escortFlags.includes(flag);
  if(id==='play')return (has('play.lake')?'沿湖岸借油布护箱':'从茶楼卷棚过街')+'，'+(has('play.rubbing')?'月牙票边拓样留在镖簿里。':'旧运票留在戏班。');
  if(id==='seal')return (has('seal.thread')?'柳娘双线缝匣':'书吏盖骑缝印')+'，'+(has('seal.match')?'南门凭旧票合缝放行。':has('seal.named')?'南门左卫具名作证。':'值房查明了货名。');
  return has('wage.ginger')?'第六封送到粥棚，由沈婆婆亲自领下。':'工单新添了帮工栏，六份工钱各有归处。';
 }
 function renderOrders(){
  const board=$('escort-orders'),active=orderAt.get(state.node),complete=state.node==='end',next=nextOrder(state);
  board.replaceChildren();
  for(const order of escortOrders){
   const card=document.createElement('li'),title=document.createElement('strong'),stamp=document.createElement('span'),route=document.createElement('p');
   const settled=state.escortReceipts.includes(order.id),live=active===order;
   card.dataset.active=String(live);title.textContent=order.name;
   stamp.textContent=settled?'已交割':live?(state.mainPaused?'暂缓':state.node===order.start?'待签单':'走镖中'):complete&&order===next?'可补接':'待托付';
   route.textContent=order.goods+'　·　'+order.from+' → '+order.to;
   card.append(title,stamp,route);
   if(live||settled){
    const notes=document.createElement('small');
    notes.textContent=live?current().objective:deliveryNotes(order.id);
    card.append(notes);
   }
   board.append(card);
  }
  $('take-escort').hidden=!complete||!next;
  if(next)$('take-escort').textContent='补接'+next.name.split(' · ')[0]+' · '+next.goods;
 }
 function update(){
  if(!state.mainAccepted&&(!tracking||!sideTarget(tracking)))tracking=errands.find(job=>sideTarget(job))||null;
  const scene=current(),chapter=scene?.chapter??4,order=orderAt.get(state.node),outstanding=state.node==='end'&&nextOrder(state);
  $('journal-main').hidden=!scene;
  $('cancel-main').hidden=!scene||!state.mainAccepted;
  $('journal-main').textContent=state.mainAccepted?'追踪主线':state.mainPaused?'继续主线':'接取主线';
  $('quest-title').textContent=(tracking&&sideTarget(tracking)?tracking.name:null)||scene?.title||'京城有家';$('quest-count').textContent=order?order.name.split(' · ')[0]:scene?['序章','一章','二章','三章','终章'][chapter]:'已通关';
  $('quest-text').textContent=tracking&&sideTarget(tracking)?'去找'+name(sideTarget(tracking))+'，可以到游记切回主线。':state.mainPaused?'已取消当前主线，可在游记中继续。':scene?.objective||(outstanding?'京畿镖局尚有未结的委托。翻开游记，查看镖单。':'灯已挂在宅院。还可以四处走走，接些街坊差事。');
  $('inventory').textContent='';$('restart-story').hidden=!!scene;
  $('journal-heading').textContent=state.escortTour?'京畿镖局续单':scene?chapters[chapter]:'京城有家';
  renderOrders();
  $('journal-now').textContent=scene?.objective||'你在京城有了自己的家。';
  $('journal-purse').textContent=state.cash+' 文 · 历练 '+state.xp+' · 声望 '+state.rep;
  $('journal-skills').textContent='历练专长　'+skills.map(k=>k+' +'+state.skills[k]).join('　');
  const jobs=$('journal-jobs');jobs.replaceChildren();
  for(const job of errands){const to=sideTarget(job);if(!unlocked(job))continue;if(to){button(jobs,job.name+' · 找'+name(to),()=>{tracking=job;save();$('story-journal').close();});
    button(jobs,'取消「'+job.name+'」',()=>{delete state.side[job.id];if(tracking===job)tracking=null;save();toast('已取消'+job.name+'，可向委托人重新接取');});}
   else if(state.side[job.id]===3&&!job.repeat){const p=document.createElement('p');p.textContent=job.name+' · 已办妥';jobs.append(p);}
   else{const p=document.createElement('p');p.textContent=job.name+' · 可询问'+name(job.giver);jobs.append(p);}
  }
  list($('journal-log'),state.log.slice(-7).reverse());list($('journal-items'),state.items);
  renderInventory(state.items,state.cash);
  renderVitals();
  const {level,progress,required}=rankAt(totalExperience(state));
  $('rank-value').textContent=$('hero-level').textContent=level;
  $('rank-progress').textContent=progress+' / '+required;
  $('rank-meter').max=required;$('rank-meter').value=progress;
  const label='侠客等级 '+level+'，经验 '+progress+' / '+required;
  $('hero-rank').title=label;$('hero-rank').setAttribute('aria-label',label+'，查看详情');
  $('hero-rank').style.setProperty('--progress',(progress/required*360)+'deg');
  onUpdate(state);
 }
 function persist(){
   if(state.place){const place=capturePlace?.();if(place)state.place=place;}
   state.tracking=tracking?.id||null;try{localStorage.setItem(key,JSON.stringify(state));}catch{toast('本次进度暂存在此页面，浏览器未能写入存档。');}}
 function save(){persist();update();}
 let hungerWarned=false;
 function renderVitals(){
   const seconds=state.foodReserve, value=fullness(seconds), ability=condition(seconds);
   const meter=$('hero-fullness');
   meter.textContent=value?value+'/100':'空腹 '+Math.ceil(seconds)+'秒';
   meter.dataset.low=String(value<60);
   $('food-meter').value=value;$('food-number').value=value+'/100';$('hunger-hud').classList.toggle('hungry',value<60);
   $('hunger-advice').hidden=value>=60;
   if(value<60&&!hungerWarned)toast('饱食度低于 60，去商店购买食物，再到背包点击「食用」。');
   hungerWarned=value<60;
   for(const id of ['wit','agility','power'])$('hero-'+id).textContent=ability;
   if($('pack').open)refreshServing();
 }
 function buy(name){
   const food=foodByName.get(name);
   if(!food||state.cash<food.price)return false;
   state.cash-=food.price;state.items.push(food.name);save();return true;
 }
 function eat(name){
   const food=foodByName.get(name),index=state.items.indexOf(name);
   if(!food||index<0||fullness(state.foodReserve)>=100)return;
   state.items.splice(index,1);state.foodReserve=replenish(state.foodReserve,food);
   save();
   $('meal-receipt').textContent='已食用'+name+'，饱食度 '+fullness(state.foodReserve)+'/100';
 }
 function advanceHunger(dt){
   const last=state.foodReserve;
   state.foodReserve=Math.max(0,last-dt);
   if(state.foodReserve===0){
     const loss=collapse(state);save();onCollapse();
     toast('街坊送你回了南门。损失 '+loss.cash+' 文、名声 '+loss.rep+'、历练 '+loss.xp+'。饱食度恢复至 40。');
     return;
   }
   if(Math.ceil(last)===Math.ceil(state.foodReserve))return;
   const h=fullness(state.foodReserve);
   if(fullness(last)!==h||!h)renderVitals();
   if(Math.floor(last/10)!==Math.floor(state.foodReserve/10))persist();
   if(h!==fullness(last)&&(h===20||h===0))toast(h?'肚子饿了，可以打开背包吃些东西。':'已经空腹，再过两分钟会饿倒。打开商店或背包可以补充吃食。');
 }
 bindFoodActions({eat,reserve:()=>state.foodReserve});
 setupFoodShop(()=>state,buy,clearMovement);
 $('open-pack').addEventListener('click',()=>{$('meal-receipt').textContent='';refreshServing();});
 window.addEventListener('pagehide',persist);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)persist();});
 function award(skill){if(skills.includes(skill))state.skills[skill]++;else if(skill==='声望')state.rep++;}
 function close(){$('talk').close();speaker=null;}
 let inspectTimer;
 function inspectEvidence(fn){
   $('talk-action').disabled=true;
   for(const btn of $('story-choices').querySelectorAll('button'))btn.disabled=true;
   $('talk-text').textContent='正在核对证物……';
   inspectTimer=setTimeout(()=>{
     $('talk-action').disabled=false;
     if($('talk').open)fn();
   },1400*(2-effectiveness(state.foodReserve)));
 }
 function advance(scene,action){
  if(state.node!==scene.id||state.mainPaused||(action.requiresEscortFlag&&!state.escortFlags.includes(action.requiresEscortFlag)))return;
  const order=orderAt.get(scene.id);
  const settling=order&&!order.nodes.includes(action.next);
  if(settling&&state.escortReceipts.includes(order.id))return;
  const backToLedger=settling&&state.escortTour;
  if(scene.id==='escort'&&!escortReady()){toast('顾衡还在跟上来，等他到阶前再交底册。');return;}
  if(state.cash+(action.reward||0)<0){$('talk-text').textContent='掌柜替你留着钥匙。还差 '+(-action.reward-state.cash)+' 文，去周铁匠处接短镖，或帮街坊办事就能凑齐。';onLine(speaker,$('talk-text').textContent);return;}
  const receipt=gainExperience(30),giver=speaker,newItem=action.item&&!state.items.includes(action.item)?action.item:null;
  state.cash+=action.reward||0;state.xp+=3;state.rep++;award(action.skill);
  if(newItem)state.items.push(newItem);
  if(action.route)state.route=action.route;if(action.memory)state.memory=action.memory;
  if(action.escortFlag&&!state.escortFlags.includes(action.escortFlag))state.escortFlags.push(action.escortFlag);
  if(settling)state.escortReceipts.push(order.id);
  if(backToLedger)state.escortTour=false;
  const money=action.reward||0;
  const rewards=[receipt,'名声 +'+(action.skill==='声望'?2:1)];
  if(newItem)rewards.push('获「'+newItem+'」');
  const details=rewards.join(' · ');
  const payment=money?' · '+(money>0?'所得 ':'支出 ')+Math.abs(money)+' 文':'';
  state.log.push(scene.title+' · '+(settling?'交割'+order.goods:action.label)+'　'+details+payment);
  state.node=backToLedger?'end':action.next;state.mainAccepted=!awaitingAcceptance(state.node);tracking=null;
  save();close();
  if(backToLedger&&!$('story-journal').open)$('story-journal').showModal();
  const acceptance=order?.start===scene.id?'delivery':['gate','lamp0','job','relief'].includes(scene.id)?scene.id:null;
  if(acceptance)onAccept(acceptance);
  if(scene.id==='lamp7')onComplete();
  const lines={gate:'文牒验过了，进城吧。到八角酒楼找乔掌柜，他认得镖局的人。',inn:'房牌收好。杜镖头在二楼，我替你留着热茶。',playReceipt:'这箱戏衣赶上头场了。辛苦，十六文镖银，请点收。',
    sealReceipt:'有你把关，这本粮簿总算能让人放心了。',wageReceipt:'脚钱一文不少，伙计们托我谢谢你。',
    lamp7:'这一盏能亮起来，也有你的功劳。多谢了！',escort:'底册安全到了。多亏你护我走这一程。'};
  const thanks=lines[scene.id]||(money>0?'辛苦跑这一趟，钱给你点齐了，收好。':money<0?'钱已点清，收据你拿好。':'事情办妥了，多谢相助。');
  onReward({person:giver,title:settling?order.goods+' · 交镖完成':scene.title+' · 已办妥',money,receipt:details,line:thanks,speak:!acceptance});
 }
 function sideActions(npc,options){
  for(const job of errands){
   if(!unlocked(job))continue;
   const status=state.side[job.id]||0;
   if(npc.id===job.giver&&(status===0||(status===3&&job.repeat))){
    options.push([job.name,()=>page(job.name,job.start,[['接下差事',()=>{if(state.side[job.id]===1)return;state.side[job.id]=1;tracking=job;save();close();onAccept(({tea:'tea',purse:'purse',work:'delivery',long:'delivery',playReturn:'delivery',wageReturn:'delivery'})[job.id]||'inquiry');toast('去找'+name(job.to));}]])]);
   }else if(npc.id===job.to&&status===1){
    options.push([job.name,()=>page(job.name,job.found,[['收好，回去复命',()=>{state.side[job.id]=2;tracking=job;save();close();toast('回去找'+name(job.giver));}]])]);
   }else if(npc.id===job.giver&&status===2){
    options.push(['交差 · '+job.name,()=>page(job.name,job.back,[['收下 '+job.pay+' 文',()=>{if(state.side[job.id]!==2)return;const receipt=gainExperience(40);state.side[job.id]=3;state.cash+=job.pay;state.xp+=4;state.rep++;award(job.skill);if(tracking===job)tracking=null;state.log.push('街坊差事 · '+job.name+'　所得 '+job.pay+' 文 · '+receipt);save();close();onReward({person:npc,title:job.name+' · 差事完成',money:job.pay,receipt:receipt+' · '+job.skill+' +1',line:'这趟多亏你。说好的酬劳，拿好！'});}]])]);
   }
  }
 }
 function page(title,body,options){
  $('talk-title').textContent=title;$('talk-text').textContent=body;
  onLine(speaker,body);
  const choices=$('story-choices');choices.replaceChildren();
  const [first,...rest]=options;
  $('talk-action').hidden=!first;
  if(first){$('talk-action').textContent=first[0];$('talk-action').onclick=()=>{onChoice(first[0]);first[1]();};}
  for(const [label,fn] of rest)button(choices,label,()=>{onChoice(label);fn();});
 }
 const streetNews={gate:'「南门左边那位好说话，递文牒给他就是。」',inn:'「闻见酒香没？顺着酒旗进去，一楼门内找姓乔的。」',accounts:'「陈五那天来回跑了六趟。乔掌柜有账，你去八角楼问。」',minister:'「南郊那位大人没坐轿子，亲自在数米袋。」',escort:'「进皇城找西侧宿卫。宫门里有宫门里的规矩，脚夫进不去。」',gift:'「阿梨抱着一盏灯，在灯会街口等了好一会儿了。」',home:'「南城宅院的门环新打过，我还替你试了试，响得很！」'};
 function smallTalk(n){
  const late=(current()?.chapter??4)>=2;
  if(n.id==='host')return state.node==='end'?'「房里那盏灯还亮着？哪天回来吃饭，这儿总有一双筷子。」':late?'「那口粥锅得常搅。你坐一坐，我手上这勺撂不开。」':'「先喝口水。求人带东西的爱坐门边，想安稳吃饭的都上楼。」';
  if(n.extra&&!n.line)return greeting(n);
  if(n.id==='girl')return state.items.includes('京城人情 · 完成')?'阿梨拨了拨灯骨：「听，小铁扣还响呢！」':'她拿手挡着风：「灯骨断在这里了，你瞧。」';
  if(n.id==='south-resident-2'&&late)return '陈五搓着拇指：「这回让我自己看清数目，再按手印。」';
  if(n.id==='chief')return '「从楼上看谁进了门最准。赶镖的先看天，送信的先看桌。」';
  if(n.id==='minister')return '顾衡合上册子：「我正在核对各棚报来的米数。」';
  if(n.id==='home')return '竹钩上留着一圈旧绳印，正好能挂一盏灯。';
  if(n.id==='waiter')return '「炉子上的水刚翻，听戏去得晚也不打紧，靠窗这里还能听见末一折。」';
  if(n.id==='rider'&&state.route==='soup')return '陆行舟拍了拍马颈：「上回你去送粮，让我跟车。记得，我没跟丢。」';
  return n.line||({guard:'「走累了沿墙根歇会儿，记得留开门洞。」',smith:'铁锤停了一拍：「要修东西，还是来问活计？」',merchant:'柳娘把针往衣襟里一别：「说吧，我听着呢。」',farmer:'小禾掰开一根竹篾：「你看，这竹篾劈开才有韧性。」',official:'沈主簿腾出半边桌角：「纸放这里，别让风吹走。」',rider:'「今儿路上风顺，马也少吃了两口沙。」',vendor:'「刚揭笼！热包子拿在手里，走一路都暖。」'}[n.id])||(n.shop?'「挑个刚出锅的吧，三文钱一份。」':late?'「听人说南边在放粮。要是碰见陈五，替我问声好。」':'「酒旗底下常有人等脚夫，你路过时听一耳朵。」');
 }
 function talk(npc){
  speaker=npc;const scene=current();const active=!state.mainPaused&&scene?.npc===npc.id;
  $('talk-name').textContent=npc.name;
  $('talk-role').textContent=npc.role||'';
  $('talk-seal').textContent=Array.from(npc.name)[0]||'京';
  const opts=[];
  if(active){
   for(const action of scene.actions){
     if(action.requiresEscortFlag&&!state.escortFlags.includes(action.requiresEscortFlag))continue;
     const receiptLabel=state.escortTour&&!orderAt.get(action.next)?'结镖，回看镖单簿':action.label;
     const resolve=()=>advance(scene,action);
     const inspect=['accounts','receipt','ticket','reckon'].includes(scene.id);
     opts.push([receiptLabel,inspect?()=>inspectEvidence(resolve):resolve]);
   }
   if(scene.ask)opts.push([scene.ask[0],()=>page(scene.title,scene.ask[1],[['回到正事',()=>talk(npc)]])]);
   if(scene.id==='accounts'&&state.skills['智力']>0)opts.push(['凭查访经验辨认旧墨迹',()=>advance(scene,{label:'对出旧墨，取拓存证',next:'relief',item:'手印拓片',skill:'智力',reward:6})]);
   if(scene.id==='deliver'&&state.skills['力量']>0)opts.push(['扶稳车轴，一并装上铁销',()=>advance(scene,{...scene.actions[0],label:'装好铁销',skill:'力量',reward:42})]);
   if(scene.id==='chase'&&state.skills['敏捷']>0)opts.push(['抢先绕到巷尾拓下车印',()=>advance(scene,{...scene.actions[0],label:'留住车印',skill:'敏捷',reward:30})]);
  }
  if(npc.id==='chief'&&state.node==='end'&&nextOrder(state)){
   opts.push(['看镖局还有哪趟镖',()=>{close();$('story-journal').showModal();$('take-escort').focus();}]);
  }
  sideActions(npc,opts);
  if(npc.id==='open-space-18')opts.push(['留下听一折戏',()=>page('夜渡 · 一折', '叶蓁一人分饰船家和过客。船家唱「灯朝西，水往东」，过客偏说船在赶路。她住了板，忽然朝你一笑：「客官，这船动没动？」',[
   ['水在动，灯还在岸上。',()=>{if(!state.items.includes('戏班折子')){state.items.push('戏班折子');toast(gainExperience(30));award('智力');state.log.push('戏台听折 · 夜渡');save();}page('台口谢幕','她笑着把折子递给你：「是船系着没动。满堂都听锣，就你听见那句灯。」',[['收下折子',close]]);}],
   ['船在摇，怕是开了。',()=>page('一声醒木','她用袖口作缆绳，轻轻一拽：「船若真走了，那盏灯怎么还在眼前？」',[['再听一遍',()=>talk(npc)]])]
  ])]);
  if(npc.id==='waiter')opts.push(['坐一会儿，听茶楼说书',()=>page('临水听书','阿福把热茶撂在桌角。隔壁的说书人说到紧处，醒木迟迟没落，窗下摇橹的人也停下了手。',[['喝完这盏，回到街上',close]])]);
  if(npc.shop)opts.push(['买一个包子 · 3文',()=>{if(!buy('包子')){$('talk-text').textContent='还差几枚铜钱。';onLine(speaker,$('talk-text').textContent);return;}close();toast('包子已收入背包');}]);
  if(!active&&npc.id!=='home')opts.push(['打听街上的消息',()=>page('街坊口信',scene?(streetNews[scene.id]||('「在打听'+name(scene.npc)+'？舆图上的金记号就是。上回见着，还是在那附近。」')):'「八角楼上给你留着座呢。得空就去看看。」',[['道谢',close]])]);
  if(!opts.length)opts.push(['告辞',close]);
  page(active?scene.title:'京城一面',active?(typeof scene.text==='function'?scene.text(state):scene.text):smallTalk(npc),opts);
  if(!$('talk').open)$('talk').showModal();
 }
 $('talk-close').onclick=close;
 $('talk').addEventListener('close',()=>{speaker=null;clearTimeout(inspectTimer);$('talk-action').disabled=false;});
 setupSavePanel({
   clearMovement,
   snapshot(){const place=capturePlace();return place?{...state,tracking:tracking?.id||null,place}:null;},
   remember(place){state.place=place;persist();},
   title:s=>beats[s.node]?.title||(s.node==='end'?'京城有家':''),
   async restore(saved){
     if(!await restorePlace(saved.place))return false;
     state=restoreCampaign(saved);tracking=errands.find(j=>j.id===saved.tracking)||null;
     save();toast('已读取手动存档');return true;
   }
 });
 function openJournal(){clearMovement();if(!$('story-journal').open)$('story-journal').showModal();}
 $('open-journal').onclick=openJournal;
 $('character-journal').onclick=()=>{$('characters').close();openJournal();};
 window.addEventListener('keydown',e=>{
   if(e.code!=='KeyJ'||e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;
   if($('story-journal').open){e.preventDefault();$('story-journal').close();return;}
   if(document.body.classList.contains('at-title')||document.querySelector('dialog[open]'))return;
   e.preventDefault();openJournal();
 });
 $('cancel-main').onclick=()=>{state.mainAccepted=false;state.mainPaused=true;save();toast('已取消主线，可在游记中接续当前进度');};
 $('journal-main').onclick=()=>{const taking=!!current()&&!state.mainAccepted;state.mainPaused=false;state.mainAccepted=!!current();tracking=null;save();$('story-journal').close();if(taking)onAccept('journal');};
 $('take-escort').onclick=()=>{
   const order=nextOrder(state);
   if(state.node!=='end'||!order)return;
   state.escortTour=true;state.node=order.start;state.mainPaused=false;state.mainAccepted=true;tracking=null;
   save();$('story-journal').close();toast(current().objective);
 };
 $('restart-story').onclick=()=>{if(!window.confirm('重新游历将清除本轮剧情、差事和钱袋记录。手动存档会保留。确定重新开始？'))return;localStorage.removeItem(key);localStorage.removeItem('jingcheng-story03');localStorage.removeItem('jingcheng-cash');state=loadState();state.questExperience=totalExperience(state);tracking=null;save();};
 update();return {savePosition(){const p=capturePlace?.();if(p)state.place=p;persist();},isQuestNpc:id=>questNpcIds.has(id),update,talk,advanceHunger,setPet(id){if((state.pet??null)!==id){state.pet=id;save();}},get cargoKey(){return state.mainAccepted&&!state.mainPaused?loads.get(state.node):null;},get actionFactor(){return effectiveness(state.foodReserve);},get target(){return target();},get guideTarget(){return (tracking&&sideTarget(tracking))||(state.mainAccepted&&!state.mainPaused&&current()?.npc)||null;},get stage(){return state.node;},get speaker(){return speaker;},get state(){return state;}};
}
