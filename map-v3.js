const world=(key,name,x,z,w,h)=>({key,name,x,z,w,h,url:'assets/'+(['old','overview'].includes(key)?'atlas141-':'atlas49-')+key+'.jpg'});
const interior=(key,name,x0,z0,cols,rows,cell,door,outside)=>({
 key,name,x:x0+(cols-1)*cell/2,z:z0+(rows-1)*cell/2,w:cols*cell,h:rows*cell,
 url:'assets/atlas49-'+key+'.jpg',cols,rows,door,outside
});
const charts=[
 world('overview','全域总图',0,124,600,948),world('old','旧城与皇城',0,-86,590,500),
 world('link','会街商道',0,200,362,126),world('south','南郊新城',0,395,382,384),
 world('court','会街别院',114,195,93,94),world('camp','会街军营',-126,213,93,94),
 interior('reception','皇家待客厅',-12.6,-9.6,211,161,.12,[-11.23,0],'会街别院'),
 interior('wine','酒楼内堂',-11.2,-.98,161,265,.14,[2.94,4.48],'酒楼'),
 interior('palace','皇宫内殿',-12.4,-25.2,123,253,.20,[-.62,21.8],'含元殿'),
 interior('estate','宅院内厅',-3.2,-10,81,251,.08,[-2.3,4],'宅院'),
 interior('tianji','天机阁',-10.22,-8.54,147,123,.14,[0,4.67],'含元殿翼楼'),
 interior('bedroom','寝宫室内',-9.52,-11.2,137,161,.14,[-7.65,0],'寝宫'),
 interior('shrine','南郊佛殿',-12.8,-16.64,311,209,.16,[-11.15,0],'南郊主殿')
];
const within=(p,x,z)=>Math.abs(x-p.x)<=p.w/2&&Math.abs(z-p.z)<=p.h/2;
const project=(p,x,z)=>({u:(x-p.x)/p.w+.5,v:(z-p.z)/p.h+.5});
const unproject=(p,u,v)=>({x:p.x+(u-.5)*p.w,z:p.z+(v-.5)*p.h});
export function createMaps({city,getRoom,leaveRoom,portals,getPlayer,getNPCs,getQuestTarget,isAccepted,getQuestAddress,teleport,toast}){
 const mini=document.querySelector('#minicanvas'),big=document.querySelector('#bigcanvas'),dialog=document.querySelector('#map');
 const pin=new Image();pin.src='assets/quest-pin141.webp';
 const calm=matchMedia('(prefers-reduced-motion: reduce)');
 const questCaption=document.querySelector('#atlas-target');
 const picker=document.createElement('select'),entry=document.createElement('button'),nav=document.createElement('div');
 picker.setAttribute('aria-label','地图区域');entry.textContent='前往室外入口';nav.className='atlas-nav';nav.append(picker,entry);big.before(nav);
 const plan=new Map(charts.map(p=>[p.key,{...p}])),overview=plan.get('overview');
 for(const p of portals.filter(v=>v.mapBase)){const chart=plan.get(p.mapBase);plan.set(p.name,{...chart,key:p.name,mapBase:p.mapBase,name:p.name,outside:p.mapBase==='bedroom'?p.name:p.district});}
 plan.delete('bedroom');plan.delete('wine');
 let selected=overview,timer=0,zoom=1,view={...overview},drag=null,suppressClick=false;
 const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
 function control(text,title,action){
  const button=document.createElement('button');
  button.type='button';button.textContent=text;button.title=title;button.setAttribute('aria-label',title);
  button.onclick=action;nav.append(button);return button;
 }
 const less=control('−','缩小地图',()=>magnify(zoom/1.6));
 const more=control('＋','放大地图',()=>magnify(zoom*1.6));
 const reset=control('全图','显示当前区域全图',()=>magnify(1));
 function limitView(){
  const dx=(selected.w-view.w)/2,dz=(selected.h-view.h)/2;
  view.x=clamp(view.x,selected.x-dx,selected.x+dx);view.z=clamp(view.z,selected.z-dz,selected.z+dz);
 }
 function magnify(value,u=.5,v=.5){
  const anchor=unproject(view,u,v);zoom=clamp(value,1,6);
  const ratio=selected.w/selected.h;
  const widthLimit=Math.min(914,Math.max(120,innerWidth-52));
  const height=Math.min(widthLimit/ratio,innerHeight*.68,Math.max(96,innerHeight-170));
  const width=Math.min(widthLimit,height*ratio*zoom);
  big.style.width=width+'px';big.style.aspectRatio=String(width/height);
  dialog.style.width=Math.min(innerWidth-18,Math.max(365,width+46))+'px';
  view.h=selected.h/zoom;view.w=view.h*width/height;
  view.x=anchor.x-(u-.5)*view.w;view.z=anchor.z-(v-.5)*view.h;limitView();
  less.disabled=reset.disabled=zoom===1;more.disabled=zoom===6;draw(big,true);
 }
 function objective(p){
  const id=getQuestTarget();if(!id)return null;
  const address=getQuestAddress(id);
  if(p.door){
   if(address?.room===p.name){
    const loaded=portals.find(q=>q.name===address.room)?.visitedRoom;
    const person=loaded?.storyPeople?.find(n=>n.id===id);
    if(person?.vital?.down)return null;
    const at=person?.actor.root.position??address;
    return {x:at.x,z:at.z,title:address.room==='酒楼内堂'?(address.level>2?'二楼 · 杜镖头':'一楼 · 乔掌柜'):'宅院门灯'};
   }
   if(getRoom()?.scene.name===p.name)return {x:p.door[0],z:p.door[1],title:'由此出门'};
   return null;
  }
  if(address){
   const portal=portals.find(q=>q.name===address.room);
   return portal?{x:portal.back[0],z:portal.back[1],title:address.room==='酒楼内堂'?'八角酒楼入口':address.room+'入口'}:null;
  }
  const npc=getNPCs().find(n=>n.id===id);
  return npc&&!npc.vital?.down?{x:npc.actor.root.position.x,z:npc.actor.root.position.z,title:npc.name}:null;
 }
 function local(){
  const room=getRoom();if(room)return [...plan.values()].find(p=>p.name===room.scene.name);
  const {x,z}=getPlayer().position;
  for(const key of ['camp','court','link','south','old']){const p=plan.get(key);if(within(p,x,z))return p;}
  return overview;
 }
 function safeLocation(x,z,space=city,allowed=()=>true){
  const fits=(a,b)=>!space.blocked(a,b)&&allowed(a,b);
  if(fits(x,z))return {x,z,adjusted:false};
  const step=space===city?.6:.14,max=space===city?25:1.7;
  for(let r=step;r<=max;r+=step){
   let best;
   for(let i=0;i<36;i++){const a=x+Math.cos(i*Math.PI/18)*r,b=z+Math.sin(i*Math.PI/18)*r;
    if(fits(a,b)&&(!best||space.groundAt(a,b)<space.groundAt(best.x,best.z)))best={x:a,z:b,adjusted:true};}
   if(best)return best;
  }
  return null;
 }
 function reachable(p,x,z){
  if(!p.bits||!within(p,x,z))return false;
  const {u,v}=project(p,x,z),c=Math.floor(u*p.cols),r=Math.floor(v*p.rows),i=r*p.cols+c;
  return c>=0&&c<p.cols&&r>=0&&r<p.rows&&!!(p.bits[i>>3]&(1<<(i&7)));
 }
 function floorOverlay(p){
  const mask=document.createElement('canvas');mask.width=p.cols;mask.height=p.rows;
  const ctx=mask.getContext('2d'),pixels=ctx.createImageData(p.cols,p.rows);
  const free=i=>i>=0&&i<p.cols*p.rows&&Boolean(p.bits[i>>3]&(1<<(i%8)));
  for(let i=0;i<p.cols*p.rows;i++){
   if(free(i))continue;
   const c=i%p.cols;
   const edge=(c>0&&free(i-1))||(c+1<p.cols&&free(i+1))||free(i-p.cols)||free(i+p.cols);
   pixels.data.set(edge?[105,67,36,126]:[64,53,43,50],i*4);
  }
  ctx.putImageData(pixels,0,0);return mask;
 }
 function choose(p){
  selected=p;picker.value=p.key;entry.hidden=!p.door||getRoom()?.scene.name===p.name;
  view={...p};magnify(1);
 }
 function open(){choose(getRoom()?local():overview);if(!dialog.open)dialog.showModal();draw(big,true);}
 function goOutside(x,z){
  const safe=safeLocation(x,z);if(!safe)return false;
  if(getRoom())leaveRoom();teleport(safe.x,safe.z);return true;
 }
 entry.onclick=()=>{const portal=portals.find(q=>q.name===selected.name);if(portal&&goOutside(...portal.back)){dialog.close();toast('已到'+selected.outside+'门前');}};
 for(const p of plan.values()){
  const opt=document.createElement('option');opt.value=p.key;opt.textContent=p.name;picker.append(opt);
  p.image=new Image();p.image.onload=()=>{draw(mini,false);if(dialog.open)draw(big,true);};p.image.src=p.url;
  if(p.cols)fetch(p.key==='shrine'?'assets/atlas55-shrine.bin':'assets/atlas48-'+(p.mapBase??p.key)+'.bin').then(r=>{if(!r.ok)throw Error('地图通行数据缺失');return r.arrayBuffer();}).then(b=>{p.bits=new Uint8Array(b);p.overlay=floorOverlay(p);}).catch(()=>toast(p.name+'通行图载入失败'));
 }
 picker.onchange=()=>choose(plan.get(picker.value));
 window.addEventListener('resize',()=>{if(dialog.open)magnify(zoom);});
 big.addEventListener('wheel',e=>{
  e.preventDefault();const rect=big.getBoundingClientRect();
  magnify(zoom*(e.deltaY<0?1.25:.8),(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height);
 },{passive:false});
 big.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return;
  suppressClick=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx:view.x,cz:view.z};
  big.setPointerCapture(e.pointerId);
 };
 big.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.hypot(dx,dy)<5&&!suppressClick)return;
  suppressClick=true;
  const rect=big.getBoundingClientRect();
  view.x=drag.cx-dx/rect.width*view.w;view.z=drag.cz-dy/rect.height*view.h;limitView();draw(big,true);
 };
 big.onlostpointercapture=()=>{drag=null;};
 big.onclick=e=>{
  if(suppressClick){suppressClick=false;return;}
  const rect=big.getBoundingClientRect(),p=selected,{x,z}=unproject(view,(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height);
  if(p.door){
   if(getRoom()?.scene.name!==p.name){toast('点「前往室外入口」，步行通过殿门即可进入。');return;}
   const dest=safeLocation(x,z,getRoom(),(a,b)=>reachable(p,a,b));
   if(!dest){toast('请点选与入口连通的浅色地面。');return;}
   teleport(dest.x,dest.z);
  }else if(!goOutside(x,z)){toast('请点选道路或空地。');return;}
  dialog.close();toast('已到所选位置。');
 };
 function draw(canvas,large){
  const p=large?selected:local(),actor=getPlayer();if(!p||!actor)return;
  let density=1;
  if(large){
   const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
   density=clamp(window.devicePixelRatio||1,1,2);
   const width=Math.round(rect.width*density),height=Math.round(rect.height*density);
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  }
  const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
  const {x,z}=actor.position,span=p.door?Math.min(22,Math.max(p.w,p.h)*.65):72;
  const frame=large?view:{x,z,w:span,h:span};const screen=(a,b)=>{const q=project(frame,a,b);return [q.u*W,q.v*H];};
  ctx.fillStyle='#e1d3ae';ctx.fillRect(0,0,W,H);
  const [left,top]=screen(p.x-p.w/2,p.z-p.h/2);
  if(p.image?.naturalWidth)ctx.drawImage(p.image,left,top,p.w/frame.w*W,p.h/frame.h*H);
  if(p.overlay)ctx.drawImage(p.overlay,left,top,p.w/frame.w*W,p.h/frame.h*H);
  const same=p.door?getRoom()?.scene.name===p.name:!getRoom();
  const labels=[],font=large?Math.round(14*density):13;
  function dot(a,b,r,c){ctx.beginPath();ctx.arc(a,b,r,0,2*Math.PI);ctx.fillStyle=c;ctx.fill();ctx.strokeStyle='#54442f';ctx.lineWidth=1.4;ctx.stroke();}
  function label(a,b,title){
   const [px,py]=screen(a,b);if(px<0||px>W||py<0||py>H)return;
   ctx.font='600 '+font+'px "Microsoft YaHei", sans-serif';
   const w=ctx.measureText(title).width+12,h=font+9;
   for(const d of [[8,-h],[8,5],[-w-8,-h],[-w-8,5],[7,-h*2]]){
    const l=Math.max(1,Math.min(W-w-1,px+d[0])),t=Math.max(1,Math.min(H-h-1,py+d[1]));
    if(labels.some(b=>l<b[0]+b[2]+2&&l+w>b[0]-2&&t<b[1]+b[3]+2&&t+h>b[1]-2))continue;
    labels.push([l,t,w,h]);ctx.fillStyle='#f6eacff0';ctx.fillRect(l,t,w,h);ctx.fillStyle='#3b2c24';ctx.textBaseline='middle';ctx.fillText(title,l+6,t+h/2);dot(px,py,3,'#8c553e');break;
   }
  }
  if(large){
   if(p.door){label(...p.door,'出口');if(p.key==='shrine')label(16,0,'主佛');}
   else if(p===overview){
    for(const v of city.venues.filter(v=>v.name==='灯会'||v.name==='酒楼'))label(v.entry.x,v.entry.z,v.name==='酒楼'?'八角酒楼':v.name);
    for(const [a,b,t] of [[0,-200,'青羊宫'],[0,-100,'皇城'],[-150,-98,'湖心日晷'],[46,88,'旧城市集'],[0,201,'会街商道'],[-126,213,'军营'],[114,195,'别院'],[5,397,'南郊新城'],[4,524,'南郊主殿']])label(a,b,t);
   }else{
    for(const q of portals.filter(v=>v.mapBase==='bedroom'||v.name==='皇家待客厅'))if(within(p,...q.back))label(...q.back,q.name);
    for(const v of city.venues)if(within(p,v.entry.x,v.entry.z))label(v.entry.x,v.entry.z,v.name);
    for(const g of city.mapGates)if(g.name!=='新城门'&&within(p,g.x,g.z))label(g.x,g.z,g.name);
   }
  }
  const quest=getQuestTarget(),active=isAccepted(),target=objective(p);
  if(!p.door&&p!==overview)for(const n of getNPCs()){
   if(n.extra||n.vital?.down||n.id===quest)continue;
   const pos=n.actor.root.position,[a,b]=screen(pos.x,pos.z);
   if(a>=0&&a<=W&&b>=0&&b<=H)dot(a,b,large?3*density:4,'#ad684a');
  }
  if(same&&within(frame,x,z)){
   const [a,b]=screen(x,z),r=large?Math.max(7,font*.62):16;ctx.save();ctx.translate(a,b);ctx.rotate(-actor.rotation.y);
   ctx.beginPath();ctx.moveTo(0,r);ctx.lineTo(-r*.7,-r*.7);ctx.lineTo(0,-r*.38);ctx.lineTo(r*.7,-r*.7);ctx.closePath();ctx.fillStyle='#62dfdd';ctx.fill();ctx.strokeStyle='#123e43';ctx.lineWidth=large?2:4;ctx.stroke();ctx.restore();
  }
  if(large){
   const caption=target?(active?'当前任务 · ':'可接任务 · ')+target.title:'';
   if(questCaption.textContent!==caption)questCaption.textContent=caption;
   questCaption.hidden=!caption;
  }
  if(target){
   const [px,py]=screen(target.x,target.z);
   const inFrame=within(frame,target.x,target.z)&&within(p,target.x,target.z);
   if(inFrame||(!large&&active)){
    // Work in display pixels so the pin stays legible at any zoom or pixel ratio.
    const unit=large?density:W/(mini.clientWidth||89);
    const size=(large?(active?33:25):(active?18:14))*unit;
    let a=clamp(px,size/2,W-size/2),b=clamp(py,size,H-2*unit);
    if(!inFrame){
     const dx=px-W/2,dy=py-H/2;
     const t=Math.min((W/2-size*.68)/Math.max(.01,Math.abs(dx)),(H/2-size*.68)/Math.max(.01,Math.abs(dy)));
     a=W/2+dx*t;b=H/2+dy*t;
     ctx.save();ctx.translate(a,b);ctx.rotate(Math.atan2(dy,dx));ctx.beginPath();
     ctx.moveTo(size*.64,0);ctx.lineTo(-size*.38,-size*.45);ctx.lineTo(-size*.17,0);ctx.lineTo(-size*.38,size*.45);ctx.closePath();
     ctx.fillStyle='#ffd45a';ctx.fill();ctx.strokeStyle='#522c1d';ctx.lineWidth=2*unit;ctx.stroke();ctx.restore();
    }else{
     ctx.save();
     if(active){
      const pulse=calm.matches ? .45 : (performance.now()%1700)/1700;
      ctx.beginPath();ctx.ellipse(px,py,size*(.25+.34*pulse),size*(.10+.13*pulse),0,0,Math.PI*2);
      ctx.strokeStyle='rgba(130,61,14,'+(.75-.5*pulse)+')';ctx.lineWidth=2.5*unit;ctx.stroke();
      ctx.strokeStyle='#ffdc72';ctx.lineWidth=unit;ctx.stroke();
     }
     if(pin.naturalWidth)ctx.drawImage(pin,a-size/2,b-size,size,size);
     else{dot(a,b-size*.5,size*.42,'#ffcc40');ctx.fillStyle='#4c2818';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.round(size*.66)+'px sans-serif';ctx.fillText('!',a,b-size*.47);}
     ctx.restore();
    }
   }
  }
  if(!large)document.querySelector('#minimap span').textContent=p.name+' · 展开';
 }
 document.querySelector('#minimap').onclick=open;document.querySelector('#mapbtn').onclick=open;document.querySelector('#closemap').onclick=()=>dialog.close();
 return {open,safeLocation,exitPoint:()=>local()?.door,worldToMap:(x,z)=>{const q=project(overview,x,z);return {x:q.u*1254,y:q.v*1254};},
  mapToWorld:(x,y)=>unproject(overview,x/1254,y/1254),update(dt){timer+=dt;if(timer<.14)return;timer=0;draw(mini,false);if(dialog.open)draw(big,true);}};
}
