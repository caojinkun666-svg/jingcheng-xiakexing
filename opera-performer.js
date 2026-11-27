import * as T from 'three';

// The source has a skin and a headpiece, but no authored animation clips.
export function placeOperaPerformer(parent,asset){
 const root=new T.Group(),body=asset.scene;
 root.add(body);body.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(body,true),center=bounds.getCenter(new T.Vector3());
 const scale=1.95/(bounds.max.y-bounds.min.y);
 body.scale.multiplyScalar(scale);
 body.position.sub(new T.Vector3(center.x,bounds.min.y,center.z).multiplyScalar(scale));
 body.updateMatrixWorld(true);
 const toe=body.getObjectByName('L_ToeBase'),foot=body.getObjectByName('L_Foot');
 const forward=toe.getWorldPosition(new T.Vector3()).sub(foot.getWorldPosition(new T.Vector3()));
 root.rotation.y=-Math.atan2(forward.x,forward.z);
 root.position.set(-43,2.122,80+6.9/1.3);
 const mount=new T.Group();mount.position.copy(root.position);root.position.set(0,0,0);
 mount.scale.set(1/1.3,1,1/1.3);mount.add(root);parent.add(mount);
 body.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;}});
 const gestures=[['Head','y',.09,.8,0],['Spine02','z',.018,.6,1],['R_Forearm','x',.14,.85,0],['L_Forearm','x',.09,.85,2],['R_WaterSleeve','z',.06,.85,.3]];
 const joints=gestures.map(([name,axis,amp,hz,phase])=>{const b=body.getObjectByName(name);return {b,rest:b.quaternion.clone(),axis:new T.Vector3(...({x:[1,0,0],y:[0,1,0],z:[0,0,1]}[axis])),amp,hz,phase};});
 const rotation=new T.Quaternion();
 const update=time=>{for(const {b,rest,axis,amp,hz,phase} of joints)b.quaternion.copy(rest).multiply(rotation.setFromAxisAngle(axis,amp*Math.sin(time*hz+phase)));};
 const bones={};body.traverse(b=>{if(b.isBone)bones[b.name]={bone:b,rest:b.quaternion.clone()};});
 const resident={id:'stage-performer',name:'台上伶人',role:'戏班演员',height:1.95,extra:true,fairFixed:true,
  actor:{root:mount,visual:root,model:body,bones,rigged:true},perform:update};
 return {resident,position:()=>mount.getWorldPosition(new T.Vector3())};
}

