import * as T from 'three';
import {loadLandmark} from './landmark-detail.js?v=95';
import {GLTFLoader} from './vendor/GLTFLoader.js';

// FBX imported in metres. Translation aligns the podium with the imperial axis.
export async function placeHanyuan(world,city){
 const [gltf,foundation,bases,galleries,response,stairsResponse,northResponse]=await Promise.all([
  loadLandmark('assets/hanyuan-roof-restored37.glb'),
  new GLTFLoader().loadAsync('assets/hanyuan-foundation.glb'),new GLTFLoader().loadAsync('assets/hanyuan-column-bases.glb'),new GLTFLoader().loadAsync('assets/hanyuan-gallery-bases36.glb'),fetch('assets/hanyuan-gallery-floor36.bin'),fetch('assets/tower-stairs71.bin'),fetch('assets/tower-north72.bin')
 ]);
 if(!response.ok)throw new Error('含元殿地形载入失败');
 const levels=new Int16Array(await response.arrayBuffer()),cols=1297,rows=661;
 if(levels.length!==3*cols*rows)throw new Error('含元殿地形尺寸异常');
 if(!stairsResponse.ok)throw Error('翼楼石阶数据载入失败');
 const stairHeight=new Int16Array(await stairsResponse.arrayBuffer());
 if(stairHeight.length!==2*462*65)throw Error('翼楼石阶尺寸异常');
 if(!northResponse.ok)throw Error('翼楼北梯数据载入失败');
 const northStairs=new Int16Array(await northResponse.arrayBuffer());
 const northRows=333,northColumns=99;
 if(northStairs.length!==2*northRows*northColumns)throw Error('翼楼北梯尺寸异常');
 function towerFloor(x,z){
  // Each wing has two flights approaching opposite faces of the same door.
  // Keep the northern landing solid behind the entrance trigger.
  const lateral=Math.abs(x);
  if(z>=-82&&z< -65.82&&lateral>=65.25&&lateral<=70.15){
   const column=Math.round((lateral-65.25)*20),row=Math.round((z+82)*20);
   const index=((x<0?0:northRows)+row)*northColumns+column;
   return northStairs[index]/100;
  }
  const center=x<0?-68:68;
  if(Math.abs(x-center)>3.18||z< -66.09||z> -21.55)return null;
  // The masonry sill spans the narrow joint between the top tread and the landing.
  if(Math.abs(x-center)<1.16&&Math.abs(z+63.35)<.23)return 22.19;
  const i=Math.round((z+66.1)*10)*65+Math.round((x-center)*10)+32+(x<0?0:462*65);
  return stairHeight[i]/100;
 }
 const datum=.20,axisZ=-45.5;
 const hall=gltf.scene;hall.name='含元殿';hall.scale.setScalar(2);hall.position.set(2*30.422,datum+2*1.562,2*axisZ+7.8);
 hall.add(foundation.scene,bases.scene,galleries.scene);
 const M=city.M;
 function finish(name){
  const id=name.toLowerCase();
  if(/dougong|ldd_lc|huawen|_pb/.test(id))return M.paint;
  if(/wa0|ji01|wujiao|tutaoshou/.test(id))return M.roof;
  if(/shi|taiji|louti/.test(id))return M.white;
  if(/zhuan|dimian/.test(id))return M.pave;
  if(/hongmu|zhuzi|hongqiang|gongmen/.test(id))return M.red;
  if(/xunling/.test(id))return M.gold;
  if(/chuanglian|_ch02/.test(id))return M.plaster;
  return M.wood;
 }
 let lamp=null;
 const finishes=new Map();
 hall.traverse(mesh=>{
  if(!mesh.isMesh)return;
  // The old red skirt is a set of intersecting sheets below the paving.
  // The FBX's 16 旗B banners share this material. Their buried poles and cloth
  // cut through the new treads and the old monthly terrace.
  if(['hyd_hongqiang02_abai','material #1'].includes(mesh.material.name.toLowerCase())){mesh.visible=false;return;}
  if(mesh.material.name.toLowerCase()==='ldd01_shi04_ry')lamp=mesh;
  const source=finish(mesh.material.name);
  if(!finishes.has(source)){
   const material=source.clone();
   material.side=T.DoubleSide;
   finishes.set(source,material);
  }
  mesh.material=finishes.get(source);mesh.receiveShadow=true;
 });
 world.add(hall);
 for(const x of [-68,68]){
  const sill=new T.Mesh(new T.BoxGeometry(2.32,.19,.46),M.white);sill.position.set(x,22.095,-63.35);sill.receiveShadow=true;world.add(sill);
 }
 const cells=cols*rows;
 function cell(x,z){
  const c=Math.round((x/2+64.8)/.1),r=Math.round(((z-7.8)/2+75.9)/.1);
  return c>=0&&c<cols&&r>=0&&r<rows?r*cols+c:-1;
 }
 function support(i){
  const cm=i<0?0:levels[2*cells+i];
  return cm>0?2*cm/100-datum:-Infinity;
 }
 city.insidePalaceBase=(x,y,z)=>y<support(cell(x,z))-.08;
 function floorAt(i,from){
  const lo=2*levels[i]/100-datum,hi=2*levels[cells+i]/100-datum;
  return hi>0 && Math.abs(hi-from)<Math.abs(lo-from)?hi:lo;
 }
 const previousBlocked=city.blocked,previousGround=city.groundAt;
 city.blocked=(x,z,jump)=>{
  const sampled=towerFloor(x,z);
  if(sampled!==null)return sampled<0;
  const i=cell(x,z);
  return previousBlocked(x,z,jump)||(i>=0&&levels[i]<0);
 };
 city.groundAt=(x,z,from=0)=>{
  const sampled=towerFloor(x,z);if(sampled!==null&&sampled>=0)return sampled;
  const i=cell(x,z);
  return Math.max(previousGround(x,z,from),support(i),i<0?-Infinity:floorAt(i,from));
 };
 city.canStep=(x,z,nx,nz,from)=>{
  const stage=Math.abs(nx+55.9)<10.3&&Math.abs(nz-104)<12.7;if(!stage&&cell(x,z)<0&&cell(nx,nz)<0)return true;
  return Math.abs(city.groundAt(nx,nz,from)-from)<=(stage ? .36 : .425);
 };
 if(lamp){
  hall.updateWorldMatrix(true,true);
  const bounds=new T.Box3().setFromObject(lamp,true),center=bounds.getCenter(new T.Vector3());
  const floor=city.groundAt(center.x,center.z);
  const base=new T.Vector3(center.x,bounds.min.y,center.z),target=base.clone();target.y=floor;
  lamp.position.add(lamp.parent.worldToLocal(target).sub(lamp.parent.worldToLocal(base)));
  lamp.name='御道石灯';lamp.updateWorldMatrix(false,false);
  const blocked=city.blocked;
  city.blocked=(x,z,jump)=>blocked(x,z,jump)||(x>bounds.min.x-.16&&x<bounds.max.x+.16&&z>bounds.min.z-.16&&z<bounds.max.z+.16);
 }
 city.venues.push({name:'含元殿',desc:'从御道石阶登上殿前月台，两翼廊道也可通往殿侧。',entry:new T.Vector3(0,0,-38.2)});
}
