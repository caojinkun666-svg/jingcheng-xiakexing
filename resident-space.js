// The city collision field already includes clearance at many façades. Also sample
// either shoulder where the field comes directly from a stall or a narrow pillar.
export function clearBody(city,x,z){
 const shoulder=.24;
 return !city.blocked(x,z)&&!city.blocked(x+shoulder,z)&&!city.blocked(x-shoulder,z)&&
  !city.blocked(x,z+shoulder)&&!city.blocked(x,z-shoulder);
}

export function settleResidents(city,npcs,parkedHorse){
 for(const n of npcs){
  const p=n.actor.root.position;
  if(clearBody(city,p.x,p.z))continue;
  const y=city.groundAt(p.x,p.z,p.y);
  let found=false;
  for(let ring=1;ring<=40&&!found;ring++){
   const samples=Math.max(12,ring*5);
   for(let i=0;i<samples;i++){
    const angle=2*Math.PI*i/samples,x=p.x+.4*ring*Math.cos(angle),z=p.z+.4*ring*Math.sin(angle);
    if(!clearBody(city,x,z))continue;
    const floor=city.groundAt(x,z,y);
    if(Math.abs(floor-y)>.45||parkedHorse?.(x,z,floor))continue;
    if(npcs.some(other=>other!==n&&Math.abs(other.actor.root.position.y-floor)<1.7&&
     Math.hypot(other.actor.root.position.x-x,other.actor.root.position.z-z)<.85))continue;
    if(n.path)n.path[0]=[x,z];
    p.set(x,floor,z);n.x=x;n.z=z;found=true;break;
   }
  }
 }
}

