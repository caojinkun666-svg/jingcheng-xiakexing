const legacyKey='jingcheng.manual129',prefix='jingcheng.manual.slot.';
const stamp=new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
export function setupSavePanel({snapshot,remember,restore,title,clearMovement}){
 const panel=document.getElementById('save-panel'),list=document.getElementById('save-records');
 const feedback=document.getElementById('save-feedback'),create=document.getElementById('new-record');
 const close=panel.querySelector('form button'),world=document.getElementById('world');
 const characters=new Map(Array.from(document.querySelectorAll('button[data-skin]'),b=>[b.dataset.skin,b.textContent.trim()]));
 let busy=false;
 panel.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
 function draw(){
   list.replaceChildren();
   const rows=[];
   for(let i=0;i<localStorage.length;i++){
     const key=localStorage.key(i);
     if(key!==legacyKey&&!key?.startsWith(prefix))continue;
     try{
       const value=JSON.parse(localStorage.getItem(key));
       const record=key===legacyKey?{state:value,time:0}:value;
       if(!record?.state?.place||!title(record.state))continue;
       const time=Number.isFinite(record.time)&&Number.isFinite(new Date(record.time).getTime())?record.time:0;
       rows.push({...record,key,time});
     }catch{}
   }
   rows.sort((a,b)=>b.time-a.time||b.key.localeCompare(a.key));
   for(const [index,row] of rows.entries()){
     const li=document.createElement('li'),body=document.createElement('div'),heading=document.createElement('strong'),info=document.createElement('small');
     heading.textContent=row.key===legacyKey?'旧版手动存档':'存档 '+(rows.length-index)+'　'+(row.time?stamp.format(row.time):'时间未知');
     info.textContent=[characters.get(row.state.place.skin),row.area||row.state.place.room||'京城街区',title(row.state),row.state.cash+' 文',
       ({deer:'灵鹿',fox:'狐狸'})[row.state.pet]||'未携带灵宠'].filter(Boolean).join(' · ');
     body.append(heading,info);const button=document.createElement('button');
     button.type='button';button.textContent='读取';button.setAttribute('aria-label','读取 '+heading.textContent+' '+info.textContent);
     button.onclick=async()=>{
       if(busy)return;
       busy=true;
       const buttons=[create,close,...list.querySelectorAll('button')];
       for(const control of buttons)control.disabled=true;
       feedback.textContent='正在读取…';
       try{
         if(await restore(row.state)){
           panel.close();
           world.focus({preventScroll:true});
         }else feedback.textContent='暂时无法返回该存档地点。';
       }catch{feedback.textContent='读取失败，请重试。';}
       finally{
         busy=false;
         for(const control of buttons)control.disabled=false;
         if(panel.open)button.focus();
       }
     };
     li.append(body,button);list.append(li);
   }
   if(!rows.length){const li=document.createElement('li');li.textContent='还没有手动存档';list.append(li);}
 }
 const open=()=>{
   clearMovement();feedback.textContent='读取将替换当前未保存的进度。';
   try{draw();}catch{feedback.textContent='浏览器暂时无法读取本地存档。';}
   if(!panel.open)panel.showModal();
 };
 create.onclick=()=>{
   if(busy)return;
   const state=snapshot();
   if(!state){feedback.textContent='请等场景切换完毕再保存。';return;}
   try{
     const time=Date.now(),key=prefix+time+'.'+crypto.getRandomValues(new Uint32Array(2)).join('-');
     localStorage.setItem(key,JSON.stringify({state,time,area:state.place.room||document.getElementById('district').textContent}));
     remember(state.place);draw();feedback.textContent='已新建存档';
   }catch{feedback.textContent='浏览器未能保存，请检查本地存储空间。';}
 };
 document.getElementById('save-game').onclick=open;
 document.getElementById('load-manual').onclick=()=>{document.getElementById('story-journal').close();open();};
}
