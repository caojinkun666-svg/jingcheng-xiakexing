import * as T from 'three';
import {bareGuardArms,closePunchHands} from './punch-hand.js?v=126';

const armMeshes = new WeakMap();
const turnForward = new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0), Math.PI);
const position = new T.Vector3(), rotation = new T.Euler();

// Keep the original skin weights, morph targets and materials. Only the draw
// indices differ, so loose sleeves follow exactly the same joints as the fist.
function armGeometry(mesh) {
  const source = mesh.geometry;
  if (!mesh.isSkinnedMesh) return null;
  const guard = !!mesh.skeleton.getBoneByName('L_ForearmTwist01');
  const articulated=!!mesh.skeleton.getBoneByName('L_Finger2_0');
  const armJoint = articulated ? /^(?:[LR]_(?:Forearm|Hand|Finger)|gMan[ _][LR][ _]Forearm)/ : guard ? /^L_(Forearm|Hand)/ : /^[LR]_(Forearm|Hand|Cuff)/;
  const joints = mesh.skeleton.bones.map(b => armJoint.test(b.name));
  const {skinIndex, skinWeight} = source.attributes;
  const arm = new Uint8Array(skinIndex.count);
  for (let i = 0; i < arm.length; i++) {
    let total = 0;
    for (let j = 0; j < 4; j++)
      if (joints[skinIndex.getComponent(i,j)]) total += skinWeight.getComponent(i,j);
    arm[i] = total >= .30;
  }
  const index = source.index, count = index?.count ?? arm.length;
  const geometry = new T.BufferGeometry(), triangles = [];
  const groups = source.groups.length ? source.groups : [{start:0,count,materialIndex:0}];
  for (const group of groups) {
    const start = triangles.length;
    for (let i = group.start; i < group.start + group.count; i += 3) {
      const a = index ? index.getX(i) : i, b = index ? index.getX(i+1) : i+1, c = index ? index.getX(i+2) : i+2;
      if (arm[a] && arm[b] && arm[c]) triangles.push(a,b,c);
    }
    geometry.addGroup(start, triangles.length-start, group.materialIndex);
  }
  if (!triangles.length) return null;
  geometry.attributes = {...source.attributes};
  if(!articulated)closePunchHands(mesh, geometry);
  geometry.morphAttributes = source.morphAttributes;
  geometry.morphTargetsRelative = source.morphTargetsRelative;
  if (mesh.skeleton.getBoneByName('L_CuffFall') && !source.groups.length) {
    // A gathered wide sleeve can pass directly through the near plane on
    // the resting side. Draw just the striking sleeve for this costume.
    const sides = [[],[]], left = mesh.skeleton.bones.map(b => b.name.startsWith('L_'));
    for (let i=0; i<triangles.length; i+=3) {
      const v=triangles[i];
      let leftWeight=0;
      for (let j=0; j<4; j++) if(left[skinIndex.getComponent(v,j)]) leftWeight+=skinWeight.getComponent(v,j);
      sides[leftWeight>.5?0:1].push(v,triangles[i+1],triangles[i+2]);
    }
    geometry.setIndex(sides[0].concat(sides[1]));
    geometry.userData.leftCount=sides[0].length;
  } else geometry.setIndex(triangles);
  return guard ? bareGuardArms(mesh,geometry) : geometry;
}

export function renderPunch(actor, weight, scene, camera, renderer, holdingWeapon=false) {
  let parts = armMeshes.get(actor.model);
  if (!parts) {
    parts = [];
    actor.model.traverse(mesh => {
      if (mesh.isMesh) parts.push({mesh, arms:armGeometry(mesh)});
    });
    armMeshes.set(actor.model, parts);
  }
  const root = actor.root;
  position.copy(root.position);
  rotation.copy(root.rotation);
  const forearms = [actor.bones.L_Forearm.bone, actor.bones.R_Forearm.bone];
  const savedArms = holdingWeapon ? null : forearms.map(b => b.quaternion.clone());
  try {
    for (const part of parts) {
      part.visible = part.mesh.visible;
      part.previousGeometry = part.mesh.geometry;
      part.mesh.visible = part.visible && !!part.arms;
      if (part.arms) {
        part.mesh.geometry = part.arms;
        const leftCount=part.arms.userData.leftCount;
        if (leftCount !== undefined) {
          const left=actor.punchSide()==='L';
          part.arms.setDrawRange(left?0:leftCount,left?leftCount:part.arms.index.count-leftCount);
        }
        const index = part.mesh.morphTargetDictionary?.Fist;
        if (index !== undefined) {
          part.previousGrip = part.mesh.morphTargetInfluences[index];
          part.mesh.morphTargetInfluences[index] = 0;
        }
      }
    }
    if(holdingWeapon){
      // The weapon and the armored hands already share world-space grip points.
      renderer.render(scene,camera);
      return;
    }
    // Frame the live pose relative to the stable eye, including mouse pitch.
    // As the punch blends out, the sleeves lower below the bottom of the view.
    root.position.set(0, -actor.eyeHeight + .15 - .55*(1-weight), .07)
      .applyQuaternion(camera.quaternion).add(camera.position);
    root.quaternion.copy(camera.quaternion).multiply(turnForward);
    // Raise the forearms into the eye camera while keeping the elbows below it.
    const right = new T.Vector3(1,0,0).applyQuaternion(camera.quaternion);
    const lift = new T.Quaternion().setFromAxisAngle(right, (actor.bones.L_CuffFall ? .62 : .38)*weight);
    for (const forearm of forearms) {
      const parent = forearm.parent.getWorldQuaternion(new T.Quaternion());
      forearm.quaternion.premultiply(parent.clone().invert().multiply(lift).multiply(parent));
    }
    renderer.render(scene,camera);
  } finally {
    if (!holdingWeapon) {
      forearms.forEach((b,i) => b.quaternion.copy(savedArms[i]));
      root.position.copy(position);
      // Movement and mounting use Euler yaw. Preserve it even past a half turn.
      root.rotation.copy(rotation);
    }
    for (const part of parts) {
      part.mesh.geometry = part.previousGeometry;
      if (part.previousGrip !== undefined) part.mesh.morphTargetInfluences[part.mesh.morphTargetDictionary.Fist] = part.previousGrip;
      part.mesh.visible = part.visible;
    }
    root.updateMatrixWorld(true);
  }
}
