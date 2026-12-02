const key='jingcheng.novice.v1';
const steps=[
 ['move','用 W A S D 走两步。移动鼠标环视，按住 Ctrl 可点击菜单。'],
 ['map','按 M 打开地图。点选地点可传送到附近街道。'],
 ['gate','到南门左卫面前，按 F 递上文牒。'],
 ['inn','去八角酒楼，在门前光柱按 F 入内，找乔掌柜。'],
 ['chief','沿酒楼木梯上二楼，找杜镖头接第一趟镖。'],
 ['done','戏衣镖已接下。出门后跟随地面导视，去裁缝铺找柳娘。']
];
export function setupNoviceGuide(){
 const cue=document.getElementById('step-guide'),map=document.getElementById('map');
 let record=null;
 try{record=JSON.parse(localStorage.getItem(key));}catch{}
 if(!record||!['active','complete','skipped'].includes(record.status))record={status:'active',walked:false,mapped:false};
 let node=null,paused=false,entered=false,last='',distance=0,timer=0,review=-1;
 const store=()=>{try{localStorage.setItem(key,JSON.stringify(record));}catch{}};
 function current(){
  if(review>=0)return steps[review][0];
  if(record.status!=='active'||paused)return '';
  if(node==='gate')return !record.walked?'move':!record.mapped?'map':'gate';
  return ({inn:'inn',playBill:'chief',playPack:'done'})[node]||'';
 }
 function draw(){
  const id=entered?current():'';
  if(id===last)return;last=id;clearTimeout(timer);cue.hidden=!id;
  if(!id)return;
  cue.textContent=steps.find(s=>s[0]===id)[1];cue.dataset.step=id;
  if(id==='done'&&review<0){record.status='complete';store();}
  timer=setTimeout(()=>{cue.hidden=true;if(review>=0){if(++review===steps.length)review=-1;last='';draw();}},review>=0?5000:8500);
 }
 const help=document.getElementById('play-help'),helpButton=document.getElementById('help-entry');
 help.addEventListener('toggle',()=>helpButton.setAttribute('aria-expanded',String(help.open)));
 document.getElementById('hud-controls').addEventListener('click',e=>{
  if(help.open&&!e.target.closest('#help-entry'))help.open=false;
 },true);
 document.getElementById('novice-replay').onclick=()=>{
  clearTimeout(timer);last='';review=0;draw();
 };
 new MutationObserver(()=>{if(map.open&&entered&&record.status==='active'&&!record.mapped){record.mapped=true;store();draw();}}).observe(map,{attributes:true,attributeFilter:['open']});
 return {start(){entered=true;draw();},syncStory(state){node=state.node;paused=!!state.mainPaused;draw();},
 walk(dx,dz){if(!entered||review>=0||current()!=='move')return;distance+=Math.hypot(dx,dz);if(distance>=1.4){record.walked=true;store();draw();}}};
}
