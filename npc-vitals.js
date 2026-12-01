import * as T from 'three';
import {startFlee,tryRespawn} from './npc-combat-movement.js?v=147';
import {NPC_DEFEAT_SECONDS} from './punch-feedback.js?v=155';

const strikeDamage={fist:20,jian:30,spear:36,'combo-jian':25,'combo-spear':30};

export function vitalsOf(npc){
 if(!npc.vital){
  const armored=npc.station||npc.url==='guard'||npc.model===5||npc.id==='chief'||npc.id==='council-peer';
  const max=armored?140:100;
  npc.vital={hp:max,max,down:false,hidden:false};
 }
 return npc.vital;
}

// One depth-tested marker follows the most recent confirmed hit.
function makeHeadBar(){
 const plane=new T.PlaneGeometry(1,1),geometry=new T.InstancedBufferGeometry();
 geometry.setIndex(plane.index);geometry.setAttribute('position',plane.attributes.position);
 geometry.setAttribute('uv',plane.attributes.uv);
 const instance=new T.InstancedBufferAttribute(new Float32Array(4),4).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('headHP',instance);
 const viewport=new T.Vector2();
 const material=new T.ShaderMaterial({
  uniforms:{viewport:{value:viewport}},transparent:true,depthWrite:false,
  vertexShader:`
   attribute vec4 headHP; uniform vec2 viewport; varying vec2 tile; varying float life;
   void main(){
    tile=uv; life=headHP.w;
    vec4 eye=viewMatrix*vec4(headHP.xyz,1.);
    vec4 clip=projectionMatrix*eye;
    vec2 size=vec2(clamp(66.-2.*abs(eye.z),38.,62.),7.);
    clip.xy+=position.xy*size*(2./viewport)*clip.w;
    gl_Position=clip;
   }`,
  fragmentShader:`
   varying vec2 tile; varying float life;
   void main(){
    float cap=min(tile.x,1.-tile.x)*12.;
    float ridge=abs(tile.y-.5)*2.;
    if(cap<ridge)discard;
    float inner=step(ridge+.23,cap)*step(.17,min(tile.y,1.-tile.y));
    float filled=1.-step(life,clamp((tile.x-.075)/.85,0.,1.));
    vec3 vermilion=mix(vec3(.48,.10,.09),vec3(.89,.40,.23),tile.y);
    vec3 ink=mix(vec3(.10,.16,.14),vermilion,filled);
    gl_FragColor=vec4(mix(vec3(.88,.72,.43),ink,inner),.97);
   }`
 });
 const mesh=new T.Mesh(geometry,material);mesh.name='npc-health-bars';mesh.frustumCulled=false;mesh.renderOrder=8;
 function hide(){geometry.instanceCount=0;mesh.visible=false;}
 hide();
 function update(scene,npc,player){
  if(!npc||npc.vital.down||!npc.actor.root.visible){hide();return;}
  const p=npc.actor.root.position;
  if(p.distanceToSquared(player)>14**2){hide();return;}
  if(mesh.parent!==scene)scene.add(mesh);
  viewport.set(window.innerWidth,window.innerHeight);
  instance.setXYZW(0,p.x,p.y+(npc.height||1.7)+.16,p.z,npc.vital.hp/npc.vital.max);
  instance.needsUpdate=true;geometry.instanceCount=1;mesh.visible=true;
 }
 return {update,hide};
}

export function createNpcHealth(){
 const dead=new Map(),headBar=makeHeadBar();
 const panel=document.getElementById('combat-target'),name=document.getElementById('combat-name');
 const hpText=document.getElementById('combat-hp'),change=document.getElementById('combat-change');
 const meter=document.getElementById('combat-meter');
 let focus=null,focusSpace=null,until=0;
 function hit(npc,{kind,force,time},space,player){
  const v=vitalsOf(npc);
  if(v.down)return false;
  const before=v.hp;
  v.hp=Math.max(0,before-Math.max(1,Math.round((strikeDamage[kind]??strikeDamage.fist)*force)));
  v.down=v.hp===0;
  if(v.down){
   dead.set(npc,{space,hideAt:time+NPC_DEFEAT_SECONDS,retryAt:time+NPC_DEFEAT_SECONDS+1.6});
  }else startFlee(npc,player,time);
  focus=npc;focusSpace=space;until=time+(v.down?NPC_DEFEAT_SECONDS:4);
  panel.hidden=false;
  panel.classList.toggle('is-down',v.down);
  name.textContent=npc.name||'戏班演员';
  hpText.textContent=v.hp+' / '+v.max;
  change.textContent=(v.down?'倒地　':'')+'−'+(before-v.hp);
  meter.setAttribute('aria-valuemax',v.max);meter.setAttribute('aria-valuenow',v.hp);
  panel.style.setProperty('--hp-after',String(v.hp/v.max));
  // Restart the trailing damage segment even if consecutive strokes hit the same NPC.
  const trail=meter.firstElementChild;
  trail.getAnimations().forEach(a=>a.cancel());
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   trail.animate([{transform:'scaleX('+before/v.max+')',offset:0},{transform:'scaleX('+before/v.max+')',offset:.27},{transform:'scaleX('+v.hp/v.max+')'}],{duration:540,easing:'ease-out'});
  }
  return v.down;
 }
 function clearFocus(){focus=null;focusSpace=null;panel.hidden=true;headBar.hide();}
 function update({time,world,space,player,camera,parkedHorse,canShow,storyNode,outdoor,release}){
  for(const [npc,entry] of dead){
   const v=npc.vital;
   if(time>=entry.hideAt&&!v.hidden){
    npc.actor.root.visible=false;v.hidden=true;release(npc);
   }
   if(time<entry.retryAt)continue;
   entry.retryAt=time+.2;
   const active=entry.space===space;
   const neighbours=entry.space===outdoor.space?outdoor.npcs:entry.space.storyPeople;
   if(!tryRespawn(npc,{space:entry.space,residents:neighbours,player,camera,active,time,parkedHorse:active?parkedHorse:null}))continue;
   v.hp=v.max;v.hidden=false;v.down=false;
   npc.actor.root.visible=!npc.during||npc.during===storyNode;
   dead.delete(npc);
  }
  if(focus&&(focusSpace!==space||time>=until))clearFocus();
  panel.hidden=!focus||!canShow;
  headBar.update(world,canShow?focus:null,player);
 }
 return {hit,update,clearFocus};
}
