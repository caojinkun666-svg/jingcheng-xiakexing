import * as T from 'three';
const profiles=await new T.FileLoader().setResponseType('json').loadAsync('assets/umbrella-arms63.json');
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.92});
const pivot=new T.Vector3();

// The posed segment directions are fixed in character space. Build the closed sections
// once using the actor's bone lengths, then follow the animated shoulder under the sleeve.
export function supportArm(n){
 const s=n.umbrellaGrip,root=n.actor.root;
 root.worldToLocal(s.upper.getWorldPosition(pivot));
 if(!s.volume){
  const profile=profiles[n.model??n.url??'doll']??profiles.farmer;
  const elbow=root.worldToLocal(s.fore.getWorldPosition(new T.Vector3())).sub(pivot);
  const wrist=root.worldToLocal(s.hand.getWorldPosition(new T.Vector3())).sub(pivot);
  const upper=elbow.clone().normalize(),lower=wrist.clone().sub(elbow).normalize();
  const across=upper.clone().cross(lower).normalize();
  const positions=[],colors=[],triangles=[],sides=16;
  for(const [t,radius,rgb] of profile){
   const c=t<1?elbow.clone().multiplyScalar(t):elbow.clone().lerp(wrist,t-1);
   const tangent=upper.clone().lerp(lower,T.MathUtils.smoothstep(t,.78,1.22)).normalize();
   const depth=tangent.clone().cross(across).normalize(),color=new T.Color(rgb);
   const r=radius*(n.height??1.65);
   for(let k=0;k<sides;k++){
    const a=k*2*Math.PI/sides,point=c.clone().addScaledVector(across,r*Math.cos(a)).addScaledVector(depth,r*.94*Math.sin(a));
    positions.push(...point.toArray());colors.push(...color.toArray());
   }
  }
  const end=(profile.length-1)*sides;
  for(let i=0;i<end;i+=sides)for(let k=0;k<sides;k++){
   const a=i+k,b=i+(k+1)%sides;triangles.push(a,b,a+sides,b,b+sides,a+sides);
  }
  for(let k=1;k<sides-1;k++)triangles.push(0,k+1,k,end,end+k,end+k+1);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(triangles);geo.computeVertexNormals();
  s.volume=new T.Mesh(geo,material);s.volume.name='撑伞手臂';s.volume.castShadow=s.volume.receiveShadow=true;root.add(s.volume);
 }
 s.volume.position.copy(pivot);s.volume.visible=true;
}
