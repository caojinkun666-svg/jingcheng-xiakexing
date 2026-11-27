import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';

const kinds={
 fox:{name:'狐狸',scale:.72,gap:1.55,walkStride:.102,runStride:1.152,runFrom:.32,runAt:1.15},
 deer:{name:'灵鹿',scale:.68,gap:1.55,walkStride:.105,runStride:1.197,runFrom:.30,runAt:1.05}
};

export function createCompanions(change,toast,clearMovement){
 const panel=document.getElementById('companions'),opener=document.getElementById('open-companions');
 const buttons=[...panel.querySelectorAll('[data-pet]')];
 const loader=new GLTFLoader(),cache=new Map(),trail=[];
 let choice=null,animal=null,spec,world=null,last=null,revision=0;
 function open(){
   if(opener.disabled||document.querySelector('dialog[open]'))return;
   clearMovement();panel.showModal();
 }
 opener.onclick=open;
 for(const b of buttons)b.onclick=()=>change(b.dataset.pet||null);
 function controls(loading=false){
   for(const b of buttons){
     const selected=(b.dataset.pet||null)===choice;
     b.setAttribute('aria-pressed',String(selected));
     b.lastElementChild.textContent=selected?(loading?'正在迎来…':choice?'随行中':'已收起'):b.dataset.pet?'携带':'收起灵宠';
   }
 }
 async function select(id){
   id=Object.hasOwn(kinds,id)?id:null;
   if(id===choice){return;}
   choice=id;const version=++revision;
   animal?.root.removeFromParent();animal=null;world=null;last=null;trail.length=0;
   controls(Boolean(id));if(!id)return;
   try{
     if(!cache.has(id))cache.set(id,loader.loadAsync('assets/pet-'+id+'130.glb?v=132').then(g=>{
       const root=new T.Group();root.name='随行'+kinds[id].name;
       g.scene.scale.setScalar(kinds[id].scale);g.scene.rotation.y=-Math.PI/2;root.add(g.scene);
       g.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
       const mixer=new T.AnimationMixer(g.scene);
       const walk=mixer.clipAction(g.animations.find(clip=>clip.name.endsWith('_Walk')));
       const run=mixer.clipAction(g.animations.find(clip=>clip.name.endsWith('_Run')));
       return {root,mixer,walk,run,phase:0,blend:0};
     }).catch(e=>{cache.delete(id);throw e;}));
     const model=await cache.get(id);if(version!==revision)return;
     animal=model;spec=kinds[id];controls();
   }catch(error){
     if(version!==revision)return;
     console.error(error);change(null);toast('灵宠模型载入失败，可重新选择。');
   }
 }
 function reset(){world=null;trail.length=0;last=null;}
 // Follow the player's travelled route so the animal turns at doors and stair landings.
 function update(scene,space,hero,floor,riding,dt){
   if(!animal)return;
   const root=animal.root,p=hero.position,gap=spec.gap+(riding?1.3:0);
   if(world!==scene||!last||Math.hypot(p.x-last.x,p.z-last.z)>5||Math.abs(floor-last.y)>2.5){
     scene.add(root);world=scene;trail.length=0;
     animal.phase=0;animal.blend=0;
     for(const action of [animal.walk,animal.run])action.reset().play().setEffectiveWeight(0);
     animal.mixer.update(0);
     root.position.set(p.x,floor,p.z);root.rotation.y=hero.rotation.y;
     for(let d=.15;d<=gap;d+=.15){
       const x=p.x-d*Math.sin(hero.rotation.y),z=p.z-d*Math.cos(hero.rotation.y);
       const y=space.groundAt(x,z,root.position.y);
       if(!Number.isFinite(y)||Math.abs(y-root.position.y)>.35||
          space.blocked(x,z,0,root.position.y)||space.canStep?.(root.position.x,root.position.z,x,z,root.position.y)===false)break;
       root.position.set(x,y,z);
     }
     last=new T.Vector3(p.x,floor,p.z);trail.push(last.clone());
   }
   if(Math.hypot(p.x-last.x,p.z-last.z)>.12||Math.abs(floor-last.y)>.16){
     last=new T.Vector3(p.x,floor,p.z);trail.push(last);
   }
   let length=0,previous=root.position;
   for(const point of trail){length+=previous.distanceTo(point);previous=point;}
   const speed=Math.min(14,Math.max(0,(length-gap)*4.5));
   let travel=Math.min(speed*dt,Math.max(0,length-gap));
   let horizontal=0;
   while(travel>.0001&&trail.length){
     const dest=trail[0],dist=root.position.distanceTo(dest);
     if(dist<.001){trail.shift();continue;}
     const step=Math.min(travel,dist);
     const angle=Math.atan2(dest.x-root.position.x,dest.z-root.position.z);
     const delta=angle-root.rotation.y;
     root.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-11*dt));
     horizontal+=step*Math.hypot(dest.x-root.position.x,dest.z-root.position.z)/dist;
     root.position.lerp(dest,step/dist);travel-=step;
     if(step>=dist)trail.shift();
   }
   const pace=dt>0?horizontal/dt:0;
   const target=T.MathUtils.smoothstep(pace,spec.runFrom,spec.runAt);
   animal.blend=T.MathUtils.damp(animal.blend,target,14,dt);
   const stride=T.MathUtils.lerp(spec.walkStride,spec.runStride,animal.blend);
   animal.phase=(animal.phase+horizontal/stride)%1;
   const moving=T.MathUtils.smoothstep(pace,.012,.17);
   // The supplied walk contains two strides. Each run contains one.
   animal.walk.time=animal.phase*animal.walk.getClip().duration/2;
   animal.run.time=animal.phase*animal.run.getClip().duration;
   animal.walk.setEffectiveWeight(moving*(1-animal.blend));
   animal.run.setEffectiveWeight(moving*animal.blend);
   animal.mixer.update(0);
 }
 controls();return {select,open,reset,update};
}
