import * as T from 'three';

// Measured in each playable mesh's bind space. Each hand has its own length,
// direction across the knuckles and depth of the knuckle line from the wrist.
const hands = {
  hero:  {L:[.103,.83,.56,-.12], R:[.084,.77,.63,-.19]},
  white: {L:[6.10,.87,.49,.05], R:[5.87,.89,.46,-.01]},
  guard: {L:[.076,.82,.57,-.06], R:[.074,1,.05,-.14]}
};

export function closePunchHands(mesh, geometry, shaft = null, sides = ['L','R']) {
  const bones = mesh.skeleton.bones;
  const rig = mesh.skeleton.getBoneByName('L_CuffFall') ? 'white'
    : mesh.skeleton.getBoneByName('L_ForearmTwist01') ? 'guard' : 'hero';
  const {position, normal, skinIndex, skinWeight} = geometry.attributes;
  const posed = position.clone(), normals = normal.clone();
  geometry.setAttribute('position', posed);
  geometry.setAttribute('normal', normals);
  const down = rig === 'guard' ? new T.Vector3(0,0,-1) : new T.Vector3(0,-1,0);
  const point = new T.Vector3(), n = new T.Vector3();
  for (const side of sides) {
    const joint = bones.findIndex(b => b.name === side+'_Hand');
    if (joint < 0) continue;
    const bind = mesh.skeleton.boneInverses[joint].clone().invert().premultiply(mesh.bindMatrix.clone().invert());
    const wrist = new T.Vector3().setFromMatrixPosition(bind);
    const sign = side === 'L' ? 1 : -1;
    const inside = rig === 'guard' ? new T.Vector3(0,-sign,0) : new T.Vector3(0,0,sign);
    const [length,c,s,knuckleDepth] = hands[rig][side];
    const across = new T.Vector3(c,0,0).addScaledVector(inside,s).normalize();
    const palm = new T.Vector3(-s,0,0).addScaledVector(inside,c).normalize();

    let radius = .15, gripDepth = knuckleDepth, poleRadius = 0;
    if (shaft) {
      const hand = bones[joint], toBone = bind.clone().invert();
      const modelLength = down.clone().multiplyScalar(length).applyMatrix4(toBone).sub(new T.Vector3().applyMatrix4(toBone));
      poleRadius = .0185 / (modelLength.length() * hand.getWorldScale(new T.Vector3()).x);
      radius = poleRadius + .085;
      // Place the bore against the inner skin, leaving room for the shaft and fingertip pads.
      gripDepth = ({hero:{L:.035,R:-.02},white:{L:.27,R:.29},guard:{L:.11,R:.12}})[rig][side];
      const localCenter = wrist.clone().addScaledVector(down,.44*length).addScaledVector(palm,(gripDepth+poleRadius)*length).applyMatrix4(toBone);
      shaft[side] = {hand, center:localCenter, axis:across.clone().transformDirection(toBone)};
    }

    for (let i=0; i<position.count; i++) {
      let weight = 0;
      for (let j=0; j<4; j++) if (skinIndex.getComponent(i,j) === joint) weight += skinWeight.getComponent(i,j);
      if (weight <= .05) continue;
      point.fromBufferAttribute(position,i).sub(wrist).multiplyScalar(1/length);
      const d = point.dot(down), width = point.dot(across), depth = point.dot(palm);
      if (d <= .29 || d > 1.15 || Math.abs(width)>.90 || Math.abs(depth)>.80) continue;
      const thumb = T.MathUtils.smoothstep(width,.18,.42) *
        T.MathUtils.smoothstep(depth-knuckleDepth,.12,.29);
      // Curl around the knuckles, then let the remaining fingertip continue
      // along the bent segment. Keeping that tail preserves each finger's length.
      const hinge = .43 + .09*width - .11*thumb;
      const reach = Math.max(0,d-hinge);
      if (!reach) continue;
      const curlRadius = radius + .04*thumb;
      const angle = Math.min(reach/curlRadius, 2.28 - 1.18*thumb);
      const tail = reach - curlRadius*angle, sin = Math.sin(angle), cos = Math.cos(angle);
      const offset = depth - (knuckleDepth + .14*thumb);
      const bent = hinge + curlRadius*sin + tail*cos - offset*sin;
      const tuck = curlRadius*(1-cos) + tail*sin + offset*(cos-1);
      const mix = T.MathUtils.smoothstep(weight,.05,.80);
      point.fromBufferAttribute(position,i).addScaledVector(down,(bent-d)*length*mix)
        .addScaledVector(palm,tuck*length*mix).addScaledVector(across,-.55*thumb*reach*length*mix);
      posed.setXYZ(i,point.x,point.y,point.z);
      n.fromBufferAttribute(normal,i);
      const axial=n.dot(down), inner=n.dot(palm);
      n.addScaledVector(down,((cos-1)*axial-sin*inner)*mix)
       .addScaledVector(palm,(sin*axial+(cos-1)*inner)*mix).normalize();
      normals.setXYZ(i,n.x,n.y,n.z);
    }
    if (shaft) {
      const center=wrist.clone().addScaledVector(down,.44*length).addScaledVector(palm,(gripDepth+poleRadius)*length);
      const shaftRadius=poleRadius*length;
      for(let i=0;i<position.count;i++){
        let influence=0;
        for(let j=0;j<4;j++)if(skinIndex.getComponent(i,j)===joint)influence+=skinWeight.getComponent(i,j);
        if(influence<=.05)continue;
        point.fromBufferAttribute(posed,i).sub(center);
        const axial=point.dot(across);
        if(Math.abs(axial)>.91*length)continue;
        point.addScaledVector(across,-axial);
        const distance=point.length();
        const clearance=shaftRadius*(1.12+1.5*(1-influence));
        if(distance>=clearance)continue;
        if(distance<1e-8)point.copy(palm).negate();else point.divideScalar(distance);
        const delta=(clearance-distance)*T.MathUtils.smoothstep(influence,.05,.54);
        posed.setXYZ(i,posed.getX(i)+point.x*delta,posed.getY(i)+point.y*delta,posed.getZ(i)+point.z*delta);
      }
    }
  }
}

