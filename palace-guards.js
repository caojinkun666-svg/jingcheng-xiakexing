import * as T from 'three';

export async function palaceUniform(){
 const armor=await new T.TextureLoader().loadAsync('assets/palace-lamellar.webp');
 armor.colorSpace=T.SRGBColorSpace;armor.wrapS=armor.wrapT=T.RepeatWrapping;
 const uniforms=new Map();
 return actor=>{
  actor.model.traverse(mesh=>{
   if(!mesh.isSkinnedMesh)return;
   const source=mesh.geometry;
   if(!uniforms.has(source)){
    const geometry=source.clone(),material=mesh.material.clone();
    const count=geometry.attributes.position.count,layer=new Float32Array(count*3),p=new T.Vector3();
    for(let i=0;i<count;i++){
     actor.root.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(i,p)));
     const side=Math.abs(p.x);
     layer[i*3]=3*(Math.atan2(p.x,p.z)/(2*Math.PI)+.5);
     layer[i*3+1]=p.y*2.2;
     layer[i*3+2]=T.MathUtils.smoothstep(p.y,.86,.94)*(1-T.MathUtils.smoothstep(p.y,1.35,1.45))*(1-T.MathUtils.smoothstep(side,.22,.29));
    }
    geometry.setAttribute('armorUV',new T.BufferAttribute(layer,3));
    material.onBeforeCompile=shader=>{
     shader.uniforms.armor={value:armor};
     shader.vertexShader='attribute vec3 armorUV; varying vec3 armorCoord;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\narmorCoord=armorUV;');
     shader.fragmentShader='uniform sampler2D armor; varying vec3 armorCoord;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,texture2D(armor,armorCoord.xy).rgb,0.75*armorCoord.z);');
    };
    uniforms.set(source,{geometry,material});
   }
   Object.assign(mesh,uniforms.get(source));
  });
 };
}

export function watch(actor,time){
 const head=actor.bones.Head,spine=actor.bones.Spine02;
 if(head){head.bone.quaternion.copy(head.rest);head.bone.rotateY(.14*Math.sin(time*.53));}
 if(spine){spine.bone.quaternion.copy(spine.rest);spine.bone.rotateX(.012*Math.sin(time*2));}
}

