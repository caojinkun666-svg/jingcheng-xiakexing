import {Frustum, Group, Matrix4, Sphere, Vector3} from 'three';

const neighbours=[[0,1],[1,0],[0,-1],[-1,0],[1,1],[1,-1],[-1,-1],[-1,1]];
const shoulders=[[0,0],[.29,0],[-.29,0],[0,.29],[0,-.29]];
const turns=[0,.52,-.52,.98,-.98,1.49,-1.49,2.10,-2.10];
const frustum=new Frustum(),projection=new Matrix4(),bounds=new Sphere(new Vector3(),1);
const searches=new WeakMap();
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);

function clear(space,x,z,y,horse){
  if(!Number.isFinite(y)||horse?.(x,z,y))return false;
  return shoulders.every(([dx,dz])=>!space.blocked(x+dx,z+dz,0,y));
}

// The starting floor matters in the two-storey inn: the player's floor can be different.
function reachable(space,p,x,z,horse){
  let px=p.x,pz=p.z,y=p.y;
  const steps=Math.max(1,Math.ceil(Math.hypot(x-px,z-pz)/.32));
  for(let i=1;i<=steps;i++){
    const nx=p.x+(x-p.x)*i/steps,nz=p.z+(z-p.z)*i/steps;
    const h=space.groundAt(nx,nz,y);
    if(!Number.isFinite(h)||Math.abs(h-y)>.34||space.canStep?.(px,pz,nx,nz,y)===false||!clear(space,nx,nz,h,horse))return null;
    px=nx;pz=nz;y=h;
  }
  return {x,y,z};
}

// A few fixed props were authored partly inside their own plinth. Look for the
// nearest open edge on the same continuous floor, never jump across a second wall.
function openEdge(space,p,heading,horse){
  let best=null,bestDistance=Infinity;
  for(const offset of [0,.52,-.52,1.05,-1.05,1.57,-1.57,2.1,-2.1,2.62,-2.62,Math.PI]){
    const angle=heading+offset,dx=Math.sin(angle),dz=Math.cos(angle);
    let y=p.y;
    for(let d=.18;d<=2.2&&d<bestDistance;d+=.18){
      const x=p.x+d*dx,z=p.z+d*dz,h=space.groundAt(x,z,y);
      if(!Number.isFinite(h)||Math.abs(h-y)>.29||horse?.(x,z,h))break;
      y=h;
      if(!clear(space,x,z,h,horse))continue;
      if(reachable(space,{x,y:h,z},x+dx*.3,z+dz*.3,horse)){
        best={x,y:h,z};bestDistance=d;
      }
      break;
    }
  }
  return best;
}

// Morph-only spectators and stalls have no leg joints. Give the rigid figure
// a short forward lean and alternating weight shift, independently of its gestures.
function runningAccent(n,dt,speed){
  const visual=n.actor.visual??n.actor.model,root=n.actor.root;
  if(n.actor.rigged||!visual)return;
  if(!n.flightPivot){
    if(visual.parent!==root)return;
    const pivot=new Group();root.add(pivot);pivot.add(visual);n.flightPivot=pivot;
  }
  const pivot=n.flightPivot,f=n.flight;
  f.stride=(f.stride??0)+dt*speed*3.3;
  const amount=Math.min(1,speed/3),step=Math.sin(f.stride);
  pivot.position.set(.018*step*amount,.024*Math.abs(step)*amount,0);
  pivot.rotation.set(.08*amount,0,.035*step*amount);
}
export function resetFlightPose(n){
  if(n.flightPivot){n.flightPivot.position.set(0,0,0);n.flightPivot.rotation.set(0,0,0);}
}

