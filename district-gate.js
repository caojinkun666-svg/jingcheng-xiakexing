import * as T from 'three';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';

// World metres. Both door frames meet the cut in the north and south façades.
export const gate={x:4.1,halfWidth:3.25,front:256.93,back:273,ceiling:6.25,start:249.35,end:276.3};
export function buildDistrictGate(scene,M){
 const g=new T.Group();g.name='新城门';scene.add(g);g.position.x=gate.x;
 const batches=new Map();
 function block(x,y,z,width,height,depth,material){
  const geo=new T.BoxGeometry(width,height,depth),pos=geo.attributes.position,normal=geo.attributes.normal,uv=geo.attributes.uv;
  for(let i=0;i<pos.count;i++){
   const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i));
   uv.setXY(i,(nx>.5?pos.getZ(i):pos.getX(i))/2.5,(ny>.5?pos.getZ(i):pos.getY(i))/2.5);
  }
  geo.translate(x,y,z);
  if(!batches.has(material))batches.set(material,[]);batches.get(material).push(geo);
 }
 const {front,back,halfWidth,ceiling,start,end}=gate,mid=(front+back)/2;
 block(0,-.09,(start+end)/2,2*halfWidth,.28,end-start,M.pave);
 block(0,ceiling+.07,mid,2*halfWidth+.12,.22,back-front+.22,M.wood);
 for(const s of [-1,1]){
  const wallX=s*(halfWidth+.015);
  block(wallX,ceiling/2,mid,.23,ceiling,back-front+.12,M.brick);
  // Low plinths return into the existing raised forecourt on either side.
  block(wallX,.70,(front+252.80)/2,.22,1.49,front-252.80,M.stone);
  block(wallX,.70,(back+275.93)/2,.22,1.49,275.93-back,M.stone);
  const wedge=new T.Shape();wedge.moveTo(249.78,-.03);wedge.lineTo(252.82,-.03);wedge.lineTo(252.82,1.44);wedge.closePath();
  const cheek=new T.ExtrudeGeometry(wedge,{depth:.20,bevelEnabled:false});cheek.rotateY(-Math.PI/2);cheek.translate(wallX+.10,0,0);
  batches.get(M.stone).push(cheek);
  for(const face of [front,back]){
   const inward=face===front?1:-1;
   block(s*(halfWidth-.15),3.06,face,.34,6.12,.60,M.red);
   block(s*(halfWidth-.15),.23,face,.46,.46,.68,M.stone);
   const leafZ=face+inward*1.56,leafX=s*(halfWidth-.31);
   block(leafX,2.67,leafZ,.13,5.30,2.96,M.red);
   for(const dz of [-1.08,-.52,.04,.60,1.16])for(const y of [1.1,1.95,2.8,3.65,4.5])
    block(leafX-s*.08,y,leafZ+dz,.052,.084,.084,M.gold);
  }
 }
 for(const face of [front,back]){
  block(0,5.95,face,6.58,.62,.70,M.red);
  block(0,6.23,face,6.78,.16,.84,M.wood);
  block(0,6.59,face,3.0,.75,.32,M.gold);
  const canvas=document.createElement('canvas');canvas.width=600;canvas.height=144;
  const c=canvas.getContext('2d');c.fillStyle='#352825';c.fillRect(0,0,600,144);
  c.strokeStyle='#b69960';c.lineWidth=3;c.strokeRect(8,8,584,128);
  c.font='bold 96px "KaiTi","STKaiti",serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#efd798';c.fillText('新 城 门',300,76);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const plaque=new T.Mesh(new T.PlaneGeometry(2.88,.66),new T.MeshStandardMaterial({map:tex,roughness:.84}));
  plaque.position.set(0,6.59,face+(face===front?-.18:.18));plaque.rotation.y=face===front?Math.PI:0;g.add(plaque);
 }
 for(const [material,parts] of batches){
  const triangles=parts.map(p=>p.index?p.toNonIndexed():p);
  const mesh=new T.Mesh(mergeGeometries(triangles),material);mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);
  for(const part of new Set([...parts,...triangles]))part.dispose();
 }
}
