import * as T from 'three';
import {qingyangPlot} from './landmark-layout.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';

export async function placeQingyang(scene,city){
 const {x,z}=qingyangPlot,cols=329,rows=228;
 const [model,response,shellResponse]=await Promise.all([new GLTFLoader().loadAsync('assets/qingyang161.glb'),fetch('assets/qingyang57.bin'),fetch('assets/qingyang-shell57.bin')]);
 if(!response.ok||!shellResponse.ok)throw Error('青羊宫通行图载入失败');
 const floor=new Int16Array(await response.arrayBuffer());
 if(floor.length!==cols*rows)throw Error('青羊宫通行图尺寸不符');
 const ground=city.groundAt,blocked=city.blocked,step=city.canStep,base=ground(x,z);
 const shell=new Uint8Array(await shellResponse.arrayBuffer());
 if(shell.length!==534336)throw Error('青羊宫外壳数据尺寸不符');
 function solid(px,py,pz){
  const c=Math.floor((px-x+33)*4),r=Math.floor((pz-z+23)*4),h=Math.floor((py-base+1)*4);
  if(c<0||r<0||h<0||c>=264||r>=184||h>=88)return false;
  const i=(h*184+r)*264+c;return Boolean(shell[i>>3]&(1<<(i&7)));
 }
 city.qingyangCamera=(from,to)=>{
  if(Math.abs(from.x-x)>50||Math.abs(from.z-z)>40)return to;
  const count=Math.ceil(from.distanceTo(to)/.11),v=from.clone();
  for(let i=1;i<=count;i++){
   v.lerpVectors(from,to,i/count);
   if(solid(v.x,v.y,v.z))return v.lerpVectors(from,to,Math.max(0,i-2)/count);
  }
  return to;
 };
 const root=model.scene;root.rotation.y=0;root.name='青羊宫';root.position.set(x,base,z);
 root.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;if(o.material.map)o.material.map.anisotropy=4;}});
 scene.add(root);
 function sample(px,pz){
  const c=Math.round((px-x)*5+(cols-1)/2),r=Math.round((pz-z)*5+(rows-1)/2);
  if(c>=0&&c<cols&&r>=0&&r<rows)return floor[r*cols+c];
 }
 city.groundAt=(a,b,h)=>{const f=sample(a,b);return f>0?base+f/100:ground(a,b,h);};
 city.blocked=(a,b,j)=>sample(a,b)<0||blocked(a,b,j);
 city.canStep=(a,b,c,d,h)=>step?.(a,b,c,d,h)!==false&&(sample(c,d)===undefined||Math.abs(city.groundAt(c,d,h)-h)<.45);
 city.venues.push({name:'青羊宫',x,z,entry:new T.Vector3(x+33,base,z),yaw:Math.PI/2,desc:'由东侧院口入院，循石阶可至正殿。'});city.buildingCount++;
}
