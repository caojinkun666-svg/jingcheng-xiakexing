import * as T from 'three';

export function markDoors(scene,city,portals){
 const canvas=document.createElement('canvas');canvas.width=160;canvas.height=64;
 const c=canvas.getContext('2d');c.fillStyle='#183b34';c.fillRect(3,4,154,54);
 c.strokeStyle='#edcf87';c.lineWidth=3;c.strokeRect(4,5,152,52);
 c.fillStyle='#fff2ce';c.font='bold 32px "Microsoft YaHei",sans-serif';c.textAlign='center';c.fillText('F 入内',80,43);
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const sign=new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false});
 const beam=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{pulse:{value:.7}},vertexShader:'varying float h; void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float pulse;varying float h;void main(){gl_FragColor=vec4(.44,.90,.75,(1.-h)*(1.-h)*pulse*.37);}'});
 const circle=new T.MeshBasicMaterial({color:0xffdc92,side:T.DoubleSide,transparent:true,opacity:.9,depthWrite:false});
 const ring=new T.RingGeometry(.64,.72,48),column=new T.CylinderGeometry(.46,.7,2.65,32,1,true);
 const markers=portals.map(portal=>{
  const [x,z]=portal.back,y=portal.name==='天机阁'?22.1:city.groundAt(x,z);
  const root=new T.Group();root.position.set(x,y+.04,z);root.visible=false;scene.add(root);
  const foot=new T.Mesh(ring,circle);foot.rotation.x=-Math.PI/2;root.add(foot);
  const glow=new T.Mesh(column,beam);glow.position.y=1.325;root.add(glow);
  const label=new T.Sprite(sign);label.position.y=2.5;label.scale.set(1.45,.58,1);root.add(label);
  return {root,portal};
 });
 return function update(player,time){
  beam.uniforms.pulse.value=.8+.16*Math.sin(time*2);
  let near=null,closest=Infinity,warm=null,warmDistance=Infinity;
  for(const {root,portal} of markers){
   const d=Math.hypot(player.x-root.position.x,player.z-root.position.z),level=Math.abs(player.y-root.position.y);
   root.visible=d<44&&level<8;
   if(level<1.3&&(d<1.65||portal.near(player))&&d<closest){near=portal;closest=d;}
   if(level<3&&d<8&&d<warmDistance){warm=portal;warmDistance=d;}
  }
  return {near,warm};
 };
}
