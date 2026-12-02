import {cityStreets} from './street-right-of-way.js';
import {addLakeBridge,islandCenter as dialCenter,islandRadius,onLakeIsland} from './lake-bridge.js?v=35';
import {fitCityGeometry} from './imperial-ground.js';
import {groundBlock} from './ground-block.js';
import {expandPlan,contractPlan,moveAnchor} from './imperial-layout.js';
import {placeOperaPerformer} from './opera-performer.js?v=147';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import * as T from 'three';
import {qingyangPlot,winePlot,formerWinePlot,templeFairPlot,estatePlot,estateLocal,bedroomPlots,fairStalls} from './landmark-layout.js';
import {loadLandmark} from './landmark-detail.js?v=95';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
export async function buildCity(scene){
 const loader=new T.TextureLoader();
 const [gateAsset,atlas,foliage,waterTex,reedTex]=await Promise.all([new GLTFLoader().loadAsync('assets/gate37.glb'),loader.loadAsync('assets/realistic-material-atlas.webp'),loader.loadAsync('assets/scholar-tree-foliage.webp'),loader.loadAsync('assets/water-v7.webp'),loader.loadAsync('assets/lake-reeds.webp')]);
 waterTex.colorSpace=T.SRGBColorSpace;waterTex.wrapS=waterTex.wrapT=T.RepeatWrapping;reedTex.colorSpace=T.SRGBColorSpace;const wind={value:0};
 const imperial=await loader.loadAsync('assets/imperial-atlas.webp');function imperialPart(y,h){const c=document.createElement('canvas');c.width=1024;c.height=512;c.getContext('2d').drawImage(imperial.image,0,imperial.image.height*y,imperial.image.width,imperial.image.height*h,0,0,1024,512);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;}const plaque=imperialPart(0,.455),paint=imperialPart(.455,.545);const textures=[];for(let i=0;i<4;i++){const c=document.createElement('canvas');c.width=c.height=1024;const w=atlas.image.width/2,h=atlas.image.height/2;c.getContext('2d').drawImage(atlas.image,(i%2)*w,Math.floor(i/2)*h,w,h,0,0,1024,1024);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;textures.push(t);}foliage.colorSpace=T.SRGBColorSpace;
 function mat(color,map=null,bump=.045){return new T.MeshStandardMaterial({color,map,roughness:.92,...(map?{bumpMap:map,bumpScale:bump}:{})});}
 const M={pave:mat('#d4c8af',textures[0],.08),stone:mat('#b6ada0',textures[0]),brick:mat('#b5bdc0',textures[1]),plaster:mat('#c9b99e',textures[1],.01),wood:mat('#c2a281',textures[2]),red:mat('#a95d45',textures[2]),roof:mat('#b2b6b4',textures[3],.09),goldroof:mat('#b39142',textures[3]),gold:mat('#b8914e'),pink:mat('#c29b90'),dirt:mat('#8c8671',textures[0],.02),glass:mat('#ab9a71'),leaf: new T.MeshStandardMaterial({map:foliage,alphaTest:.48,side:T.DoubleSide,roughness:.95,color:'#acb79a'}),water:new T.MeshStandardMaterial({color:'#557e74',roughness:.27,metalness:.35,transparent:true,opacity:.91}),white:mat('#d3cdb9'),cloth:mat('#a98961')};
 M.water.side=T.DoubleSide;M.water.map=waterTex;M.water.bumpMap=waterTex;M.water.bumpScale=.035;M.water.color.set('#c0cbb7');M.water.roughness=.38;M.water.metalness=.02;M.water.envMapIntensity=.35;M.water.opacity=.82;M.water.roughness=.56;M.water.envMapIntensity=.20;M.water.color.set('#75958a');
 M.reed=new T.MeshStandardMaterial({map:reedTex,alphaTest:.48,side:T.DoubleSide,roughness:1,color:'#d4d7c0'});
 for(const material of [M.leaf,M.reed]){material.onBeforeCompile=shader=>{shader.uniforms.uWindTime=wind;shader.vertexShader='uniform float uWindTime;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x += sin(uWindTime*1.5+position.x*.43+position.z*.34)*.095*uv.y; transformed.z += cos(uWindTime+position.x*.2)*.045*uv.y;');};}
 M.water.onBeforeCompile=shader=>{shader.uniforms.uWaterTime=wind;shader.vertexShader='uniform float uWaterTime;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.y += sin(position.x*1.3+uWaterTime*.65)*.015+cos(position.z*1.05+uWaterTime*.8)*.01;');};M.white=mat('#c2c0b5',textures[0],.025);M.paint=mat('#ffffff',paint);const templeTex=await loader.loadAsync('assets/temple-atlas.webp');const tc=document.createElement('canvas');tc.width=tc.height=1024;tc.getContext('2d').drawImage(templeTex.image,0,0,templeTex.image.width,templeTex.image.height/2,0,0,1024,1024);const blue=new T.CanvasTexture(tc);blue.colorSpace=T.SRGBColorSpace;blue.wrapS=blue.wrapT=T.RepeatWrapping;M.blue=mat('#ffffff',blue);const seats=[];const staticRoot=new T.Group();scene.add(staticRoot);const collisions=[],venues=[],moving=[],furnishings=[],roads=[],surfaces=[],treeNodes=[],gateSegments=[],gateSizes=[],gateFloors=[];let seed=42,buildingCount=0;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 function uv(g,unit=3){const p=g.attributes.position,n=g.attributes.normal,a=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i));a[2*i]=(x>y&&x>z?p.getZ(i):p.getX(i))/unit;a[2*i+1]=(y>x&&y>z?p.getZ(i):p.getY(i))/unit;}g.setAttribute('uv',new T.BufferAttribute(a,2));return g;}
 const reservedPlots=[qingyangPlot,winePlot,formerWinePlot,estatePlot,...bedroomPlots.map(p=>({...p,halfWidth:9.4,halfDepth:7.9}))].map(p=>({x:p.x/1.3,z:p.z/1.3,w:2*p.halfWidth/1.3,d:2*p.halfDepth/1.3}));
 function reservedPlot(x,z,w=0,d=0){return reservedPlots.some(p=>Math.abs(x-p.x)<(p.w+w)/2+.38&&Math.abs(z-p.z)<(p.d+d)/2+.38);}
 function mesh(g,geo,material,x=0,y=0,z=0){const o=new T.Mesh(geo,typeof material==='string'?M[material]:material);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o;}
 function box(g,x,y,z,w,h,d,m){const o=mesh(g,uv(new T.BoxGeometry(w,h,d)),m,x,y,z);
  if(g===staticRoot&&Math.max(w,d)>=5&&['dirt','pave','brick','stone','water'].includes(m))o.userData.groundBlock=[x,y,z,w,h,d];
  return o;}
 function cyl(g,x,y,z,r,h,m,rTop=r,n=12){return mesh(g,uv(new T.CylinderGeometry(rTop,r,h,n)),m,x,y,z);}
 function sphere(g,x,y,z,r,m,sx=1,sy=1,sz=1){const o=mesh(g,new T.SphereGeometry(r,12,8),m,x,y,z);o.scale.set(sx,sy,sz);return o;}
 function collision(x,z,w,d,type='building'){collisions.push({x,z,w,d,type});}
 const streetBuildings=[],streetSegments=[];
 function road(x,z,w,d){roads.push({x,z,w,d});}
 // Work in map coordinates before applying the palace expansion.
 function layStreets(){
  const walls=collisions.filter(c=>c.type==='wall'||c.type==='building');
  // The imported façades are rigid while the plan beneath them expands. Compare
  // world-space footprints after that transform, including the separate civic landmarks.
  const footprints=streetBuildings.map(model=>{
   const bounds=new T.Box3().setFromObject(model);
   return [bounds.min.x*1.3,bounds.max.x*1.3,bounds.min.z*1.3,bounds.max.z*1.3];
  });
  for(const b of walls)if(b.rigid){
   const offset=rigidOffset(b.rigid);
   footprints.push([(b.x+offset.x-b.w/2)*1.3,(b.x+offset.x+b.w/2)*1.3,(b.z+offset.z-b.d/2)*1.3,(b.z+offset.z+b.d/2)*1.3]);
  }
  footprints.push([71.4,147,51.9,127.5],[7.55,68.9,80.55,123.3],[-72,72,-117,-53]);
  function occupied(u,v){
   const p=expandPlan(u,v),x=p.x*1.3,z=p.z*1.3;
   if(inMoat(u,v)&&!(Math.abs(u)<=5&&v< -118))return true;
   return footprints.some(([x0,x1,z0,z1])=>x>x0-.25&&x<x1+.25&&z>z0-.25&&z<z1+.25);
  }
  function subtract(parts,lo,hi){
   return parts.flatMap(([a,b])=>hi<=a||lo>=b?[[a,b]]:[[a,Math.min(b,lo)],[Math.max(a,hi),b]].filter(([u,v])=>v-u>.08));
  }
  // Build the union of road surfaces. Perpendicular streets used to draw two
  // tops at exactly the same height across every junction.
  const laid=[];
  function pave(x,z,width,depth){
   const rect=[x-width/2,z-depth/2,x+width/2,z+depth/2];
   let free=[rect];
   for(const b of laid){
    const next=[];
    for(const a of free){
     const l=Math.max(a[0],b[0]),n=Math.max(a[1],b[1]),r=Math.min(a[2],b[2]),s=Math.min(a[3],b[3]);
     if(l>=r||n>=s){next.push(a);continue;}
     if(a[0]<l)next.push([a[0],a[1],l,a[3]]);
     if(r<a[2])next.push([r,a[1],a[2],a[3]]);
     if(a[1]<n)next.push([l,a[1],r,n]);
     if(s<a[3])next.push([l,s,r,a[3]]);
    }
    free=next;
    if(!free.length)return;
   }
   for(const [left,near,right,far] of free){
    const w=right-left,d=far-near,cx=(left+right)/2,cz=(near+far)/2;
    if(w<.00001||d<.00001)continue;
    const surface=box(staticRoot,cx,.035,cz,w,.10,d,'pave');
    surface.userData.groundBlock=[cx,.035,cz,w,.10,d];
   }
   laid.push(rect);
  }
  for(const r of roads){
   const vertical=r.d>r.w,axis=vertical?'z':'x',cross=vertical?'x':'z',len=vertical?'d':'w',width=vertical?'w':'d';
   let span=[[r[axis]-r[len]/2,r[axis]+r[len]/2]];
   for(const wall of walls)if(!wall.rigid&&Math.abs(wall[cross]-r[cross])<(wall[width]+r[width])*.5+.1)
    span=subtract(span,wall[axis]-wall[len]/2-.60,wall[axis]+wall[len]/2+.60);
   // Streets end at actual gate and private garden frontages. Keep the opening
   // on the north–south gate axis, and never draw an east–west road across its wall.
   for(const gate of gateSizes){
    if(vertical&&Math.abs(r.x-gate.x)<1.6)continue;
    if(Math.abs(gate[cross]-r[cross])>(gate[vertical?'width':'depth']+r[width])*.5)continue;
    const reach=gate[vertical?'depth':'width']*.5+.4;
    span=subtract(span,gate[axis]-reach,gate[axis]+reach);
   }
   for(const [start,end] of [...span]){
    let closed=null;
    for(let t=start;t<end+.36;t+=.35){
     const inBuilding=t<=end&&[-.5,-.25,0,.25,.5].some(side=>{
      const offset=r[cross]+side*r[width];
      return occupied(vertical?offset:t,vertical?t:offset);
     });
     if(inBuilding&&closed===null)closed=t;
     if(!inBuilding&&closed!==null){span=subtract(span,closed-.4,t+.15);closed=null;}
    }
   }
   for(const [a,b] of span){
    if(b-a<2.4)continue;
    const c=(a+b)/2;
    streetSegments.push({x:vertical?r.x:c,z:vertical?c:r.z,w:vertical?r.w:b-a,d:vertical?b-a:r.d,vertical});
    pave(vertical?r.x:c,vertical?c:r.z,vertical?r.w:b-a,vertical?b-a:r.d);
    for(const side of [-1,1]){
     const edge=r[cross]+side*(r[width]/2+.12);let kerb=[[a,b]];
     for(const other of roads)if(other!==r&&(other.d>other.w)!==vertical&&Math.abs(other[cross]-edge)<other[width]/2+.28)
      kerb=subtract(kerb,other[axis]-other[len]/2-.45,other[axis]+other[len]/2+.45);
     for(const [u,v] of kerb)box(staticRoot,vertical?edge:(u+v)/2,.105,vertical?(u+v)/2:edge,vertical?.21:v-u,.135,vertical?v-u:.21,'stone');
    }
   }
  }
 }
 const shopPlaques=Object.fromEntries(await Promise.all([['胭脂坊','rouge'],['裁缝店','tailor']].map(async ([label,id])=>{
  const tex=await loader.loadAsync('assets/plaque-'+id+'.jpg');tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return [label,tex];
 })));
 function sign(g,text,x,y,z,w=4){const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#39291c';ctx.fillRect(0,0,512,128);ctx.strokeStyle='#bca16d';ctx.lineWidth=5;ctx.strokeRect(5,5,502,118);ctx.fillStyle='#e6c991';ctx.font='bold 64px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,65);const tex=shopPlaques[text]??(text==='正阳门'?plaque:new T.CanvasTexture(c));const h=shopPlaques[text]?w/3:w/4;tex.colorSpace=T.SRGBColorSpace;box(g,x,y,z-.09,w+.12,h+.12,.18,'wood');mesh(g,new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tex,roughness:.8}),x,y,z+.02);}
 const redLantern=new T.MeshStandardMaterial({color:'#a8371f',emissive:'#a62c0d',emissiveIntensity:.22,roughness:.8});
 function lantern(g,x,y,z,big=false){const s=big?1.5:1;box(g,x,y+.6*s,z,.025,.55*s,.025,'wood');sphere(g,x,y,z,.32*s,redLantern,1,1.2,1);for(let a=0;a<6;a++){const ang=a*Math.PI/3;const o=cyl(g,x+Math.cos(ang)*.28*s,y,z+Math.sin(ang)*.28*s,.012,.64*s,'gold',.012,4);}cyl(g,x,y-.42*s,z,.07,.25*s,'gold');}
 function roof(g,x,y,z,w,d,gold=false){
 box(g,x,y-.15,z,w,.4,d,'wood');
 if(gold){for(const side of [-1,1]){box(g,x,y-.5,z+side*d/2,w,.75,.3,'paint');for(let a=-w/2+1;a<w/2;a+=2.4){for(let level=0;level<3;level++){box(g,x+a,y-.8+level*.2,z+side*(d/2+.15+level*.12),.45+level*.35,.17,.6,'paint');}}}}
const nx=12,nz=20,verts=[],uvs=[],idx=[],height=Math.min(2.5,d*.25);for(let j=0;j<=nz;j++){const v=j/nz,t=(v-.5)*2;for(let i=0;i<=nx;i++){const u=i/nx,xx=(u-.5)*(w+1.4);let yy=height*Math.pow(1-Math.abs(t),1.5)+.35*Math.pow(Math.abs(t),8)+.22*Math.pow(Math.abs((u-.5)*2),8);verts.push(xx,yy,(v-.5)*(d+1.8));uvs.push(u*w/3,v*d/3);}}for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+nx+1;idx.push(a,b,a+1,b,b+1,a+1);}// Close the roof with a shared eave perimeter. The tile skin is its only upper face.
 const count=verts.length/3;
 for(let i=0;i<count;i++){verts.push(verts[i*3],-.28,verts[i*3+2]);uvs.push(uvs[i*2],uvs[i*2+1]);}
 const upper=idx.length;
 for(let i=0;i<upper;i+=3)idx.push(count+idx[i],count+idx[i+2],count+idx[i+1]);
 const rim=[];
 for(let i=0;i<=nx;i++)rim.push(i);
 for(let j=1;j<=nz;j++)rim.push(j*(nx+1)+nx);
 for(let i=nx-1;i>=0;i--)rim.push(nz*(nx+1)+i);
 for(let j=nz-1;j>0;j--)rim.push(j*(nx+1));
 // The fascia has a vertical grain and its own normals at the sharp eave.
 for(let i=0;i<rim.length;i++){
  const a=rim[i],b=rim[(i+1)%rim.length],start=verts.length/3;
  const length=Math.hypot(verts[3*a]-verts[3*b],verts[3*a+2]-verts[3*b+2]);
  for(const j of [a,b,b+count,a+count])verts.push(verts[3*j],verts[3*j+1],verts[3*j+2]);
  uvs.push(0,(verts[3*a+1]+.28)/3,length/3,(verts[3*b+1]+.28)/3,length/3,0,0,0);
  idx.push(start,start+1,start+2,start,start+2,start+3);
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(idx);geo.computeVertexNormals();const o=mesh(g,geo,gold?'goldroof':'roof',x,y,z);o.material.side=T.DoubleSide;box(g,x,y+height+.05,z,w+1.6,.16,.2,gold?'gold':'stone');for(let side of [-1,1])box(g,x,y+.1,z+side*(d/2+.9),w+1.4,.18,.15,'wood');}
 function windows(g,x,y,z,w){box(g,x,y,z,w,1.45,.13,'wood');box(g,x,y,z+.075,w-.14,1.28,.035,'glass');for(let i=-w/2+.15;i<w/2;i+=.24)box(g,x+i,y,z+.13,.045,1.3,.045,'wood');for(let i=-.55;i<=.6;i+=.35)box(g,x,y+i,z+.14,w,.04,.04,'wood');}
 function hall(g,x,z,w,d,f=1,kind='plaster',gold=false,open=false){g.userData.rigid=true;buildingCount++;const h=3.2*f;box(g,x,.25,z,w+.4,.5,d+.4,'stone');if(open){box(g,x,h/2+.4,z-d/2+.1,w,h,.2,kind);for(const s of [-1,1])box(g,x+s*w/2,h/2+.4,z,.2,h,d,kind);}else box(g,x,h/2+.4,z,w,h+.45,d,kind);
  for(let floor=0;floor<f;floor++){const yy=floor*3.2+.4;for(let a=-w/2+.4;a<=w/2-.3;a+=2.4){box(g,x+a,yy+1.6,z+d/2+.16,.15,3.2,.2,'wood');if(!open&&Math.abs(a)>1.25)windows(g,x+a+.9,yy+1.8,z+d/2+.15,1.35);}if(floor){if(open){const canopy=box(g,x,yy-.12,z+d/2+.35,w+1.2,.22,1.55,'roof');canopy.rotation.x=.13;}else roof(g,x,yy-.1,z,w+.25,d,gold);box(g,x,yy+.65,z+d/2+.9,w,.075,.1,'wood');for(let a=-w/2;a<=w/2;a+=.5)box(g,x+a,yy+.4,z+d/2+.9,.05,.9,.05,'wood');}}
  roof(g,x,h+.4,z,w,d,gold);if(!open){box(g,x,1.55,z+d/2+.18,1.5,2.35,.16,'wood');for(let i=0;i<3;i++)box(g,x,.1+i*.13,z+d/2+1-i*.3,2.2,.22,.7,'stone');}return h;
 }
 function tree(x,z,size=1){if(reservedPlot(x,z,size*2.9,size*2.9))return;const g=new T.Group();g.position.set(x,0,z);treeNodes.push(g);staticRoot.add(g);cyl(g,0,2*size,0,.2*size,4*size,'wood',.1*size,7);for(let i=0;i<3;i++){const a=i*2.4,o=cyl(g,Math.sin(a)*.45*size,3.3*size,Math.cos(a)*.45*size,.09*size,2*size,'wood',.03*size,5);o.rotation.z=.6;}
  for(let i=0;i<9;i++){const o=mesh(g,new T.PlaneGeometry((2.6+rng())*size,(2.5+rng())*size),'leaf',Math.sin(i*2.4)*size*1.1,(3.8+(i%3)*.65)*size,Math.cos(i*2.4)*size*1.1);o.rotation.y=i*Math.PI*.41;o.rotation.x=i%4===3?-.65:.1;}}
 function jar(g,x,z,color='wood',size=.5){const pts=[];for(const [r,y]of [[.38,0],[.65,.3],[.72,.8],[.4,1.1],[.42,1.2]])pts.push(new T.Vector2(r*size,y*size));mesh(g,new T.LatheGeometry(pts,14),color,x,0,z);}
 function table(g,x,z){g.updateWorldMatrix(true,false);const wp=g.localToWorld(new T.Vector3(x,0,z));collision(wp.x,wp.z,1.5,1.5,'table');cyl(g,x,.8,z,.7,.12,'wood');cyl(g,x,.4,z,.08,.8,'wood');for(const a of [0,2.1,4.2]){const xx=x+Math.sin(a),zz=z+Math.cos(a);box(g,xx,.48,zz,.5,.12,.4,'wood');seats.push({x:wp.x+xx-x,z:wp.z+zz-z,y:wp.y+.54,angle:a+Math.PI});for(const s of [-.15,.15])box(g,xx+s,.22,zz,.06,.45,.06,'wood');}cyl(g,x,.94,z,.11,.16,'white');}
 function courtyard(x,z,w=11,d=12,label=null){if(!label){housing.push([x,z]);return;}const first=collisions.length;const g=new T.Group();g.position.set(x,0,z);staticRoot.add(g);box(g,0,.03,0,w,.1,d,'pave');hall(g,0,-d/2+2,w,4);for(const side of [-1,1]){hall(g,side*(w/2-1.4),1,2.8,d-4);collision(x+side*(w/2-1.4),z+1,3,d-4);}collision(x,z-d/2+2,w,4);for(const side of [-1,1]){box(g,side*(w/4+1),1.3,d/2,w/2-2,2.6,.3,'brick');collision(x+side*(w/4+1),z+d/2,w/2-2,.3);}if(label)sign(g,label,0,2.6,d/2+.2,3);tree(x,z, .5);for(const c of collisions.slice(first))c.rigid=g.position;return g;}
 const marketModels=await Promise.all(['shop','booth','residence','lane-house'].map(async name=>{
  const model=(await new GLTFLoader().loadAsync('assets/market-'+name+(name==='shop'?'-solid-71.glb':'-solid.glb'))).scene;
  const bounds=new T.Box3().setFromObject(model,true);
  return {name,model,size:bounds.getSize(new T.Vector3()),center:bounds.getCenter(new T.Vector3()),base:bounds.min.y};
 }));
 const marketSpots=[],housing=[],bedroomFacades=[];
 let stallIndex=0;
 function plotClear(x,z,w,d,margin=.55){
  return ![...roads,...collisions].some(b=>Math.abs(b.x-x)<(w+b.w)/2+margin&&Math.abs(b.z-z)<(d+b.d)/2+margin);
 }
 const facadeCells=new Map(),pavingCells=new Map();
 function pavingHeight(x,z){
  let y=-Infinity;
  const floor=pavingCells.get(Math.floor(x/2)+','+Math.floor(z/2));
  if(!floor)return y;
  for(const [a,b,c,den] of floor){
   const u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/den;
   const v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/den;
   if(u>=-.0001&&v>=-.0001&&u+v<=1.0001)y=Math.max(y,u*a.y+v*b.y+(1-u-v)*c.y);
  }
  return y;
 }
 function traceFacades(group){
  group.updateWorldMatrix(true,true);
  group.traverse(m=>{
   if(!m.isMesh)return;
   m.userData.imported=true;
   const pos=m.geometry.attributes.position,idx=m.geometry.index,n=idx?idx.count:pos.count;
   for(let i=0;i<n;i+=3){
    const e=m.matrixWorld.elements;
    const height=k=>{const j=idx?idx.getX(i+k):i+k;return e[1]*pos.getX(j)+e[5]*pos.getY(j)+e[9]*pos.getZ(j)+e[13];};
    const ya=height(0),yb=height(1),yc=height(2);
    if(Math.min(ya,yb,yc)>1.7||Math.max(ya,yb,yc)<.06)continue;
    const v=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(pos,idx?idx.getX(i+k):i+k).applyMatrix4(m.matrixWorld));
    const low=Math.min(ya,yb,yc),high=Math.max(ya,yb,yc);
    if(low>=.035&&high<=.79&&high-low<.09){
     const [a,b,c]=v,den=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);
     if(Math.abs(den)>.045){
      for(let u=Math.floor(Math.min(a.x,b.x,c.x)/2);u<=Math.floor(Math.max(a.x,b.x,c.x)/2);u++)
       for(let w=Math.floor(Math.min(a.z,b.z,c.z)/2);w<=Math.floor(Math.max(a.z,b.z,c.z)/2);w++){
        const key=u+','+w;if(!pavingCells.has(key))pavingCells.set(key,[]);
        pavingCells.get(key).push([a,b,c,den]);
       }
     }
    }
    for(const y of [.48,1.05,1.7]){
     const hits=[];
     for(let k=0;k<3;k++){const a=v[k],b=v[(k+1)%3];if((a.y>y)!==(b.y>y))hits.push(a.clone().lerp(b,(y-a.y)/(b.y-a.y)));}
     if(hits.length!==2)continue;
     const [a,b]=hits;
     for(let u=Math.floor((Math.min(a.x,b.x)-.2)/2);u<=Math.floor((Math.max(a.x,b.x)+.2)/2);u++)
      for(let w=Math.floor((Math.min(a.z,b.z)-.2)/2);w<=Math.floor((Math.max(a.z,b.z)+.2)/2);w++){
       const key=u+','+w;if(!facadeCells.has(key))facadeCells.set(key,[]);facadeCells.get(key).push([a,b,high]);
      }
    }
   }
  });
 }
 function facadeBlocked(u,v,feet=0){
  const {x,z}=expandPlan(u,v);
  return facadeCells.get(Math.floor(x/2)+','+Math.floor(z/2))?.some(([a,b,high])=>{
   const dx=b.x-a.x,dz=b.z-a.z,t=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
   const px=a.x+t*dx,pz=a.z+t*dz;
   if(Math.hypot(x-px,z-pz)>=.16||feet>0&&high+.02<feet)return false;
   if(high>.79)return true;
   // A riser adjoining a broad horizontal tread can be stepped on from either side.
   const len=Math.hypot(dx,dz)||1,nx=-dz/len*.12,nz=dx/len*.12;
   return Math.max(pavingHeight(px+nx,pz+nz),pavingHeight(px-nx,pz-nz))<high-.08;
  });
 }
 function removeGrocerBanner(model){
  // The donor's two-sided hanging sign is separate from its posts and roof.
  model.updateMatrixWorld(true);
  const v=new T.Vector3();
  model.traverse(o=>{
   if(!o.isMesh||o.material.name!=='nt_r0515.tga.001')return;
   const g=o.geometry,pos=g.attributes.position,ix=g.index,kept=[];
   const count=ix?ix.count:pos.count;
   for(let i=0;i<count;i+=3){
    const ids=[0,1,2].map(j=>ix?ix.getX(i+j):i+j);
    const banner=ids.every(j=>{
     v.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld);
     return v.x>2.075&&v.x<2.137&&v.z>.716&&v.z<.74&&v.y<.204;
    });
    if(!banner)kept.push(...ids);
   }
   if(kept.length<count){o.geometry=g.clone();o.geometry.setIndex(kept);}
  });
 }
 function imported(asset,x,z,angle,scale,clearBanner=false){
  const stand=new T.Group(),model=asset.model.clone(true);
  if(clearBanner)removeGrocerBanner(model);
  model.scale.set(scale,scale*1.3,scale);
  model.position.set(-asset.center.x*scale,-asset.base*scale*1.3,-asset.center.z*scale);
  stand.add(model);
  // The residence source ends at three posts across its rear elevation.
  // Build a recessed exterior wall and leave a door into the existing passage.
  if(asset.name==='residence'){
   const w=asset.size.x*scale,d=asset.size.z*scale,h=asset.size.y*scale*1.3;
   const span=.735*w,door=1.28,mid=.16*w,yTop=h*.48,back=-d*.19;
   const left=-span/2,right=span/2,doorL=mid-door/2,doorR=mid+door/2;
   for(const [a,b] of [[left,doorL],[doorR,right]]){
    box(stand,(a+b)/2,yTop/2,back,b-a,yTop,.16,'plaster');
    box(stand,(a+b)/2,.22,back,b-a,.44,.20,'brick');
   }
   if(yTop>2.3)box(stand,mid,(2.3+yTop)/2,back,door,yTop-2.3,.16,'wood');
   for(const xx of [doorL,doorR])box(stand,xx,1.15,back,.10,2.3,.22,'wood');
   box(stand,0,.03,d*.04,span,.14,d*.51,'stone');
  }
  stand.rotation.y=angle;stand.position.set(x,-.045,z);moveAnchor(stand.position);stand.userData.fitted=true;staticRoot.add(stand);streetBuildings.push(stand);traceFacades(stand);return stand;
 }
 function placeResidence(x,z,bedroom=null){
  const asset=bedroom?marketModels.find(m=>m.name===bedroom.model):marketModels[2+(buildingCount%2)],scale=25/1.3;
  const sideways=asset.size.z>asset.size.x;
  const w=(sideways?asset.size.z:asset.size.x)*scale,d=(sideways?asset.size.x:asset.size.z)*scale;
  for(const [dx,dz] of [[0,0],[0,2],[0,-2],[3,0],[-3,0],[3,3],[-3,-3]]){
   const px=x+dx,pz=z+dz;
   if(!bedroom){
    const p=expandPlan(px,pz);
    if(bedroomPlots.some(b=>Math.abs(p.x*1.3-b.oldX)<w*.65+8&&Math.abs(p.z*1.3-b.oldZ)<d*.65+5))continue;
    if(!plotClear(px,pz,w,d)||reserve.some(b=>Math.abs(px-b.x)<(b.w+w)/2&&Math.abs(pz-b.z)<(b.d+d)/2))continue;
   }
   const stand=imported(asset,px,pz,sideways?Math.PI/2:0,scale);
   if(bedroom){
    const center=stand.position;
    const ray=new T.Raycaster(),dir=new T.Vector3(0,0,-1);let best=null;
    for(const off of [0,-1.25,1.25,-2.5,2.5,-3.6,3.6]){
     const x=center.x+off,hits=[];
     for(const lateral of [-.78,-.39,0,.39,.78])for(const h of [.62,1.55,2.15]){
      ray.set(new T.Vector3(x+lateral,h,center.z+20),dir);
      const hit=ray.intersectObject(stand,true)[0];if(hit)hits.push(hit.point.z);
     }
     if(hits.length!==15)continue;
     const high=Math.max(...hits),spread=high-Math.min(...hits),score=spread*8+(high-center.z)*.23+Math.abs(off)*.035;
     if(!best||score<best.score)best={score,x:x*1.3,z:high*1.3};
    }
    if(!best)throw Error(bedroom.name+"未找到外门");
    bedroomFacades.push({name:bedroom.name,x:best.x,z:best.z});
   }
   collision(px,pz,w*.95,d*.95,'plot');buildingCount++;return;
  }
 }
 function stall(x,z,angle=0,width=4.2){
  const asset=marketModels[stallIndex++%2],scale=width*2/asset.size.x;
  const sideways=Math.abs(Math.sin(angle))>.5;
  const w=(sideways?asset.size.z:asset.size.x)*scale,d=(sideways?asset.size.x:asset.size.z)*scale;
  // Fit the entire plot outside intersections, including the units of the imported meshes.
  if(roads.some(r=>Math.abs(x-r.x)<(w+r.w)/2+.55&&Math.abs(z-r.z)<(d+r.d)/2+.55)){
   const originalX=x,originalZ=z;let found=false;
   for(let step=1;step<=28&&!found;step++)for(let i=0;i<step*6;i++){
    const theta=i*2*Math.PI/(step*6),nx=originalX+Math.sin(theta)*step,nz=originalZ+Math.cos(theta)*step;
    if(Math.abs(nx)>114||nz<33.5||nz>108)continue;
    if(reservedPlot(nx,nz,w,d)||!plotClear(nx,nz,w,d,.55))continue;
    x=nx;z=nz;found=true;break;
   }
   if(!found)return;
  }
  if(reservedPlot(x,z,w,d))return;
  imported(asset,x,z,angle,scale);
  collision(x,z,w*.95,d*.95,'plot');
  if(sideways)marketSpots.push({x:x+Math.sin(angle)*(w/2+.62),z,angle});
 }
 // Ground, inner and outer city: coordinates follow the supplied north-up map.
 const channels=[[-102,-44,4,152],[102,-44,4,152],[0,-122,208,4],[-124,73,4,88],[124,73,4,88],[-66,118,108,4],[66,118,108,4],[-52.8,-35,3,61],[52.8,-35,3,61]];
 function inMoat(x,z){return channels.some(([cx,cz,w,d])=>Math.abs(x-cx)<w/2&&Math.abs(z-cz)<d/2)&&!(Math.abs(x)<4&&z< -118);}
 box(staticRoot,0,-2.62,0,1400,.4,1400,'dirt');
 const xs=new Set([-700,700,-94,-44]),zs=new Set([-700,700,-100,-40]);
 for(const [x,z,w,d] of channels){xs.add(x-w/2);xs.add(x+w/2);zs.add(z-d/2);zs.add(z+d/2);}
 const ax=[...xs].sort((a,b)=>a-b),az=[...zs].sort((a,b)=>a-b);
 const wet=(x,z)=>channels.some(([a,b,w,d])=>Math.abs(x-a)<w/2&&Math.abs(z-b)<d/2);
 for(let i=1;i<ax.length;i++)for(let j=1;j<az.length;j++){
  const x=(ax[i]+ax[i-1])/2,z=(az[j]+az[j-1])/2,w=ax[i]-ax[i-1],d=az[j]-az[j-1];
  if(wet(x,z)){
   box(staticRoot,x,-.87,z,w,.04,d,'water');
   for(const side of [-1,1]){
    if(!wet(x+side*(w/2+.001),z))box(staticRoot,x+side*w/2,-1.2,z,.10,2.32,d,'stone');
    if(!wet(x,z+side*(d/2+.001)))box(staticRoot,x,-1.2,z+side*d/2,w,2.32,.1,'stone');
   }
  }else if(!(x> -94&&x< -44&&z> -100&&z< -40))box(staticRoot,x,-1.24,z,w,2.4,d,'dirt');
 }
 road(0,70,10,82);road(0,-96,8,40);road(-47,6.5,5,97);road(-47,-107.5,5,15);road(47,-30,5,170);road(-93,-35,3,160);road(91,-30,4,170);for(const z of [-104,-67,-29,23]){if(z===-67)road(24.5,z,137,5);else road(0,z,186,5);}// The east market road passes outside the northern edge of the Temple of Heaven.
 road(-35.5,45,161,5);road(45,40,5,15);road(80.5,35,71,5);
 // East of the main avenue the southern street skirts both the fair and the temple stairs.
 road(-58,91,116,5);road(58,104,116,5);road(-61,71,4,72);road(60,70,4,70);
 road(0,150,10,74);road(0,-140,9,45);road(-44,-69.3,3.8,8);
 const streetOverlaps=cityStreets(roads);
 function wallSegment(x,z,w,d,h=4){box(staticRoot,x,h/2,z,w,h,d,'brick');box(staticRoot,x,h+.12,z,w+.25,.25,d+.25,'stone');const len=Math.max(w,d);for(let a=-len/2;a<len/2;a+=1.8){if(w>d)box(staticRoot,x+a,h+.6,z,.85,1,d,'brick');else box(staticRoot,x,h+.6,z+a,w,1,.85,'brick');}collision(x,z,w,d,'wall');}
 function gate(x,z,name,w=13){const edgeStart=gateSegments.length;const imperial=name==='午门'||name==='神武门';const model=gateAsset.scene.clone(true);model.rotation.y=Math.PI/2;model.updateMatrixWorld(true);const bound=new T.Box3().setFromObject(model),v=bound.getSize(new T.Vector3()),c=bound.getCenter(new T.Vector3()),scale=18/v.y;model.scale.set(scale,scale*(imperial?2:1),scale);model.position.set(x-c.x*scale,-bound.min.y*model.scale.y,z-c.z*scale);staticRoot.add(model);model.updateWorldMatrix(true,true);box(staticRoot,x,.21,z,3.6,.42,v.z*scale+.4,'stone');for(const side of [-1,1]){box(staticRoot,x,.07,z+side*(v.z*scale/2+.8),3.8,.14,.8,'stone');box(staticRoot,x,.14,z+side*(v.z*scale/2+.35),3.8,.28,.6,'stone');}gateSizes.push({name,x,z,width:v.x*scale,depth:v.z*scale,height:imperial?36:18});
 model.traverse(m=>{if(!m.isMesh)return;m.userData.gateFloorSampled=true;const pos=m.geometry.attributes.position,idx=m.geometry.index,vec=new T.Vector3();const count=m.geometry.userData.originalIndexCount??(idx?idx.count:pos.count);for(let i=0;i<count;i+=3){const vs=[];for(let j=0;j<3;j++){vec.fromBufferAttribute(pos,idx?idx.getX(i+j):i+j).applyMatrix4(m.matrixWorld);vs.push(vec.clone());}const normal=vs[1].clone().sub(vs[0]).cross(vs[2].clone().sub(vs[0])).normalize();if(normal.y>.5&&Math.max(...vs.map(v=>v.y))<2.5&&Math.min(...vs.map(v=>v.y))>-.1)gateFloors.push(vs);for(const h of [ .45,1.15,1.7 ].map(level=>level+(imperial?.60:.30))){const points=[];for(let j=0;j<3;j++){const a=vs[j],b=vs[(j+1)%3];if((a.y<=h&&b.y>h)||(b.y<=h&&a.y>h)){const t=(h-a.y)/(b.y-a.y);points.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}}if(points.length===2)gateSegments.push([points[0],points[1]]);}}});
 // Meet the solid lower gatehouse at the wall centreline. The eaves extend farther than the footings.
 const ends=[];
 for(const [a,b] of gateSegments.slice(edgeStart)){
  if((a.z-z)*(b.z-z)>0||Math.abs(b.z-a.z)<.00001)continue;
  ends.push(a.x+(b.x-a.x)*(z-a.z)/(b.z-a.z));
 }
 const opening=imperial?5.5:name==='永定门'?12:10;
 if(ends.length)for(const side of [-1,1]){
  const contact=Math.max(...ends.map(v=>(v-x)*side))-.09;
  if(contact<opening)wallSegment(x+side*(opening+contact)/2,z,opening-contact+.10,imperial?1.2:1.8,imperial?8:4);
 }
}


 for(const x of [-98,98])wallSegment(x,-43,1.8,150);for(const s of [-1,1])wallSegment(s*54,-118,88,1.8);gate(0,-118,'钟鼓北街');for(const s of [-1,1])wallSegment(s*54,31,88,1.8);gate(0,31,'正阳门');for(const x of [-120,120])wallSegment(x,72,1.8,82);for(const s of [-1,1])wallSegment(s*66,113,108,1.8);gate(0,113,'永定门');for(const s of [-1,1])wallSegment(s*109,31,22,1.8);
 function cornerTower(x,z){
  const g=new T.Group();g.position.set(x,4,z);staticRoot.add(g);
  box(g,0,-2.02,0,5.55,4.12,5.55,'brick');
  box(g,0,-.16,0,5.8,.32,5.8,'stone');
  hall(g,0,0,5,5,1,'red');collision(x,z,5.55,5.55);collisions.at(-1).rigid=g.position;
 }
 for(const x of [-98,98])for(const z of [-118,31])cornerTower(x,z);
 for(const x of [-120,120])for(const z of [31,113])cornerTower(x,z);
 // Moats follow the stepped city outline. Water remains below the road level.
 
 // Palace precinct, three main halls, northern hill and axis towers.
 road(0,-30,6,80);box(staticRoot,0,.08,-34,76,.2,50,'pave');for(const x of [-50,50]){wallSegment(x,-35,1.2,57,8);}for(const z of [-64,-6]){for(const s of [-1,1])wallSegment(s*27.75,z,44.5,1.2,8);gate(0,z,z===-6?'午门':'神武门',11);}
  // gate pavilions on processional route

 // Irregular western lake and white stupa island.
 const lakeShape=new T.Shape();lakeShape.moveTo(-86,-91);lakeShape.bezierCurveTo(-70,-105,-45,-92,-49,-78);lakeShape.bezierCurveTo(-49,-68,-42,-55,-56,-46);lakeShape.bezierCurveTo(-70,-37,-89,-44,-90,-57);lakeShape.bezierCurveTo(-96,-73,-90,-83,-86,-91);const lakeGeo=new T.ShapeGeometry(lakeShape,32);lakeGeo.rotateX(Math.PI/2);uv(lakeGeo,6);mesh(staticRoot,lakeGeo,'water',0,-.69,0);
 const shoreGround=new T.Shape();shoreGround.moveTo(-94,-100);shoreGround.lineTo(-44,-100);shoreGround.lineTo(-44,-40);shoreGround.lineTo(-94,-40);shoreGround.closePath();shoreGround.holes.push(new T.Path(lakeShape.getPoints(160)));const dryGeo=new T.ShapeGeometry(shoreGround);dryGeo.rotateX(Math.PI/2);uv(dryGeo,3);const earth=M.dirt.clone();earth.side=T.DoubleSide;mesh(staticRoot,dryGeo,earth,0,-.04,0);
 box(staticRoot,0,.06,-122,8,.23,5,'pave'); // shape coordinates use x,z after rotation
 // ShapeGeometry rotation maps y to z, lake world coordinates remain north-west.
  cyl(scene,dialCenter.x,-.66,dialCenter.z,islandRadius-.05,2.18,'stone',islandRadius,64).name='日晷圆台';
 const dial=(await loadLandmark('assets/lake-sundial.glb')).scene;

 dial.name='湖心日晷';dial.scale.set(3/1.3,3,3/1.3);dial.position.set(dialCenter.x,.435,dialCenter.z);
 dial.traverse(o=>{if(o.isMesh){o.receiveShadow=o.castShadow=true;}});scene.add(dial);
 const bridgeEnd=expandPlan(-50,-73),towardBridge=new T.Vector2(bridgeEnd.x-dialCenter.x,bridgeEnd.z-dialCenter.z).setLength(islandRadius-1);
 const dialEntry=contractPlan(dialCenter.x+towardBridge.x,dialCenter.z+towardBridge.y);
 venues.push({name:'湖心日晷',x:-68,z:-73,entry:new T.Vector3(dialEntry.x,.43,dialEntry.z),desc:'沿石桥来到湖心岛，斜置的晷面上刻着时辰，中央的晷针投下日影。'});
 // A freestanding stone marker faces the bridge, clear of the round plinth.
 const marker=new T.Group();marker.position.set(-74.25,.43,-73);marker.rotation.y=Math.PI/2;staticRoot.add(marker);
 box(marker,0,.11,0,1.42,.22,.52,'stone');
 box(marker,0,.62,0,1.24,.88,.28,'stone');
 sign(marker,'湖心日晷',0,.78,.18,1.06);
 collision(-74.25,-73,.52,1.42);
 for(let i=0;i<22;i++){const a=i*Math.PI*2/22;tree(-69+Math.sin(a)*22,-73+Math.cos(a)*27,.6+rng()*.5);}
 // Natural silty shoreline, stones, reeds and low grass follow the actual lake contour.
 const lakePoints=lakeShape.getPoints(160),bankVerts=[],bankUV=[],bankIndices=[];
 for(let i=0;i<lakePoints.length;i++){const p=lakePoints[i],out=p.clone().sub(new T.Vector2(-69,-73)).normalize();for(const t of [-1.05,1.25]){bankVerts.push(p.x+out.x*t,t<0?-1.55:.09,p.y+out.y*t);bankUV.push(i/10,t);}}
 for(let i=0;i<lakePoints.length-1;i++){const a=i*2;bankIndices.push(a,a+2,a+1,a+1,a+2,a+3);}const bank=new T.BufferGeometry();bank.setAttribute('position',new T.Float32BufferAttribute(bankVerts,3));bank.setAttribute('uv',new T.Float32BufferAttribute(bankUV,2));bank.setIndex(bankIndices);bank.computeVertexNormals();const bankMat=mat('#b9b08c',textures[0]);bankMat.side=T.DoubleSide;mesh(staticRoot,bank,bankMat);
 for(let i=0;i<lakePoints.length;i+=5){const p=lakePoints[i],out=p.clone().sub(new T.Vector2(-69,-73)).normalize();for(let j=0;j<(rng()>.7?2:1);j++){const x=p.x+out.x*(.5+rng()),z=p.y+out.y*(.5+rng()),size=.8+rng()*.6;const plant=mesh(staticRoot,new T.PlaneGeometry(2*size,1.4*size),'reed',x,.7*size+.06,z);plant.rotation.y=rng()*Math.PI;}
  if(i%6===0){const o=sphere(staticRoot,p.x+out.x*.25,.04,p.y+out.y*.25,.25+rng()*.15,'stone',1,.4,.7);}}
 function insideLake(x,z){let inside=false;for(let i=0,j=lakePoints.length-1;i<lakePoints.length;j=i++){const a=lakePoints[i],b=lakePoints[j];if(((a.y>z)!==(b.y>z))&&(x<(b.x-a.x)*(z-a.y)/(b.y-a.y)+a.x))inside=!inside;}if(!inside)return false;const q=expandPlan(x,z);return !onLakeIsland(q.x,q.z);}
 // South-eastern Temple of Heaven park, west altar.
 for(let i=0;i<20;i++){const a=i*2.4;tree(84+Math.sin(a)*31,69+Math.cos(a)*31,.6+rng()*.5);}
 for(let i=0;i<3;i++)cyl(staticRoot,-91,.15+i*.25,83,7-i,.3,'white',7-i,40);
 // Public venues, in the same relative places as the map.
 const defs=[['茶楼','tea',-70,-29,13,10,2],['宅院',null,estatePlot.x/1.3,estatePlot.z/1.3,estatePlot.halfWidth*2/1.3,estatePlot.halfDepth*2/1.3,1],['染坊',null,-65,10,14,10,1],['铁匠铺','smith',73,11,15,10,1],['庙会',null,templeFairPlot.x/1.3,templeFairPlot.z/1.3,14,10,1],['戏院','theater',-43,84,21,17,3],['裁缝店',null,-19,54,12,10,1],['酒楼','wine',winePlot.x/1.3,winePlot.z/1.3,16,15,2],['胭脂坊','rouge',51,53,11,10,1],['灯会',null,31,84,20,8,0],['书画斋','books',-58,53,10,9,3]];
 const [teaAsset,stageAsset,stageResponse,performer,wineAsset,estate,estateResponse]=await Promise.all([new GLTFLoader().loadAsync('assets/tea-open-71.glb'),new GLTFLoader().loadAsync('assets/opera-solid.glb'),fetch('assets/opera-solid.bin'),new GLTFLoader().loadAsync('assets/market-crowd/citizen-1.glb?v=127'),loadLandmark('assets/octagonal-wine-house.glb'),new GLTFLoader().loadAsync('assets/residential-estate.glb'),fetch('assets/residential-estate.bin')]);
 if(!stageResponse.ok)throw Error('戏台碰撞数据加载失败');
 if(!estateResponse.ok)throw Error('宅院地面载入失败');
 const estateFloors=new Int16Array(await estateResponse.arrayBuffer());
 if(estateFloors.length!==221*221)throw Error('宅院地面尺寸异常');
 function estateLevel(q){
  const {u,v}=estateLocal(q.x*1.3,q.z*1.3);
  const c=Math.round((u+22)*5),r=Math.round((v+22)*5);
  return r>=0&&r<221&&c>=0&&c<221?estateFloors[r*221+c]*estatePlot.scale/100:0;
 }
 const perform=placeOperaPerformer(scene,performer);
 const stageHeights=new Int16Array(await stageResponse.arrayBuffer());
 if(stageHeights.length!==2*201*251)throw Error('戏台地面尺寸异常');
 function stageLevel(x,z,from=0){const c=Math.round((x+43)*13)+100,r=Math.round((z-80)*13)+125;if(c<0||c>=201||r<0||r>=251)return 0;
  const i=r*201+c,lo=stageHeights[i]/100,hi=stageHeights[201*251+i]/100;
  return hi>=0&&Math.abs(hi-from)<Math.abs(lo-from)?hi:lo;}
 function landmark(asset,x,z,collide){const m=asset.scene;m.position.set(x,asset===wineAsset?-.04:asset===estate?0:.12,z);m.scale.set(1/1.3,1,1/1.3);scene.add(m);m.traverse(o=>{if(o.isMesh){o.receiveShadow=true;o.castShadow=true;}});moveAnchor(m.position);streetBuildings.push(m);if(collide)traceFacades(m);buildingCount++;}
 // Keep the former estate grounds clear when the surrounding neighbourhoods are populated.
 const special=[...reservedPlots,{x:74,z:-86,w:44,d:60},{x:templeFairPlot.x/1.3,z:templeFairPlot.z/1.3,w:53,d:15}];for(const [name,ref,x,z,w,d,f]of defs){const collisionStart=collisions.length;const g=new T.Group();g.position.set(x,0,z);staticRoot.add(g);special.push({x,z,w:w+6,d:d+12});if(name==='戏院'){landmark(stageAsset,x,80,false);}else if(name==='茶楼'){landmark(teaAsset,x,z,true);}else if(name==='宅院'){estate.scene.name='南城宅院';landmark(estate,x,z,false);estate.scene.rotation.y=-Math.PI/2;estate.scene.scale.multiplyScalar(estatePlot.scale);}else if(name==='酒楼'){landmark(wineAsset,x,z,true);
 }else if(name==='书画斋'){
  const source=(await new GLTFLoader().loadAsync('assets/bookshop59.glb')).scene;
  const bounds=new T.Box3().setFromObject(source,true),size=bounds.getSize(new T.Vector3());
  const shop=imported({name:'bookshop',model:source,size,center:bounds.getCenter(new T.Vector3()),base:bounds.min.y},x,z,-Math.PI/2,w/size.z);
  shop.name='书画斋';buildingCount++;
 }else if(name==='胭脂坊'||name==='裁缝店'){
  const tailor=name==='裁缝店',asset=marketModels[tailor?1:2],scale=25/1.3;
  const shop=imported(asset,x,z,tailor?0:Math.PI,scale,!tailor);buildingCount++;
  const height=tailor?5.45:3.65,signX=tailor?0:-asset.size.x*scale*.16;
  const ray=new T.Raycaster(new T.Vector3(x+signX,height,z+asset.size.z*scale),new T.Vector3(0,0,-1));
  const facade=ray.intersectObject(shop,true)[0];
  const front=facade?facade.point.z-z:asset.size.z*scale*.35;
  sign(g,name,signX,height,front+.16,3.65);
 }else if(name==='铁匠铺'){
  const forge=marketModels[1],scale=Math.min((w-1)/forge.size.x,(d-.9)/forge.size.z);
  const shop=imported(forge,x,z-.8,0,scale,true);shop.name='铁匠铺';buildingCount++;
  collision(x-5,z+5.4,2,1.4);collision(x-2,z+6,1.1,.5);
 }else if(f){hall(g,0,0,w,d,f,name==='胭脂坊'?'pink':'plaster',false,name==='茶楼');collision(x,z,w,d);}
 if(f&&!['宅院','酒楼','戏院','茶楼','胭脂坊','裁缝店','书画斋'].includes(name)){sign(g,name,0,name==='裁缝店'?2.84:shopPlaques[name]?3.17:3,d/2+(name==='裁缝店'?1.3:shopPlaques[name]?1.02:.35),Math.min(shopPlaques[name]?3.8:5,w*.5));for(const s of [-1,1])lantern(g,s*w*.36,2.8,d/2+.8);}
 if(name==='茶楼'){box(g,0,.09,0,11.2,.16,7.5,'wood');for(const side of [-1,1]){table(g,side*3,0);lantern(g,side*2.25,2.65,4.1);}sign(g,'茶楼',0,3.55,4.4,3.4);}

 if(name==='铁匠铺'){box(g,-5,1.4,5.4,2,2.8,1.4,'brick');const flame=new T.MeshStandardMaterial({color:'#ffa42d',emissive:'#ff6611',emissiveIntensity:3});box(g,-5,1.2,6.13,1.3,.7,.08,flame);cyl(g,-2,.6,6,.35,1.2,'wood');box(g,-2,1.3,6,1.1,.25,.5,'roof');box(g,-5,3.75,5.3,.68,2,.68,'brick');for(let i=0;i<5;i++)box(g,1+i*.5,2.1,d/2+.2,.12,1.1,.1,'roof');}
 if(name==='染坊'){for(const a of [-4,0,4]){jar(g,a,3,'cloth',.5);box(g,a,1,5,1.4,1.8,.3,'wood');for(let k=0;k<6;k++)box(g,a-.55+k*.2,1.3,5.2,.04,1,.05,'cloth');} for(let i=0;i<3;i++){cyl(g,-4+i*4,.5,7,1.2,1,'wood');cyl(g,-4+i*4,1.03,7,1.05,.05,mat(['#344f76','#6b3651','#8e725c'][i]));const cloth=box(g,-4+i*4,2.8,10,2.6,3.1,.09,mat(['#4c7089','#874f5f','#c6af85'][i]));moving.push({mesh:cloth,base:cloth.rotation.z,cloth:true});}for(const s of [-1,1])cyl(g,s*6,2.6,10,.07,5.2,'wood');box(g,0,5.2,10,12,.08,.08,'wood');}
 if(name==='庙会'){g.rotation.y=Math.PI;for(const [sx,sz] of fairStalls)stall(sx/1.3,sz/1.3,Math.PI,3.25);}
 // The lantern-fair meshes are placed in final world space by placeLanternFair.
 if(g.userData.rigid)for(const c of collisions.slice(collisionStart))c.rigid=g.position;
 const entry=name==='宅院'?new T.Vector3(x-15/1.3,0,z):name==='酒楼'?new T.Vector3(x,0,z+9.34/1.3):name==='庙会'?new T.Vector3(x,0,z-d/2-2.8):name==='戏院'?new T.Vector3(x+7.6,0,80+5/1.3):new T.Vector3(x,0,z+d/2+4.2);venues.push({name,ref,x,z,w,d,entry,desc:({茶楼:'湖畔茶香，旧木回廊与石阶临街。',宅院:'南街的围合宅院，院门朝西。',戏院:'木构戏台，两侧踏步通往台口。',染坊:'染缸、晾布架和随风摇动的布匹。',铁匠铺:'炉火、铁砧与开敞工坊。',酒楼:'八角酒楼，层檐环绕，木柱与格扇围合成厅。',庙会:'小庙前的食摊与杂货市集。',灯会:'南城灯市，花灯串联起节庆街巷。'})[name]||'传统京城沿街商铺。'});
 }
 // Dense courtyard neighborhoods. Leave the palace, lake, landmarks and hutong lanes clear.
 const avoid=[{x:0,z:-35,w:96,d:78},{x:-69,z:-73,w:60,d:70},{x:0,z:-90,w:27,d:48},{x:84,z:69,w:63,d:63},{x:-90,z:83,w:21,d:22},...special];
 for(const z of [-108,-90,-72,-52,-10,12])for(const x of [-84,-65,65,84]){const w=10+rng()*2,d=10+rng()*2;if(!avoid.some(a=>Math.abs(x-a.x)<(a.w+w)/2&&Math.abs(z-a.z)<(a.d+d)/2))courtyard(x,z,w,d);}
 for(const z of [-49,-28,-10,13])for(const x of [-28,28]){if(z<0)continue;courtyard(x,z,11,11);}
 for(const z of [43,70,100])for(const x of [-108,-76,-54,-30,-14,15,43,62,105]){const w=9,d=9;if(!avoid.some(a=>Math.abs(x-a.x)<(a.w+w)/2+1&&Math.abs(z-a.z)<(a.d+d)/2+1)){courtyard(x,z,w,d);}}
 // Added neighborhood blocks flank the palace, with alleys between each row.
 for(const side of [-1,1])for(const z of [-57,-39,-20]){const x=side*65;if(side<0&&z< -37)continue;if(!avoid.slice(5).some(a=>Math.abs(x-a.x)<(a.w+10)/2&&Math.abs(z-a.z)<(a.d+10)/2))courtyard(x,z,11,11);}
 // Street life: awnings, carts, stacked goods, benches and potted plants.
 const fairShopPositions=new Map([[65.5,62],[76,71.4],[85,80.8]]);
 for(const z of [38.2,52.5,65.5,76,85,99])for(const side of [-1,1]){
  // Set back this row to face the street and leave the cross-street into the fair clear.
  const fairZ=side===1?fairShopPositions.get(z):undefined;
  stall(fairZ===undefined?side*8.9:12.25,fairZ??z,-side*Math.PI/2);
 }
 for(let i=0;i<32;i++){const x=(rng()>.5?1:-1)*(49+rng()*43),z=-108+rng()*132;if(!avoid.some(a=>Math.abs(x-a.x)<a.w/2+2&&Math.abs(z-a.z)<a.d/2+2))tree(x,z,.65+rng()*.65);}
 for(const [x,z]of [[-11,35],[11,36],[-11,91],[15,96],[-109,75],[-36,62],[40,30],[-87,-28],[88,-4]]){if(reservedPlot(x+1,z,4.4,3.2))continue;tree(x,z,.8);box(staticRoot,x+2,.6,z,2.3,.22,.6,'wood');for(const offset of [-.56,.56])seats.push({x:x+2+offset,z,y:.71,angle:0});for(const s of [-.8,.8])box(staticRoot,x+2+s,.25,z,.12,.6,.5,'wood');}
 for(const [x,z] of [[-107,39],[-86,39],[-73,39],[-58,39],[-32,39],[27,38],[40,38],[52,38],[-108,102]])stall(x,z);
 // Fill the street bands with additional residential compounds without closing lanes.
 const reserve=[{x:0,z:-35,w:94,d:78},{x:-69,z:-73,w:58,d:70},{x:0,z:-90,w:26,d:46},{x:84,z:69,w:63,d:63},{x:-91,z:83,w:20,d:20},...special];
 for(const z of [-111,-91,-77,-55,-42,-16,4,15,69,78,102])for(const x of [-108,-83,-75,-60,-43,-29,-16,16,30,44,60,76,86,106]){
  const w=7.5,d=8.5;if(z<31&&Math.abs(x)>92)continue;if(z>31&&Math.abs(x)>112)continue;
  if(reserve.some(a=>Math.abs(x-a.x)<(a.w+w)/2+1&&Math.abs(z-a.z)<(a.d+d)/2+1))continue;
  if(roads.some(a=>Math.abs(x-a.x)<(a.w+w)/2+.4&&Math.abs(z-a.z)<(a.d+d)/2+.4))continue;
  if(collisions.some(a=>Math.abs(x-a.x)<(a.w+w)/2+.7&&Math.abs(z-a.z)<(a.d+d)/2+.7))continue;
  courtyard(x,z,w,d);
 }
 for(const p of bedroomPlots)placeResidence(p.x/1.3,p.z/1.3,p);
 for(const [x,z] of housing){if(z===-91&&(x===-29||x===30))continue;placeResidence(x,z);}
 // Green banks and small bridges give the lake edge a walkable silhouette.
 for(const z of [-105,-86,-49,-13,8,49,73,103])for(const x of [-95,95])tree(x,z,.5+rng()*.25);
 
 for(const g of treeNodes){let k=0;while(insideLake(g.position.x,g.position.z)&&k++<30){const dx=g.position.x+69,dz=g.position.z+73,d=Math.hypot(dx,dz)||1;g.position.x+=dx/d*.4;g.position.z+=dz/d*.4;}const h=hillHeight(g.position.x,g.position.z);if(h>0)g.position.y=h-.1;}
 // The occupied plots leave a 13-metre carriageway and a pavement on each side.
 // Fit adjoining lots by the frontage of each actual new-district building.
 for(const side of [-1,1]){
  const order=side<0?[0,3,1,2,0,3,0,2]:[2,0,3,1,3,0,2,0];
  let edge=158.5;
  for(const [i,id] of order.entries()){
   if(i===3||i===6)edge+=2.4;
   const asset=marketModels[id],frontage=[10.8,8.6,9.8,10.2][id];
   const scale=frontage/(1.3*asset.size.x),depth=asset.size.z*scale*1.3;
   const x=side*(8.8+depth/2+(i%3)*.18)/1.3,z=(edge+frontage/2)/1.3;
   imported(asset,x,z,-side*Math.PI/2,scale);
   buildingCount++;edge+=frontage+.28;
  }
 }
 // A parallel residential lane gives each row of shops a back street.
 for(const side of [-1,1]){
  const laneX=side*29/1.3;
  box(staticRoot,laneX,.008,200/1.3,4.6/1.3,.10,78/1.3,'pave');
  let edge=161;
  for(let i=0;i<6;i++){
   const asset=marketModels[(i+(side>0?1:0))%3===0?2:3];
   const frontage=i%3===0?14:11.7,scale=frontage/(1.3*asset.size.x);
   const x=side*(32.4+asset.size.z*scale*.65)/1.3;
   imported(asset,x,(edge+frontage/2)/1.3,-side*Math.PI/2,scale);
   buildingCount++;edge+=frontage+(i===2?3.7:.65);
  }
 }
 // Small outer-lane houses face the existing service streets. Leave the stage square and camp approach open.
 for(const [wx,wz] of [[55,167],[-53,167],[54,185],[55,226],[-55,231],[-54,242]]){
  const asset=marketModels[buildingCount%2?2:3],scale=9.5/(1.3*asset.size.x),x=wx/1.3,z=wz/1.3;
  const w=asset.size.z*scale,d=asset.size.x*scale;if(!plotClear(x,z,w,d,1.2))continue;
  imported(asset,x,z,wx>0?-Math.PI/2:Math.PI/2,scale);collision(x,z,w,d,'plot');buildingCount++;
 }
 
 for(const s of [-1,1])box(staticRoot,s*6.0,.025,155.5,1.55,.12,66,'pave');
 box(staticRoot,1.6,.024,189.7,13.8,.12,5.4,'pave');for(const x of [-16,16])for(const z of [128,146,-133,-150])tree(z>0?x*3.12:x,z,1.1);
 
 layStreets();
 const bridgeTop=addLakeBridge(scene,M);
 function assembly(o){
  let g=o;while(g.parent&&g.parent!==staticRoot)g=g.parent;
  return g;
 }
 function rigidOffset(p){const q=expandPlan(p.x,p.z);return {x:q.x-p.x,z:q.z-p.z};}
 // Batch immobile geometry into a few material groups.
 staticRoot.updateMatrixWorld(true);staticRoot.traverse(o=>{if(o.isMesh&&!o.userData.imported&&!o.userData.gateFloorSampled&&!o.userData.roundFloor&&o.geometry.type==='BoxGeometry'&&([M.stone,M.pave,M.dirt,M.brick].includes(o.material)||(o.material===M.wood&&o.geometry.parameters.height<=.25&&o.geometry.parameters.width>=2&&o.geometry.parameters.depth>=1.8))){const b=new T.Box3().setFromObject(o);if(b.max.y>-.1&&b.max.y<1.8&&b.max.x-b.min.x>.25&&b.max.z-b.min.z>.25)surfaces.push({anchor:assembly(o).userData.rigid?assembly(o).position:null,x0:b.min.x,x1:b.max.x,z0:b.min.z,z1:b.max.z,y:b.max.y});}});const grouped=new Map(),objects=[];staticRoot.traverse(o=>{if(o.isMesh&&!o.userData.noBatch&&!moving.some(m=>m.mesh===o)){let geo;
 const base=assembly(o);
 if(o.userData.groundBlock){
  const block=groundBlock(...o.userData.groundBlock);geo=block.toNonIndexed();block.dispose();
 }else{
  geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();geo.applyMatrix4(o.matrixWorld);
  if(base.userData.rigid||treeNodes.includes(base)){
   const d=rigidOffset(base.position);geo.translate(d.x,0,d.z);
  }else if(!base.userData.fitted){fitCityGeometry(geo);if(base===o&&[M.stone,M.pave,M.dirt,M.brick].includes(o.material))uv(geo);}
 }
 if(!grouped.has(o.material))grouped.set(o.material,[]);grouped.get(o.material).push(geo);objects.push(o);}});for(const o of objects)o.removeFromParent();for(const m of moving){const p=m.mesh.getWorldPosition(new T.Vector3());moveAnchor(p);m.mesh.position.copy(m.mesh.parent.worldToLocal(p));}for(const [material,list]of grouped){const geo=mergeGeometries(list,false);if(geo){const o=new T.Mesh(geo,material);o.castShadow=material!==M.water;o.receiveShadow=true;scene.add(o);list.forEach(g=>g.dispose());}else{for(const geometry of list){const part=new T.Mesh(geometry,material);part.castShadow=material!==M.water;part.receiveShadow=true;scene.add(part);}}}
 for(const b of collisions)if(b.rigid)b.offset=rigidOffset(b.rigid);
 for(const s of surfaces)if(s.anchor)s.offset=rigidOffset(s.anchor);
 const smokeGeo=new T.BufferGeometry(),smokePos=new Float32Array(70*3);for(let i=0;i<70;i++){smokePos[i*3]=68+(rng()-.5)*1.5;smokePos[i*3+1]=7+rng()*5;smokePos[i*3+2]=8+(rng()-.5)*1.5;}smokeGeo.setAttribute('position',new T.BufferAttribute(smokePos,3));const smoke=new T.Points(smokeGeo,new T.PointsMaterial({color:'#bbb5a9',size:.24,transparent:true,opacity:.22,depthWrite:false}));scene.add(smoke);const smokeOrigin=new T.Vector3(68,0,8);moveAnchor(smokeOrigin);smoke.position.set(smokeOrigin.x-68,0,smokeOrigin.z-8);
 const steamPositions=new Float32Array(60*3);for(let i=0;i<60;i++){steamPositions[i*3]=(i<30?-8.6:8.6)+(rng()-.5)*.5;steamPositions[i*3+1]=1.85+rng()*1.6;steamPositions[i*3+2]=(i<30?65:74)+(rng()-.5)*.5;}const steamGeo=new T.BufferGeometry();steamGeo.setAttribute('position',new T.BufferAttribute(steamPositions,3));const steam=new T.Points(steamGeo,new T.PointsMaterial({color:'#eee9d7',size:.11,opacity:.28,transparent:true,depthWrite:false}));scene.add(steam);
 function update(time,dt){for(let i=0;i<60;i++){steamPositions[i*3+1]+=dt*.32;steamPositions[i*3]+=dt*.02*Math.sin(time+i);if(steamPositions[i*3+1]>3.6)steamPositions[i*3+1]=1.85;}steamGeo.attributes.position.needsUpdate=true;wind.value=time;waterTex.offset.set(time*.003,time*.0018);for(const m of moving)m.mesh.rotation.z=Math.sin(time*1.4)*.04;for(let i=0;i<70;i++){smokePos[i*3+1]+=dt*.6;smokePos[i*3]+=dt*.12;if(smokePos[i*3+1]>13)smokePos[i*3+1]=7;}smokeGeo.attributes.position.needsUpdate=true;}
 // Local candidates for the exact wall-distance and tread-height tests.
 const emptyCell=[];
 function indexGateGeometry(shapes,padding){
  const cells=new Map();
  function key(x,z){return x+','+z;}
  for(const shape of shapes){
   const xs=shape.map(v=>v.x),zs=shape.map(v=>v.z);
   const x0=Math.floor((Math.min(...xs)-padding)/4),x1=Math.floor((Math.max(...xs)+padding)/4);
   const z0=Math.floor((Math.min(...zs)-padding)/4),z1=Math.floor((Math.max(...zs)+padding)/4);
   for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
    const k=key(x,z);let bucket=cells.get(k);
    if(!bucket){bucket=[];cells.set(k,bucket);}
    bucket.push(shape);
   }
  }
  return (x,z)=>cells.get(key(Math.floor(x/4),Math.floor(z/4)))??emptyCell;
 }
 const wallsAt=indexGateGeometry(gateSegments,.300001);
 const treadsAt=indexGateGeometry(gateFloors,.000001);
 function blocked(x,z,feet=0){const inCity=Math.abs(x)<170&&z> -180&&z<160;const q=expandPlan(x,z);if(Math.hypot(q.x-dialCenter.x,q.z-dialCenter.z)<(5.4+.18)/1.3)return true;const deck=bridgeTop(q.x,q.z);if(deck===-1)return true;const onBridge=deck!==null;if(estateLevel(q)<0||!inCity||facadeBlocked(x,z,feet)||stageLevel(x,z)<0||(inMoat(x,z)&&!onBridge))return true;if(insideLake(x,z)&&!onBridge)return true;if(wallsAt(x,z).some(([a,b])=>{const dx=b.x-a.x,dz=b.z-a.z,t=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<.3;}))return true;
 return collisions.some(b=>{
  if(b.type==='water'||b.type==='plot')return false;
  const d=b.offset;
  const dx=(d?q.x-d.x:x)-b.x,dz=(d?q.z-d.z:z)-b.z;
  if(b.type==='table')return feet<.99&&Math.hypot(dx,dz)<.7+.14;
  return Math.abs(dx)<b.w/2+.18&&Math.abs(dz)<b.d/2+.18;
 });}
 function hillHeight(x,z){return -.04;}function groundAt(x,z,from){const q=expandPlan(x,z);let y=Math.max(-.04,pavingHeight(q.x,q.z),estateLevel(q)||-.04,hillHeight(x,z),onLakeIsland(q.x,q.z)?.43:-.04);const stageY=stageLevel(x,z,from);if(stageY>0)y=Math.max(y,.12+stageY);y=Math.max(y,bridgeTop(q.x,q.z)??-Infinity);for(const s of surfaces){
 const d=s.offset,px=d?q.x-d.x:x,pz=d?q.z-d.z:z;
 if(px>=s.x0&&px<=s.x1&&pz>=s.z0&&pz<=s.z1)y=Math.max(y,s.y);}for(const [a,b,c]of treadsAt(x,z)){const den=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);if(Math.abs(den)<1e-8)continue;const u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/den,v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/den;if(u>=0&&v>=0&&u+v<=1)y=Math.max(y,u*a.y+v*b.y+(1-u-v)*c.y);}return y;}return {streetSegments,streetOverlaps,bedroomFacades,stagePerformer:perform.position,stageResident:perform.resident,marketSpots,venues,collisions,blocked,linkFacadeBlocked:(x,z,feet)=>Boolean(facadeBlocked(x/1.3,z/1.3,feet)),update,buildingCount,redLantern,M,groundAt,insideLake,seats,gateSizes,gateSegments};
}


