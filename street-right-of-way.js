import {contractPlan} from './imperial-layout.js';

// These are the level streets between the imported southern blocks, in world metres.
// The gate centres and the 17.5 cm courtyard clearance field locate the avenues.
export const southStreets = [
 {name:'新城南北大街',x:4.1,z:396,w:13.4,d:240},
 {name:'新城东西大街',x:-105,z:397.5,w:20,d:2.8},
 {name:'新城东西大街',x:-36,z:396.1,w:118,d:12.2},
 {name:'新城东西大街',x:73,z:394.2,w:100,d:9.0},
 {name:'新城北横街',x:4,z:283,w:224,d:7.4},
 {name:'新城西街',x:-110,z:390,w:6.6,d:209},
 {name:'新城东街',x:121.7,z:390,w:3.2,d:209},
 {name:'新城门道',x:4.1,z:260,w:6.5,d:36}
];

function overlaps(a,x,z,w,d){
 return Math.abs(a.x-x)<a.w*.5+w && Math.abs(a.z-z)<a.d*.5+d;
}

// Old-city paving is drawn before the imperial axis is enlarged. Transform the
// proposed world footprint back to the same drawing that produced the kerbs.
export function cityStreets(roads){
 return function streetOverlaps(x,z,w=0,d=w){
  if(southStreets.some(r=>overlaps(r,x,z,w,d)))return true;
  if(z-d>252)return false;
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
  for(const px of [x-w,x,x+w])for(const pz of [z-d,z,z+d]){
   const p=contractPlan(px/1.3,pz/1.3);
   x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z);
  }
  return roads.some(r=>overlaps(r,(x0+x1)/2,(z0+z1)/2,(x1-x0)/2,(z1-z0)/2));
 };
}
