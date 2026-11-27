// City drawing coordinates (one drawing unit is 1.3 world metres).
// Insert room around the existing imperial axis without translating the south gate.
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
function widthFactors(z){
 const street = clamp((30-z)/11,0,1);
 const axis = Math.min(clamp((z+88)/14,0,1),clamp((14-z)/10,0,1));
 return [street,axis];
}
function sideOffset(a,axis){
 return axis*Math.min(a,50)+(1-axis)*50*clamp((a-42)/8,0,1);
}
function northFactor(x){return clamp((114-Math.abs(x))/14,0,1);}
export function expandPlan(x,z){
 const [street,axis]=widthFactors(z);
 const xx=x+Math.sign(x)*street*sideOffset(Math.abs(x),axis);
 return {x:xx,z:z+northFactor(xx)*(z>2?8*clamp((20-z)/18,0,1):clamp(z+6,-68,8))};
}
export function contractPlan(x,z){
 const gain=northFactor(x);
 const zz=z>=20?z:z>=2+8*gain?(z-80*gain/9)/(1-4*gain/9):z< -74-68*gain?z+68*gain:(z-6*gain)/(1+gain);
 const [street,axis]=widthFactors(zz);
 const a=Math.abs(x),edge=42*(1+street*axis);
 const old=a>50+50*street?a-50*street:a<=edge?a/(1+street*axis):42+(a-edge)/(1+street*(axis+(1-axis)*50/8));
 return {x:Math.sign(x)*old,z:zz};
}
// The Wumen and Shenwumen gates bound the palace, in final world metres.
export function inPalacePrecinct(x,z,halfWidth=0,halfDepth=0){
 return Math.abs(x)<=130+halfWidth && z+halfDepth>=-159 && z-halfDepth<=-7.8;
}
export function expandWorld(x,z){
 const p=expandPlan(x/1.3,z/1.3);return {x:p.x*1.3,z:p.z*1.3};
}
export function moveAnchor(position){
 const p=expandPlan(position.x,position.z);position.x=p.x;position.z=p.z;
}
