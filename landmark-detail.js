import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';

const landmarks=[];
const lastCamera=new T.Vector3(Infinity,Infinity,Infinity);
let boundsPending=false;

// The extra index buffers reference the original vertices, normals and texture coordinates.
async function readLevels(url){
 const response=await fetch(url);
 if(!response.ok)throw Error('远景资源未加载');
 const bytes=await response.arrayBuffer();
 const packed=new Uint8Array(bytes);
 const data=packed[0]===31&&packed[1]===139
  ?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  :bytes;
 const size=new DataView(data).getUint32(0,true);
 return {table:JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size))),offset:(size+7)&~3,data};
}
function detailGeometry(source,index){
 const g=new T.BufferGeometry();
 for(const [key,value] of Object.entries(source.attributes))g.setAttribute(key,value);
 g.setIndex(new T.BufferAttribute(index,1));
 g.boundingSphere=source.boundingSphere;
 g.boundingBox=source.boundingBox;
 return g;
}
export async function loadLandmark(url){
 const [asset,levels]=await Promise.all([
  new GLTFLoader().loadAsync(url),
  readLevels(url.replace('.glb','-lod95.gz')).catch(e=>{console.warn('使用原始建筑精度',url,e);return null;})
 ]);
 if(!levels)return asset;
 asset.scene.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const key=asset.parser.associations.get(mesh);
  const ranges=levels.table[key?.meshes+'/'+key?.primitives];
  if(!ranges)return;
  const full=mesh.geometry;
  if(!full.boundingBox)full.computeBoundingBox();
  if(!full.boundingSphere)full.computeBoundingSphere();
  const versions=[full];
  for(const range of ranges){
   if(!range){versions.push(versions.at(-1));continue;}
   const [start,count,size]=range;
   const Type=size===2?Uint16Array:Uint32Array;
   versions.push(detailGeometry(full,new Type(levels.data,levels.offset+start,count)));
  }
  landmarks.push({mesh,versions,bounds:null,level:0});
 });
 boundsPending=true;
 return asset;
}

export function updateLandmarks(camera){
 if(!boundsPending&&lastCamera.distanceToSquared(camera.position)<.36)return;
 boundsPending=false;lastCamera.copy(camera.position);
 for(const item of landmarks){
  if(!item.bounds){
   item.mesh.updateWorldMatrix(true,false);
   item.bounds=item.versions[0].boundingBox.clone().applyMatrix4(item.mesh.matrixWorld);
  }
  const distance=item.bounds.distanceToPoint(camera.position);
  const level=distance<(item.level===0?22:18)?0:distance<(item.level===2?57:66)?1:2;
  if(level!==item.level){item.mesh.geometry=item.versions[level];item.level=level;}
 }
}
