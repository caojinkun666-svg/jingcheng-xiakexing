import {displayHeroName} from './settings.js?v=155';
import * as T from 'three';
import {loadActor} from './actor-v3.js?v=137';

const skins={
 hero:{name:'原主角'},
 white:{name:'江湖侠客',url:'assets/player-xkx137.glb?v=153',height:1.80},
 guard:{name:'城门士兵',url:'assets/player-guard119.glb',height:1.86}
};
export function setupCharacters(actor,options,onChanged){
 const dialog=document.querySelector('#characters'),status=dialog.querySelector('[role=status]');
 const buttons=Array.from(dialog.querySelectorAll('[data-skin]'));
 const cache=new Map([['hero',{...actor}]]),storageKey='jingcheng.playerSkin';
 let active='hero',loading=false;
 const pending=new Map();
 async function prepare(id){
  if(cache.has(id))return cache.get(id);
  if(!Object.hasOwn(skins,id))throw Error('角色不存在');
  if(!pending.has(id)){
   const work=(async()=>{
    let animations;
    if(id==='guard'){
     const response=await fetch('assets/player-guard54.json');
     if(!response.ok)throw Error('动作载入失败');
     animations=(await response.json()).map(clip=>T.AnimationClip.parse(clip));
    }
    const staged=new T.Group(),next=await loadActor(staged,{...options,...skins[id],authored:true,animations});
    staged.remove(next.root);cache.set(id,next);return next;
   })().finally(()=>pending.delete(id));
   pending.set(id,work);
  }
  return pending.get(id);
 }
 function display(){
  displayHeroName(active==='hero'?'京城侠客':skins[active].name);
  const portrait=buttons.find(b=>b.dataset.skin===active).querySelector('img').src;
  const face=document.getElementById('hero-face');
  if(face.src!==portrait)face.src=portrait;
  for(const button of buttons){
   button.disabled=loading;
   button.setAttribute('aria-pressed',String(button.dataset.skin===active));
  }
 }
 async function select(id,remember=true){
  if(loading||active===id||!Object.hasOwn(skins,id))return;
  loading=true;status.textContent='正在更换…';display();
  try{
   const next=await prepare(id),parent=actor.root.parent;
   actor.cancelPunch();
   next.root.position.copy(actor.root.position);
   // Movement steers the root by its Y angle, including headings beyond 90 degrees.
   next.root.rotation.copy(actor.root.rotation);
   parent.remove(actor.root);parent.add(next.root);
   Object.assign(actor,next);actor.resetSupport();active=id;onChanged();
   if(remember)try{localStorage.setItem(storageKey,id);}catch{}
   status.textContent='已选用'+skins[id].name;
  }catch(error){console.error(error);status.textContent='更换失败，请重试。';}
  finally{loading=false;display();}
 }
 for(const b of buttons)b.addEventListener('click',()=>select(b.dataset.skin));
 display();document.querySelector('#open-characters').disabled=false;
 const cycle=async()=>{
  if(loading)return '正在更换角色…';
  const ids=buttons.map(b=>b.dataset.skin),next=ids[(ids.indexOf(active)+1)%ids.length];
  await select(next);return status.textContent;
 };
 cycle.prepare=prepare;
 cycle.current=()=>loading?null:active;
 cycle.preview=async id=>{await select(id,false);return active===id;};
 cycle.select=async id=>{
  if(!await cycle.preview(id))return false;
  try{localStorage.setItem(storageKey,id);}catch{}
  return true;
 };
 return cycle;
}

