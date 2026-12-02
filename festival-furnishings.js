import * as T from 'three';

// Anchors follow the five dining pavilions in the donor drawing. Use the inset row, leaving the street-side gallery open.
const diningBays=[
 {xs:[252.5,361.5],rows:[[189.5,190.75],[163.75,165]],count:2},
 {xs:[604.5,713.5],rows:[[173.75,172.5],[148.25,147]],count:2},
 {xs:[747,855.5],rows:[[187.75,189],[162.25,163.5]],count:2},
 {xs:[407,652],rows:[[371.75,370.5],[346.25,345]],count:4},
 {xs:[747,855.5],rows:[[356.25,357.5],[330.75,332]],count:2}
];

export function furnishFestival({city,origin,hardware,box,wood,blocks}){
 const ground=city.groundAt;
 function chair(x,floor,z,side){
  const beam=(a,y,b,w,h,d)=>hardware(box,wood,x+a,floor+y,z+b,w,h,d);
  beam(0,.435,0,.48,.07,.48);
  for(const sx of [-1,1])for(const sz of [-1,1]){
   const back=sx===side, height=back ? .90 : .40;
   beam(sx*.196,height/2,sz*.193,.05,height,.05);
  }
  for(const sz of [-1,1])beam(0,.21,sz*.193,.40,.035,.035);
  beam(side*.196,.83,0,.052,.115,.445);
  beam(side*.196,.65,0,.046,.19,.16);
  blocks.push([x,z,.24,.24]);
  city.seats.push({x:origin.x+x,y:floor+.47,z:origin.z+z,angle:-side*Math.PI/2});
 }
 for(const {xs,rows,count} of diningBays){
  const left=(xs[0]-720)*.063,right=(xs[1]-720)*.063;
  for(const [first,last] of rows.slice(1))for(let i=0;i<count;i++){
   const t=(i+.5)/count,x=T.MathUtils.lerp(left-.44,right+.44,t);
   const z=(257-T.MathUtils.lerp(first,last,t))*.063;
   const floor=ground(x+origin.x,z+origin.z);
   const part=(a,y,b,w,h,d)=>hardware(box,wood,x+a,floor+y,z+b,w,h,d);
   part(0,.758,0,1.06,.074,.90);
   for(const sx of [-1,1])for(const sz of [-1,1])part(sx*.438,.362,sz*.356,.075,.724,.075);
   for(const side of [-1,1]){
    part(0,.666,side*.357,.90,.10,.044);
    part(side*.439,.666,0,.044,.10,.73);
    const chairX=x+side*.86;
    chair(chairX,ground(origin.x+chairX,origin.z+z),z,side);
   }
   blocks.push([x,z,.53,.45]);
  }
 }

}

// A closed silk shade with solid brass end caps. Subtle fluting is in the surface
// itself, avoiding the intersecting decorative skins on the original six lanterns.
export function hangFestivalLights({xs,zs,roof,fair,silk,bronze,cord,hardware,cylinder,lit}){
 const palette=[0xc4583e,0xffe6ad,0x9ad3cc,0xd48839,0xc4674d,0xf6d992];
 const profiles=[
  [[.02,-.39],[.15,-.33],[.28,-.16],[.31,.04],[.23,.25],[.13,.32],[.02,.36]],
  [[.02,-.42],[.15,-.35],[.23,-.22],[.28,.11],[.21,.25],[.12,.36],[.02,.40]],
  [[.02,-.38],[.16,-.33],[.24,-.25],[.26,.23],[.17,.32],[.02,.38]]
 ];
 for(let k=0;k<zs.length;k++){
  const profile=profiles[k%profiles.length],points=[new T.Vector2(0,profile[0][1]),...profile.map(([r,h])=>new T.Vector2(r,h)),new T.Vector2(0,profile.at(-1)[1])];
  const geom=new T.LatheGeometry(points,64),pos=geom.attributes.position;
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getZ(i);
   const flute=1-.025*Math.pow(Math.cos(8*Math.atan2(z,x)),8);
   pos.setXYZ(i,x*flute,pos.getY(i),z*flute);
  }
  geom.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({map:silk,color:palette[k],roughness:.83,emissiveMap:silk,emissive:0xffb46b,emissiveIntensity:.06});
  mat.emissive.copy(mat.color).lerp(new T.Color(0xffcf91),.38);
  lit.push(mat);
  const lamps=new T.InstancedMesh(geom,mat,xs.length),z=zs[k],mid=roof-.86-.07*(k%2);
  xs.forEach((x,i)=>{
   lamps.setMatrixAt(i,new T.Matrix4().makeTranslation(x,mid,z));
   const high=mid+profile.at(-1)[1],low=mid+profile[0][1];
   hardware(cylinder,bronze,x,high-.04,z,.115,.08,.115);
   hardware(cylinder,bronze,x,low+.035,z,.109,.075,.109);
   hardware(cylinder,cord,x,(high+roof)/2,z,.009,roof-high,.009);
   hardware(cylinder,bronze,x,low-.105,z,.019,.19,.019);
  });
  lamps.castShadow=true;fair.add(lamps);
 }
}



// Enclose the hollow timber joints behind the tower's original sloping stone panels.
export function addTowerBacking(fair,wood){
 const sections=[
  [840,937,598,703,21.9],
  [852.3,924.5,607.3,689.3,217.4]
 ];
 const corners=sections.flatMap(([l,r,b,t,h])=>[[l,b],[r,b],[r,t],[l,t]].map(([x,y])=>
  [(x-720)*.063,(h-22.5)*.063,(257-y)*.063]));
 const faces=[[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7],[3,2,1,0]];
 const xyz=[],uv=[],index=[];
 for(const face of faces){
  const start=xyz.length/3;
  for(const k of face)xyz.push(...corners[k]);
  uv.push(0,0,1,0,1,2,0,2);index.push(start,start+1,start+2,start,start+2,start+3);
 }
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(index);geometry.computeVertexNormals();
 const material=wood.clone();material.color.setHex(0x9d4840);material.side=T.DoubleSide;
 const core=new T.Mesh(geometry,material);core.name='灯会高塔 · 木骨塔身';core.castShadow=core.receiveShadow=true;fair.add(core);
 return {x:(888.5-720)*.063,z:(257-650.5)*.063,halfX:3.04,halfZ:3.30};
}
