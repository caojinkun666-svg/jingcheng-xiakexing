import * as T from 'three';

// Brief paired dust puffs at the two contact points. One shared draw call, no combat damage.
export function streetImpacts(){
 const count=32,positions=new Float32Array(count*3),velocity=new Float32Array(count*3),geo=new T.BufferGeometry();
 const pos=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);geo.setAttribute('position',pos);
 const mat=new T.ShaderMaterial({uniforms:{fade:{value:0}},transparent:true,depthWrite:false,
  vertexShader:'void main(){vec4 eye=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*eye;gl_PointSize=clamp(22./max(.5,-eye.z),2.,8.);}',
  fragmentShader:'uniform float fade;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>=1.)discard;gl_FragColor=vec4(.92,.79,.56,(1.-d)*fade);}'});
 const cloud=new T.Points(geo,mat);cloud.name='相碰扬尘';cloud.frustumCulled=false;cloud.visible=false;
 let remaining=0;
 return {burst(world,a,b,riding){
  if(cloud.parent!==world)world.add(cloud);let dx=b.x-a.x,dz=b.z-a.z;const len=Math.hypot(dx,dz)||1;dx/=len;dz/=len;
  for(let i=0;i<count;i++){const s=i%2?1:-1,p=s===1?b:a,j=i*3,t=(i*2.39996),v=.3+(i%7)*.09;
   positions[j]=p.x+Math.cos(t)*.11;positions[j+1]=p.y+.12+(i%5)*.08;positions[j+2]=p.z+Math.sin(t)*.11;
   velocity[j]=s*dx*(riding?1.5:.8)+Math.cos(t)*v;velocity[j+1]=.45+(i%7)*.13;velocity[j+2]=s*dz*(riding?1.5:.8)+Math.sin(t)*v;}
  pos.needsUpdate=true;remaining=.46;cloud.visible=true;
 },update(dt){if(!cloud.visible)return;remaining-=dt;if(remaining<=0){cloud.visible=false;return;}
  for(let i=0;i<count;i++){const j=i*3;velocity[j+1]-=2.8*dt;for(let k=0;k<3;k++)positions[j+k]+=velocity[j+k]*dt;}
  mat.uniforms.fade.value=remaining/.46;pos.needsUpdate=true;}};
}