export function startFlee(n,heroPosition,time){
  if(n.prop||n.vital?.down)return;
  const p=n.actor.root.position,hero=heroPosition.position??heroPosition;
  const heading=dist(p,hero)>.03?Math.atan2(p.x-hero.x,p.z-hero.z):n.actor.root.rotation.y+Math.PI;
  n.flight={heading,side:n.flight?.side??1,speed:n.flight?.speed??0,stride:n.flight?.stride??0,start:time,until:time+4.3};
  n.inConversation=false;n.yielding=null;n.trail=null;n.elapsed=0;
}

function settleAt(n,p,space,horse){
  n.x=p.x;n.z=p.z;n.yaw=n.actor.root.rotation.y;
  resetFlightPose(n);n.weatherTrip?.cancel?.();
  n.actualSpeed=0;n.yielding=null;n.trail=null;n.pauseUntil=0;n.elapsed=0;
  n.flight=null;n.inConversation=false;
  if(n.station)n.standRecovery=.55;
  if(!n.path)return;
  const old=n.path,heading=Math.atan2(old[1][0]-old[0][0],old[1][1]-old[0][1]);
  const stride=Math.min(4,Math.max(1.2,Math.hypot(old[1][0]-old[0][0],old[1][1]-old[0][1])));
  for(const turn of [0,Math.PI/2,-Math.PI/2,Math.PI]){
    const x=p.x+stride*Math.sin(heading+turn),z=p.z+stride*Math.cos(heading+turn);
    if(!reachable(space,p,x,z,horse))continue;
    n.path=[[p.x,p.z],[x,z]];n.targetIndex=1;return;
  }
  n.path=null;
}

export function updateFlight(n,space,traffic,horse,dt,time){
  const f=n.flight;
  if(!f)return false;
  const root=n.actor.root,p=root.position;
  if(time>=f.until){settleAt(n,p,space,horse);return false;}
  if(n.rainUmbrella)n.rainUmbrella.visible=false;
  if(time-f.start<.16||dt<=0){n.actor.update(dt,0,time);return true;}
  const speed=Math.min(4.4,f.speed+6.6*dt),step=speed*dt;
  let moved=0;
  if(!clear(space,p.x,p.z,p.y,horse)){
    if(!f.edge&&time>=(f.edgeRetry??0)){f.edge=openEdge(space,p,f.heading,horse);f.edgeRetry=time+.6;}
    if(f.edge){
      const dx=f.edge.x-p.x,dz=f.edge.z-p.z,len=Math.hypot(dx,dz);
      if(len>.001){
        const travel=Math.min(step,len),x=p.x+dx*travel/len,z=p.z+dz*travel/len;
        if(!traffic.crowded(n,x,z)){f.heading=Math.atan2(dx,dz);root.rotation.y=f.heading;p.set(x,space.groundAt(x,z,p.y),z);moved=travel/dt;}
      }
    }
  }else f.edge=null;
  for(const off of turns){
    if(moved>0)break;
    const angle=f.heading+off*f.side,dx=Math.sin(angle),dz=Math.cos(angle);
    const horizon=Math.max(.65,step);
    if(!reachable(space,p,p.x+dx*horizon,p.z+dz*horizon,horse))continue;
    const x=p.x+dx*step,z=p.z+dz*step;
    if(traffic.crowded(n,x,z))continue;
    const target=reachable(space,p,x,z,horse);
    if(!target)continue;
    const error=Math.atan2(Math.sin(angle-root.rotation.y),Math.cos(angle-root.rotation.y));
    root.rotation.y+=error*(1-Math.exp(-15*dt));
    p.set(x,target.y,z);moved=speed;
    if(off){f.heading=angle;f.side=off>0?f.side:-f.side;}
    break;
  }
  f.speed=moved;n.actualSpeed=moved;n.actor.update(dt,moved,time);runningAccent(n,dt,moved);
  traffic.track(n);return true;
}

function hiddenFromView(p,height){
  bounds.center.set(p.x,p.y+height*.5,p.z);
  bounds.radius=Math.hypot(height*.5,.46)+.3;
  return !frustum.intersectsSphere(bounds);
}

