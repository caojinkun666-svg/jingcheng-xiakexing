import * as T from 'three';
import {loadLandmark} from './landmark-detail.js?v=95';
import {GLTFLoader} from './vendor/GLTFLoader.js';

export async function placeTemple(scene,city){
 const [asset,response]=await Promise.all([
  loadLandmark('assets/temple-open.glb'),
  fetch('assets/temple-interior.bin')
 ]);
 if(!response.ok)throw new Error('天坛台阶数据载入失败');
 const heights=new Int16Array(await response.arrayBuffer()),n=321;
 if(heights.length!==n*n)throw new Error('天坛台阶数据不完整');
 const x0=84*1.3,z0=69*1.3,datum=.16;
 const model=asset.scene;model.name='天坛祈年殿';model.position.set(x0,datum,z0);
 // The FBX importer assigns metallic=1 even to stone, painted wood and glazed tiles.
 model.traverse(mesh=>{
  if(!mesh.isMesh)return;
  mesh.receiveShadow=true;
  const m=mesh.material;
  m.metalness=0;
  m.roughness=/石材|铺地|台阶|砖/.test(m.name)?.88:/瓦|滴水/.test(m.name)?.38:.66;
  if(m.specularColor)m.specularColor.set(0xffffff);
 });
 scene.add(model);
 function height(x,z){
  const c=Math.round((x-x0)*4)+160,r=Math.round((z-z0)*4)+160;
  return c<0||r<0||c>=n||r>=n?0:heights[r*n+c];
 }
 const blocked=city.blocked,ground=city.groundAt,canStep=city.canStep;
 city.blocked=(x,z,jump)=>height(x,z)<0||blocked(x,z,jump);
 city.groundAt=(x,z,from)=>{
  const cm=height(x,z);
  return Math.max(ground(x,z,from),cm>0?datum+cm/100:-Infinity);
 };
 city.canStep=(x,z,nx,nz,from)=>{
  if(canStep?.(x,z,nx,nz,from)===false)return false;
  if(height(x,z)<=0&&height(nx,nz)<=0)return true;
  return Math.abs(city.groundAt(nx,nz,from)-from)<=.40;
 };
 city.venues.push({name:'天坛祈年殿',entry:new T.Vector3(x0+1.4,0,z0+39),desc:'从南侧石阶登上三层圜坛，可沿栏杆绕行祈年殿。'});
}

