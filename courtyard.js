import {liftStreetFences} from './barricades.js';
import * as T from 'three';
import {gate,buildDistrictGate} from './district-gate.js?v=39';
import {GLTFLoader} from './vendor/GLTFLoader.js';

// Keep the northern boundary connected to the existing road outside Yongding Gate.
const modelScale=25, count=1051, half=7.35*modelScale;
const step=2*half/(count-1), centerZ=204.5+half, floor=-.035;
export async function addCourtyard(scene,city){
 async function readField(file,expected){
  for(let i=0;i<2;i++){
   try{
    const response=await fetch('assets/'+file+'?v=20',i?{cache:'reload'}:undefined);
    if(!response.ok)throw Error('HTTP '+response.status);
    const data=await response.arrayBuffer();
    if(!data.byteLength||(expected?data.byteLength!==expected:data.byteLength%7!==0))throw Error('数据不完整');
    return data;
   }catch(error){if(i)throw Error(file+' · '+error.message,{cause:error});}
  }
 }
 const area=count*count;
 const [heightData,clearanceData,ceilingsData,stepData,oldFences,lowData,{scene:model}]=await Promise.all([
  readField('courtyard-height37.bin',area*2),readField('courtyard-clearance37.bin',(2*count-1)**2),
  readField('courtyard-ceilings39.bin',area),readField('southern-steps47.bin'),
  readField('courtyard-fences158.bin',11683),readField('courtyard-low158.bin',25590),
  new GLTFLoader().loadAsync('assets/courtyard-scene-71.glb')
 ]);
 const heights=new Int16Array(heightData), clearance=new Uint8Array(clearanceData);
 const ceilings=new Uint8Array(ceilingsData);
 const fineCount=2*count-1;
 if(ceilings.length!==count*count||heights.length!==count*count || clearance.length!==fineCount*fineCount)throw new Error('南郊碰撞数据尺寸异常');
 const stairFloors=new Map(),records=new DataView(stepData);
 if(records.byteLength%7)throw Error('南郊台阶数据尺寸异常');
 for(let p=0;p<records.byteLength;p+=7){
  const i=records.getUint32(p,true);
  if(i>=clearance.length)throw Error('南郊台阶索引异常');
  stairFloors.set(i,records.getInt16(p+4,true));clearance[i]=records.getUint8(p+6);
 }
 const restored=new DataView(oldFences);
 for(let i=0;i<restored.byteLength;i+=7){
  const cell=restored.getUint32(i,true);stairFloors.set(cell,restored.getInt16(i+4,true));clearance[cell]=restored.getUint8(i+6);
 }
 const low=new Uint8Array(area),runs=new DataView(lowData);
 for(let i=0;i<runs.byteLength;i+=6){const at=runs.getUint32(i,true);low.fill(runs.getUint8(i+5),at,at+runs.getUint8(i+4));}
 function lowTop(x,z){
  if(!inside(x,z)||inCut(x,z))return 0;
  return low[Math.round((z-centerZ+half)/step)*count+Math.round((x+half)/step)]/100;
 }
 const fineIndex=(x,z)=>Math.round((z-centerZ+half)/(step/2))*fineCount+Math.round((x+half)/(step/2));
 const inCut=(x,z)=>z>=gate.start-.20&&z<=gate.end+.20&&Math.abs(x-gate.x)<gate.halfWidth+.14;
 function passageClear(x,z){
  const frame=z>=gate.front-.42&&z<=gate.back+.42;
  return Math.abs(x-gate.x)<gate.halfWidth-(frame?.60:.33);
 }
 function headroom(x,z,lift=0){
  if(inCut(x,z))return passageClear(x,z)?(gate.ceiling-.68-1.85): -1;
  if(!inside(x,z))return Infinity;
  const col=Math.round((x+half)/(step/2)),row=Math.round((z-centerZ+half)/(step/2));
  const cm=clearance[row*fineCount+col];
  if(stairFloors.has(row*fineCount+col))return cm/100;
  if(cm===255&&lift>0){const h=lowTop(x,z);if(h&&lift>=h+.025)return Infinity;}
  if(cm!==145)return cm===255?-1:cm/100;
  return Math.max(1.45,ceilings[Math.round(row/2)*count+Math.round(col/2)]/100);
 }
 function inside(x,z){return Math.abs(x)<=half && Math.abs(z-centerZ)<=half;}
 function sample(x,z){
  const c=Math.round((x+half)/step),r=Math.round((z-centerZ+half)/step);
  return heights[r*count+c];
 }
 const oldBlocked=city.blocked,oldGround=city.groundAt;
 city.blocked=(x,z,jump=0)=>inside(x,z)?headroom(x,z,jump)<jump||(z<249&&city.linkFacadeBlocked(x,z,jump)):oldBlocked(x,z,jump);
 city.groundAt=(x,z,from)=>inCut(x,z)&&passageClear(x,z)?.05:inside(x,z)?Math.max(oldGround(x,z),floor+(stairFloors.has(fineIndex(x,z))?stairFloors.get(fineIndex(x,z))/100:Math.max(0,sample(x,z))*modelScale/10000)):oldGround(x,z,from);
 // The grid represents the upper walking surface here. Enter it from the stair foot.
 const previousStep=city.canStep;
 city.canStep=(x,z,nx,nz,from)=> {
  if(previousStep?.(x,z,nx,nz,from)===false)return false;
  if(!inside(nx,nz)||inCut(nx,nz))return true;
  return Math.abs(city.groundAt(nx,nz)-city.groundAt(x,z))<.43;
 };
 city.courtyard={inside,half,centerZ,headroom,lowTop};
 city.venues.push({name:'南郊古建筑群',desc:'永定门外的古建筑群，可沿院墙与门道游览。',entry:new T.Vector3(.15*modelScale,0,centerZ-5.9*modelScale),yaw:Math.PI});
 city.venues.push({name:'新城区十字街',desc:'新城区主街交会处，两侧巷内可遇到商贩、匠人和巡街人。',entry:new T.Vector3(0,0,388)});
 model.name='南郊古建筑群';model.scale.setScalar(modelScale);model.position.set(0,floor,centerZ);
 scene.add(model);city.fenceTemplate=liftStreetFences(model);buildDistrictGate(scene,city.M);
 city.venues.push({name:'新城门',desc:'穿过门洞可往返永定门外的商街与南郊新城区。',entry:new T.Vector3(gate.x,0,246),yaw:Math.PI});
}
