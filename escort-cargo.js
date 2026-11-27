import * as T from 'three';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
import {loadActor} from './actor-v3.js?v=44';

const axleHeight = .38;
const porterGap = 2.35;
const axleGap = 3.85;
const loads = ['costume', 'ledger', 'wages'];

function buildCart() {
  const cart = new T.Group();
  cart.name = '押镖车';
  const box = new T.BoxGeometry(), round = new T.CylinderGeometry(1, 1, 1, 14);
  const rim = new T.TorusGeometry(1, .091, 7, 28);
  const matrix = new T.Object3D(), tint = new T.Color();
  const material = new T.MeshStandardMaterial({vertexColors:true, roughness:.82});
  // Batch all the timbers, dowels and fittings of each moving part into one draw.
  function part(group, draw) {
    const pieces = [];
    function piece(shape, colour, x, y, z, w, h, d, rx=0, ry=0, rz=0) {
      matrix.position.set(x,y,z);
      matrix.rotation.set(rx,ry,rz);
      matrix.scale.set(w,h,d);
      matrix.updateMatrix();
      const geometry = shape.clone().applyMatrix4(matrix.matrix);
      const colours = new Float32Array(geometry.getAttribute('position').count * 3);
      tint.set(colour);
      for (let i=0;i<colours.length;i+=3) tint.toArray(colours,i);
      geometry.setAttribute('color',new T.BufferAttribute(colours,3));
      pieces.push(geometry);
    }
    draw(piece);
    const mesh = new T.Mesh(mergeGeometries(pieces),material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    for (const geometry of pieces) geometry.dispose();
    return mesh;
  }
  const elm=0x713f29, edge=0x442b22, brass=0xb78451, iron=0x3d3935;
  part(cart, p=>{
    p(round,iron,0,.0,0,.055,1.09,.055,0,0,Math.PI/2);
    for(let i=-2;i<=2;i++) p(box,elm,i*.16,.08,0,.153,.09,1.19);
    for(const side of [-1,1]) {
      p(box,edge,side*.395,.12,0,.065,.12,1.23);
      p(box,elm,side*.39,.36,-.57,.055,.48,.065);
      p(box,elm,side*.39,.36,.54,.055,.48,.065);
      p(box,elm,side*.39,.47,0,.05,.07,1.18);
      p(box,elm,side*.35,.10,.72,.045,.06,.43);
    }
    p(box,elm,0,.46,-.58,.83,.08,.07);
    p(round,elm,-.35,.77,-.49,.026,1.37,.026);
    p(round,brass,-.35,1.49,-.49,.043,.09,.043);
  });

  const wheels = [-1,1].map(side=>{
    const wheel = new T.Group();
    wheel.position.x = side*.49;
    cart.add(wheel);
    part(wheel,p=>{
      p(rim,edge,0,0,0,.349,.349,.42,0,Math.PI/2);
      p(rim,iron,side*.012,0,0,.369,.369,.20,0,Math.PI/2);
      p(round,brass,0,0,0,.078,.119,.078,0,0,Math.PI/2);
      for(let i=0;i<6;i++) p(box,elm,0,0,0,.051,.68,.031,i*Math.PI/6);
    });
    return wheel;
  });

  const bundles = {};
  for(const key of loads) {
    const wooden = key === 'wages', high = key === 'costume' ? .42 : .32;
    const cover = {costume:0x255a5b,ledger:0x515163,wages:0x8a472f}[key];
    const bundle = new T.Group();
    bundle.name = {costume:'戏衣笼箱',ledger:'封缄粮簿',wages:'脚钱木匣'}[key];
    cart.add(bundle);
    part(bundle,p=>{
      p(box,wooden?elm:0x906645,0,.18+high/2,0,.70,high,.90);
      p(box,cover,0,.18+high,0,.72,.075,.91);
      for(const side of [-1,1]){
        if(wooden){
          for(const z of [-.42,.42]) p(box,brass,side*.351,.18+high/2,z,.018,high,.04);
          p(box,edge,side*.354,.18+high*.55,0,.012,.015,.88);
        }else{
          for(let i=1;i<=4;i++) p(box,0xb28b5f,side*.353,.18+high*i/5,0,.012,.012,.89);
          p(box,cover,side*.355,.16+high,0,.014,.068,.90);
        }
      }
      for(const z of [-.30,.30]){
        p(box,wooden?brass:0xbe9c6c,0,.226+high,z,.73,.018,.027);
        for(const s of [-1,1]) p(box,wooden?brass:0xbe9c6c,s*.356,.20+high/2,z,.013,high+.045,.028);
      }
      if(wooden) p(box,brass,0,.18+high*.71,.456,.072,.105,.019);
      else p(box,0xa34a35,.02,.24+high,0,.08,.012,.14,0,.18);
    });
    bundle.visible = false;
    bundles[key] = bundle;
  }

  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=288;
  const pen=canvas.getContext('2d');
  pen.fillStyle='#7e2923';pen.fillRect(0,0,256,288);
  pen.strokeStyle='#d9ac68';pen.lineWidth=8;pen.strokeRect(9,9,238,269);
  pen.font='bold 170px "KaiTi","STKaiti",serif';pen.textAlign='center';pen.textBaseline='middle';
  pen.fillStyle='#f6d58e';pen.fillText('镖',128,151,201);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const cloth = new T.MeshStandardMaterial({map:texture,roughness:1});
  const flag = new T.Group(), face=new T.PlaneGeometry(.34,.40);
  const obverse=new T.Mesh(face,cloth), reverse=new T.Mesh(face,cloth);
  reverse.rotation.y=Math.PI;
  flag.add(obverse,reverse);
  flag.position.set(-.19,1.23,-.49);
  cart.add(flag);
  box.dispose(); round.dispose(); rim.dispose();
  return {cart,wheels,bundles,flag};
}

export function createEscortCargo(scene) {
  const wagon = new T.Group();
  wagon.name = '镖队';
  wagon.visible = false;
  scene.add(wagon);
  // Keep actors in their own invisible parent even while their asynchronous rig is loading.
  const porterGroup = new T.Group();
  wagon.add(porterGroup);
  let cartParts, porter, loading, nextLoad=0, ground, clock=0, selected=null, driving=false;
  const rods=[], rear=new T.Vector3(), front=new T.Vector3(), ahead=new T.Vector3();
  const start=new T.Vector3(), end=new T.Vector3(), direction=new T.Vector3(), up=new T.Vector3(0,1,0);
  let yaw=0, pitch=0, bank=0, wheelTravel=0, lastPorterX=0, lastPorterZ=0;
  const capacity=128, trailX=new Float64Array(capacity), trailZ=new Float64Array(capacity);
  let latest=0, count=0;

  function floor(x,z) {
    const h=ground?.(x,z);
    return Number.isFinite(h)?h:0;
  }
  function setup() {
    cartParts=buildCart();
    wagon.add(cartParts.cart);
    const shaftGeometry=new T.CylinderGeometry(.023,.028,1,9);
    const wood=new T.MeshStandardMaterial({color:0x6f472d,roughness:.88});
    const belt=new T.MeshStandardMaterial({color:0x503528,roughness:.94});
    for(const side of [-1,1]){
      const shaft=new T.Mesh(shaftGeometry,wood), trace=new T.Mesh(shaftGeometry,belt);
      shaft.castShadow=trace.castShadow=true;
      wagon.add(shaft,trace);
      rods.push({side,shaft,trace});
    }
  }
  function loadPorter() {
    loading=true;
    loadActor(porterGroup,{url:'assets/residents/farmer.glb?v=86',height:1.68,groundAt:floor,walkStyle:'farmer',walkSeed:.43})
      .then(actor=>{porter=actor;actor.root.name='押车脚夫';actor.root.visible=false;})
      .catch(error=>{porterGroup.clear();nextLoad=clock+20;console.warn('镖车脚夫载入失败',error);})
      .finally(()=>{loading=false;});
  }
  function hide() {
    wagon.visible=false;
    driving=false;
    if(porter) porter.root.visible=false;
  }
  function reset() {
    count=0; latest=0;
    hide();
  }
  function record(x,z) {
    if(count && Math.hypot(x-trailX[latest],z-trailZ[latest])>5) reset();
    if(count && Math.hypot(x-trailX[latest],z-trailZ[latest])<.115) return;
    latest=(latest+1)%capacity;
    trailX[latest]=x;trailZ[latest]=z;count=Math.min(count+1,capacity);
  }
  function behind(distance,x,z,out) {
    for(let n=0;n<count;n++){
      const i=(latest-n+capacity)%capacity;
      const dx=trailX[i]-x,dz=trailZ[i]-z,length=Math.hypot(dx,dz);
      if(length>=distance){
        out.set(x+dx*distance/length,0,z+dz*distance/length);
        return true;
      }
      distance-=length;x=trailX[i];z=trailZ[i];
    }
    return false;
  }
  function connect(mesh,a,b,thickness=1) {
    direction.subVectors(b,a);
    const length=direction.length();
    mesh.position.addVectors(a,b).multiplyScalar(.5);
    mesh.scale.set(thickness,length,thickness);
    if(length>.0001) mesh.quaternion.setFromUnitVectors(up,direction.multiplyScalar(1/length));
  }
  function update(dt,playerRoot,visible,cargoKey,groundAt) {
    clock+=dt;
    ground=groundAt;
    if(!playerRoot){reset();return;}
    const {x,z}=playerRoot.position;
    record(x,z);
    if(!visible || !loads.includes(cargoKey)){if(driving) hide();return;}
    if(!cartParts) setup();
    if(!porter && !loading && clock>=nextLoad) loadPorter();
    if(cargoKey!==selected){
      selected=cargoKey;
      for(const key of loads) cartParts.bundles[key].visible=key===selected;
    }
    if(!porter || !behind(axleGap,x,z,rear)){hide();return;}
    behind(porterGap,x,z,front);
    behind(porterGap-.28,x,z,ahead);
    const {cart,wheels,flag}=cartParts;
    const dx=front.x-rear.x,dz=front.z-rear.z;
    const span=Math.hypot(dx,dz);
    const targetYaw=span>.12?Math.atan2(dx,dz):yaw;
    const turn=Math.atan2(Math.sin(targetYaw-yaw),Math.cos(targetYaw-yaw));
    const oldYaw=yaw;
    yaw=driving?yaw+turn*(1-Math.exp(-dt*16)):targetYaw;
    const cos=Math.cos(yaw),sin=Math.sin(yaw);
    const left=floor(rear.x-.49*cos,rear.z+.49*sin),right=floor(rear.x+.49*cos,rear.z-.49*sin);
    const axleFloor=(left+right)*.5,frontFloor=floor(front.x,front.z);
    const grade=T.MathUtils.clamp(Math.atan2(axleFloor-frontFloor,Math.max(.5,span)),-.45,.45);
    const camber=T.MathUtils.clamp(Math.atan2(right-left,.98),-.24,.24);
    pitch=driving?T.MathUtils.damp(pitch,grade,12,dt):grade;
    bank=driving?T.MathUtils.damp(bank,camber,14,dt):camber;
    const traveled=driving?Math.hypot(rear.x-cart.position.x,rear.z-cart.position.z):0;
    const porterSpeed=driving && dt>0?Math.hypot(front.x-lastPorterX,front.z-lastPorterZ)/dt:0;
    wheelTravel=(wheelTravel+traveled/axleHeight)%(2*Math.PI);
    cart.position.set(rear.x,axleFloor+axleHeight,rear.z);
    cart.rotation.set(pitch,yaw,bank,'YXZ');
    for(let i=0;i<wheels.length;i++) wheels[i].rotation.x+=traveled/axleHeight+(driving?(i===0?1:-1)*(yaw-oldYaw)*.49/axleHeight:0);
    flag.rotation.y=.16*Math.sin(clock*2.8)+.07*Math.sin(wheelTravel);
    flag.rotation.z=.025*Math.sin(clock*3.7);
    wagon.visible=porter.root.visible=true;
    cart.updateMatrixWorld();
    porter.root.position.set(front.x,frontFloor+.008,front.z);
    const heading=Math.atan2(ahead.x-front.x,ahead.z-front.z);
    const porterYaw=porter.root.rotation.y;
    porter.root.rotation.y=driving?porterYaw+Math.atan2(Math.sin(heading-porterYaw),Math.cos(heading-porterYaw))*(1-Math.exp(-dt*18)):heading;
    porter.update(dt,Math.min(porterSpeed,3.7),clock);
    const porterCos=Math.cos(porter.root.rotation.y),porterSin=Math.sin(porter.root.rotation.y);
    // Rigid shafts taper towards the puller's hips. Short leather traces attach them to the waist.
    for(const {side,shaft,trace} of rods) {
      start.set(side*.35,.10,.75).applyMatrix4(cart.matrixWorld);
      end.set(front.x+side*.24*porterCos-.15*porterSin,porter.root.position.y+.82,front.z-side*.24*porterSin-.15*porterCos);
      connect(shaft,start,end);
      start.copy(end);
      end.set(front.x+side*.115*porterCos,porter.root.position.y+.90,front.z-side*.115*porterSin);
      connect(trace,start,end,.83);
    }
    lastPorterX=front.x;lastPorterZ=front.z;driving=true;
  }
  return {update,reset};
}