function newSearch(p,indoor,space,horse){
  const origin={x:p.x,y:p.y,z:p.z};
  const base=clear(space,p.x,p.z,p.y,horse)?origin:(openEdge(space,origin,0,horse)??origin);
  return {origin,base,spacing:indoor?.72:1.35,maxRange:indoor?7:13,
    queue:[{i:0,j:0,p:base}],cursor:0,seen:new Set(['0,0']),candidates:[]};
}

// Keep a small flood fill between retries; every candidate can be reached on foot from the body.
export function tryRespawn(n,{space,residents,player,camera,active=true,parkedHorse}){
  if(!n.vital?.down||n.prop)return false;
  const root=n.actor.root,p=root.position;
  const indoor=typeof space.atExit==='function';
  const observer=player?.position??player;
  if(active){
    if(!observer||!camera)return false;
    camera.updateWorldMatrix(true,false);
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  }
  let search=searches.get(n);
  if(!search){search=newSearch(p,indoor,space,parkedHorse);searches.set(n,search);}
  const {origin,spacing}=search;
  const others=Array.isArray(residents)?residents:(residents?.npcs??[]);
  const minRange=indoor?1.9:4.5;
  for(let work=0;work<10&&search.cursor<search.queue.length;work++){
    const cell=search.queue[search.cursor++];
    for(const [di,dj] of neighbours){
      const i=cell.i+di,j=cell.j+dj,key=i+','+j;
      if(search.seen.has(key)||Math.hypot(i,j)>search.maxRange)continue;
      const dest=reachable(space,cell.p,search.base.x+i*spacing,search.base.z+j*spacing,parkedHorse);
      if(!dest)continue;
      search.seen.add(key);search.queue.push({i,j,p:dest});
      if(dist(dest,origin)<minRange||(indoor&&Math.abs(dest.y-origin.y)>.65)||space.atExit?.(dest))continue;
      // Record nearby walls and pillars once. Prefer the protected side of a corner.
      const shelter=[];
      for(const [a,b] of neighbours){
        const length=Math.hypot(a,b),dx=a/length,dz=b/length;
        for(const reach of [1.15,2.15]){
          if(!space.blocked(dest.x+dx*reach,dest.z+dz*reach,0,dest.y))continue;
          shelter.push({dx,dz,near:reach<1.2});break;
        }
      }
      search.candidates.push({p:dest,shelter,roof:space.weather?.covered?.(dest.x,dest.z)===true});
    }
  }
  const exhausted=search.cursor===search.queue.length;
  if(!exhausted&&search.cursor<40)return false;
  const ranked=[];
  for(const {p:q,shelter,roof} of search.candidates){
    const distance=active?dist(observer,q):0;
    if(active&&(distance<(indoor?2.3:5.5)||!hiddenFromView(q,n.height??1.7)))continue;
    if(!exhausted&&search.cursor<125&&!shelter.length&&!roof)continue;
    let protection=0;
    for(const wall of shelter){
      protection+=wall.near?2.5:1.4;
      if(active&&((observer.x-q.x)*wall.dx+(observer.z-q.z)*wall.dz)>.5*distance)protection+=1.8;
    }
    const score=Math.min(protection,15)+(roof?3:0)+Math.min(distance,24)*.15+Math.min(dist(origin,q),14)*.16;
    ranked.push({q,score});
  }
  ranked.sort((a,b)=>b.score-a.score);
  const candidate=ranked.find(({q})=>clear(space,q.x,q.z,q.y,parkedHorse)&&
    !others.some(other=>other!==n&&!other.prop&&!other.vital?.down&&Math.abs(other.actor.root.position.y-q.y)<1.9&&dist(other.actor.root.position,q)<1.05))?.q;
  if(!candidate)return false;
  p.set(candidate.x,candidate.y,candidate.z);
  settleAt(n,p,space,parkedHorse);
  if(n.id==='minister')n.awaitEscortContact=true;
  searches.delete(n);
  return true;
}