// The guard's right hand was modelled holding a hilt. Use the left bare arm
// for both sides in this pass, retargeting its vertices to the right bind pose.
export function bareGuardArms(mesh, left) {
  const skeleton = mesh.skeleton;
  const bindToMesh = mesh.bindMatrix.clone().invert();
  const centers = skeleton.boneInverses.map(inv => new T.Vector3().setFromMatrixPosition(
    inv.clone().invert().premultiply(bindToMesh)));
  const right = skeleton.bones.map(bone => {
    const other = skeleton.getBoneByName(bone.name.replace(/^L_/, 'R_'));
    return skeleton.bones.indexOf(other);
  });
  const remap = new Map(), source = [], triangles = [];
  for (const i of left.index.array) {
    if (!remap.has(i)) { remap.set(i, source.length); source.push(i); }
    triangles.push(remap.get(i));
  }
  const count = source.length, leftCount = triangles.length;
  for (let i=0; i<leftCount; i+=3) triangles.push(count+triangles[i],count+triangles[i+2],count+triangles[i+1]);
  const result = new T.BufferGeometry();
  for (const [name,attr] of Object.entries(left.attributes)) {
    const values = new attr.array.constructor(count*2*attr.itemSize);
    const out = new T.BufferAttribute(values,attr.itemSize,attr.normalized);
    for (let i=0; i<count; i++) {
      const src=source[i];
      for (let j=0; j<attr.itemSize; j++) {
        const value=attr.getComponent(src,j);
        let mirrored=value;
        if (name==='skinIndex') mirrored=right[value];
        if ((name==='normal'||name==='tangent'||name==='position') && j===1) mirrored=-value;
        if (name==='tangent' && j===3) mirrored=-value;
        if (name==='position') {
          for (let s=0; s<4; s++) {
            const joint=left.attributes.skinIndex.getComponent(src,s), w=left.attributes.skinWeight.getComponent(src,s);
            if (w) mirrored+=w*(centers[right[joint]].getComponent(j)-(j===1?-1:1)*centers[joint].getComponent(j));
          }
        }
        out.setComponent(i,j,value);out.setComponent(i+count,j,mirrored);
      }
    }
    result.setAttribute(name,out);
  }
  result.setIndex(triangles);
  return result;
}
