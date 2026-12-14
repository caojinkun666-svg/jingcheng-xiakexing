import * as T from 'three';
import {phyGaits} from './phy-gaits.js?v=137';

// Two steps per cycle. The red character covers more ground per second.
// Both the mixer clock and the contact keys use this same distance.
export function runStrideLengths(profile) {
  return profile ? 3.75 : 3.23;
}

// Phase starts at left foot contact. During support, the foot moves backwards
// exactly as far as the root advances. Then roll onto the toe, recover the
// heel under the thigh and sweep the shoe back before the next landing.
function runningStride(span) {
  const plant = p => .296 - p * span;
  return [
    // phase, ankle Z / leg length, lift / leg length, shoe pitch
    [0,    plant(0),    .004,   5], [.045, plant(.045), 0,  0],
    [.115, plant(.115),    0,   0], [.16,  plant(.16), .006, -4],
    [.205, plant(.205)+.034, .033, -17], [.25, -.47, .086, -36],
    [.30, -.543, .156, -52], [.37, -.635, .291, -59], [.46, -.62, .456, -59],
    [.54, -.47, .491, -53], [.62, -.235, .416, -44], [.71, .051, .30, -30],
    [.79, .234, .129, -15], [.85, .317, .062,  0], [.92, .367, .028, 7],
    [.96, .353, .011, 7]
  ];
}

// Shoulder-to-elbow and elbow-to-wrist angles from vertical. Open the
// elbow as it drives back, fold it on the upswing and pass close to the belt.
const runningArms = [
  [0, -56,  6], [.085, -44, 15], [.18, -21, 47], [.265, -4, 82],
  [.365,  5, 108], [.43, 7, 117], [.50,  4, 112], [.605, -13, 82],
  [.715,-34, 43], [.825,-52, 15], [.93,-59, 4]
];

export const redHeroGaits = {
  Walk:{period:15.25/24,strideLengths:1.56},
  Run:{period:12/24,strideLengths:2.44}
};

// Periodic Hermite interpolation. Flat tangents at reversals keep the foot
// from dipping through the ground or overshooting its furthest reach.
function strideValue(stride, phase, column) {
  const n = stride.length;
  let i = n - 1;
  while (phase < stride[i][0]) i--;
  const at = k => stride[(k + n) % n][column];
  const span = k => (1 + stride[(k + 1) % n][0] - stride[k % n][0]) % 1;
  function tangent(k) {
    const l = (at(k) - at(k - 1)) / span((k + n - 1) % n);
    const r = (at(k + 1) - at(k)) / span(k);
    return l * r > 0 ? 2 * l * r / (l + r) : 0;
  }
  const h = span(i), t = (phase - stride[i][0]) / h, u = 1 - t;
  return u*u*(1+2*t)*at(i) + t*t*(3-2*t)*at(i+1)
    + h*t*u*(u*tangent(i) - t*tangent((i+1)%n));
}

// Sculpt the gait once on each playable skeleton. The mixer can then blend it with
// the original weapon, cloth and terrain poses without a second per-frame solver.
export function shapePlayerGait(source, bones, profile) {
  const run = source.name === 'Run';
  const capture = !run && (profile || bones.R_Finger2_0) ? phyGaits.Walk : null;
  const solveStride = run || Boolean(capture);
  const feet = run ? runningStride(runStrideLengths(profile)) : capture;
  const contact = run ? .99 : .87; // Left heel contact in the imported loop.
  const times = [], keys = new Map();
  const rest = Object.values(bones).map(({bone}) =>
    [bone, bone.position.clone(), bone.quaternion.clone(), bone.scale.clone()]);
  const tracks = source.tracks.flatMap(track => {
    const [name, property] = track.name.split('.');
    const target = bones[name]?.bone[property];
    return target ? [{target, sample: track.createInterpolant()}] : [];
  });
  const addHair = bones.Hair_Upper && !source.tracks.some(track => track.name === 'Hair_Upper.quaternion');
  const frames = solveStride ? 60 : 36;
  const positions = [];
  const curl = [];
  // Retain the thumb pose and curl along the plane of each finger's own joints.
  for (const side of ['L_', 'R_']) for (let i = 1; i <= 4; i++) {
    const name = side + 'Finger' + i + '_';
    const joints = [0,1,2].map(j => bones[name+j]?.bone);
    if (joints.some(j => !j)) continue;
    const [a,b,c] = joints.map(j => j.getWorldPosition(new T.Vector3()));
    const normal = b.clone().sub(a).cross(c.sub(b)).normalize();
    for (let j=0; j<2; j++) {
      const axis = normal.clone().applyQuaternion(joints[j].getWorldQuaternion(new T.Quaternion()).invert());
      curl.push({name:name+j, axis, amount:(run ? 22 : 6) * (1 + j * .3 + i * .08)});
    }
  }
  const hipsName = source.tracks.some(track => track.name === 'Hip.position') ? 'Hip' : 'Pelvis';
  const neckName = bones.Neck ? 'Neck' : 'NeckTwist01';
  const point = name => bones[name].bone.getWorldPosition(new T.Vector3());
  // Retarget in supported skeletons' shared, forward-facing world space.
  const legs = {};
  for (const side of solveStride ? ['L_', 'R_'] : []) {
    const hip = point(side+'Thigh'), knee = point(side+'Calf'), ankle = point(side+'Foot');
    const toes = point(side+'ToeBase').sub(ankle);
    legs[side] = {upper:hip.distanceTo(knee), lower:knee.distanceTo(ankle), restZ:hip.z,
      ankleY:ankle.y, toePitch:Math.atan2(toes.y,toes.z)};
  }
  const clothDown = new Map();
  for (const [name, {bone}] of Object.entries(bones)) {
    if (!/_(CuffFall|Skirt_(Front|Back)(_Lower)?)$/.test(name)) continue;
    clothDown.set(name, new T.Vector3(0,-1,0).applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert()));
  }
  const axis = new T.Vector3(1, 0, 0);
  const delta = new T.Quaternion(), parent = new T.Quaternion();
  const a = new T.Vector3(), b = new T.Vector3();
  const rad = Math.PI / 180;
  const leftOut = Math.sign(point('L_Upperarm').x - point('R_Upperarm').x);
  const angles = new T.Euler(0,0,0,'YXZ');
  const animated = new Set(source.tracks.map(track => track.name));
  // Only unkeyed helper bones need restoring between samples.
  const reset = [];
  function record(name) {
    if (!keys.has(name)) {
      keys.set(name, []);
      if (!animated.has(name+'.quaternion')) reset.push(bones[name]);
    }
    const values = keys.get(name);
    bones[name].bone.quaternion.toArray(values, values.length);
  }
  function rotateInWorld(name) {
    const bone = bones[name].bone;
    bone.parent.getWorldQuaternion(parent);
    bone.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent)).normalize();
    record(name);
  }
  function swingArm(name, end, degrees, lateral) {
    const bone = bones[name].bone;
    bones[end].bone.getWorldPosition(b).sub(bone.getWorldPosition(a)).normalize();
    const sagittal = Math.sqrt(1 - lateral * lateral);
    a.set(lateral, -sagittal * Math.cos(degrees * rad), sagittal * Math.sin(degrees * rad));
    delta.setFromUnitVectors(b, a);
    rotateInWorld(name);
  }
  function turn(name, pitch, yaw, roll) {
    if (!bones[name]) return;
    delta.setFromEuler(angles.set(pitch * rad, yaw * rad, roll * rad));
    rotateInWorld(name);
  }
  function pitch(name, degrees) {
    const bone = bones[name]?.bone;
    if (!bone) return;
    delta.setFromAxisAngle(axis, degrees * rad);
    rotateInWorld(name);
  }
  function segmentPitch(name, end, target, weight) {
    const start = bones[name]?.bone, child = bones[end]?.bone;
    if (!start || !child) return;
    child.getWorldPosition(b).sub(start.getWorldPosition(a));
    const angle = Math.atan2(b.z, -b.y) / rad;
    pitch(name, (angle - target) * weight);
  }
  function drapePitch(name, target, weight) {
    const restDown = clothDown.get(name);
    if (!restDown) return;
    const down = a.copy(restDown).applyQuaternion(bones[name].bone.getWorldQuaternion(parent));
    pitch(name, (Math.atan2(down.z, -down.y)/rad - target) * weight);
  }
  try {
    for (let frame = 0; frame <= frames; frame++) {
      const t = (frame % frames) / frames;
      times.push(frame / frames * source.duration);
      // Sample the start for the final key to close the loop exactly.
      for (const {bone, rest} of reset) bone.quaternion.copy(rest);
      for (const {target, sample} of tracks) target.fromArray(sample.evaluate(t * source.duration));
      const cycle = (t - contact) * 2 * Math.PI;
      const swing = Math.cos(cycle), load = Math.sin(cycle * 2);
      const contactPhase=(t-contact+1)%1;
      let lean = 6.8 + .6 * load, hipCenter;
      if (solveStride) {
        const pelvis = bones[hipsName].bone;
        // Measure the visible shoulder line from the hip centre. The base
        // of the neck and the spine pivots differ substantially across rigs.
        hipCenter = point('L_Thigh').lerp(point('R_Thigh'), .5);
        if (run) {
          const shoulders = point('L_Upperarm').lerp(point('R_Upperarm'), .5);
          const torso = shoulders.clone().sub(hipCenter);
          const lever = shoulders.sub(point('Spine01'));
          const incline = 5.8 + .85 * Math.sin(2 * cycle + .66);
          lean = (incline - Math.atan2(torso.z,torso.y) / rad) * torso.y / lever.y;
        } else {
          const axisTorso = point(neckName).sub(point('Spine01'));
          lean = strideValue(capture,contactPhase,6) - Math.atan2(axisTorso.z, axisTorso.y) / rad;
        }
        // Compress slightly after landing, then carry the hips forward over the
        // planted shoe. Replacing the vertical track avoids doubling the bounce.
        const leg = legs.L_, length = leg.upper + leg.lower;
        const support = run ? .941 - .037*Math.cos(2*cycle-1.52) : strideValue(capture,contactPhase,7);
        const center = pelvis.getWorldPosition(a);
        center.y += leg.ankleY + length * support - hipCenter.y;
        pelvis.position.copy(pelvis.parent.worldToLocal(center));
        pelvis.position.toArray(positions, positions.length);
      }
      // The hip turn already lives in the source clip. Let the chest lead
      // the opposite arm, then transfer weight to the supporting side.
      const turnLead = Math.cos(cycle + (run ? .39 : .12));
      const twist = leftOut * ((run ? 7 : 5) * turnLead - (run ? 0 : 1.4) * Math.sin(cycle));
      const tilt = -leftOut * (run ? 2.1 : 1.8) * Math.sin(cycle + .34);
      const breath = (run ? .68 : .38) * Math.sin(2 * cycle - .16);
      turn('Spine01', lean * .82, twist * .44, tilt * .58);
      turn('Spine02', lean * .18 + breath, twist * .56, tilt * .42);
      // Stabilise the gaze rather than carrying the full shoulder sway into the head.
      const gaze = bones.B_skirt_01 ? (run ? -3.5 : -1.5) : 0;
      turn(neckName, gaze - lean * .68 - breath * .65, -twist * .86, -tilt * .84);
      for (const [side, sign] of [['L', 1], ['R', -1]]) {
        const limb = side + '_';
        const progress = (contactPhase+(side==='R'?.5:0))%1;
        const outward = sign * leftOut;
        // The elbow changes direction before the wrist. The backswing opens
        // the elbow, the return stroke brings the hand inside its shoulder.
        const drive = -sign * Math.cos(cycle + .20);
        const delayed = -sign * Math.cos(cycle - .15);
        const follow = sign * Math.sin(cycle - .3);
        const lift = (run ? 2.3 : 1.3) * drive + .6 * load;
        turn(limb+'Clavicle', 0, -outward * (run ? 3.6 : 2) * drive, outward * lift);
        const upper = run ? strideValue(runningArms,progress,1) : -5 + 18.5 * drive;
        const fore = run ? strideValue(runningArms,progress,2) : 11 + 20 * delayed - 1.5 * load;
        // Clear the belt pouches and the flared sides of the coat at hip height.
        const clearance = profile ? .138 : bones.B_skirt_01 ? .096 : .03;
        const pastHip = .5 - .5 * delayed;
        // Clear the pouch on BOTH passes: on the return the hand reaches
        // the belt before the elbow changes direction.
        const belt = 1 - T.MathUtils.smoothstep(fore, 28, 84);
        const open = run ? .14 + (.105 + clearance) * belt : .18 - .04 * drive + clearance * pastHip;
        const inward = run ? .258 - (.27 + clearance * .65) * belt : .044 + .084 * delayed - clearance * pastHip;
        swingArm(limb+'Upperarm', limb+'Forearm', upper, outward * open);
        swingArm(limb+'Forearm', limb+'Hand', fore, -outward * inward);
        const hand = bones[limb+'Hand'];
        hand.bone.quaternion.slerp(hand.rest, .86);
        turn(limb+'Hand', (run ? -5 : -1.5) + 4 * follow, -outward * (2 + 2 * delayed), outward * 2 * follow);
        if (solveStride) {
          const cuff = limb+'CuffFall';
          if (bones[cuff]) {
            bones[cuff].bone.quaternion.copy(bones[cuff].rest);
            // Loose cloth hangs below the wrist even when the forearm swings up.
            drapePitch(cuff, 12 + delayed * 8, .78);
          }
          const leg = legs[limb], length = leg.upper + leg.lower;
          const hip = point(limb+'Thigh');
          const centerZ = (legs.L_.restZ + legs.R_.restZ) * .5;
          let z = strideValue(feet, progress, 1) * length + (run ? hipCenter.z - hip.z + leg.restZ - centerZ : 0);
          let drop = hip.y - leg.ankleY - strideValue(feet, progress, 2) * length;
          // Soften the last few centimetres of extension before the two-bone
          // solve. A hard reach limit makes the knee snap on and off lock.
          if (run) {
            const reach = Math.hypot(z, drop) / length;
            if (reach > .945) {
              const ratio = (.945 + .04 * Math.tanh((reach - .945) / .04)) / reach;
              z *= ratio;
              drop *= ratio;
            }
          }
          const distance = Math.min(length * .995, Math.hypot(z, drop));
          const kneeAngle = Math.acos(T.MathUtils.clamp((leg.upper**2 + distance**2 - leg.lower**2) / (2 * leg.upper * distance), -1, 1));
          const hipAngle = Math.atan2(z,drop) + kneeAngle;
          const shinAngle = Math.atan2(z-leg.upper*Math.sin(hipAngle), drop-leg.upper*Math.cos(hipAngle));
          segmentPitch(limb+'Thigh',limb+'Calf',hipAngle/rad,1);
          segmentPitch(limb+'Calf',limb+'Foot',shinAngle/rad,1);
          const toes = point(limb+'ToeBase').sub(point(limb+'Foot'));
          pitch(limb+'Foot',(Math.atan2(toes.y,toes.z) - leg.toePitch)/rad - strideValue(feet, progress,3));
          // The articulated hem used to fold with the old calf kick. Carry the
          // fabric on the advancing thigh, with a softer bend below the knee.
          for (const panel of ['Front', 'Back']) {
            const top = limb+'Skirt_'+panel, lower = top+'_Lower';
            if (!bones[top]) continue;
            if (!bones[lower]) {
              // The short tunic has a single joint per panel. Keep the front
              // on the lifted thigh, with less lift on the trailing edge.
              const forward = hipAngle / rad + 4.5;
              const trailing = Math.sin(progress * 2 * Math.PI + .4);
              const target = panel === 'Front'
                ? .91 * forward + 2.5 + 2 * trailing
                : .64 * forward - (run ? 12 : 6) + 4 * trailing;
              bones[top].bone.quaternion.copy(bones[top].rest);
              drapePitch(top, target, 1);
              continue;
            }
            const back = panel === 'Back';
            segmentPitch(top, lower, hipAngle/rad * .94 + (back ? -12 : 6), .94);
            const folding = T.MathUtils.smoothstep(strideValue(feet, progress,2), .045, .40);
            const stanceDrape = shinAngle/rad + (back ? -8 : 9);
            const swingDrape = shinAngle/rad * (back ? .77 : .55) - (back ? 12 : 1);
            const drape = T.MathUtils.lerp(stanceDrape, swingDrape, folding);
            drapePitch(lower, drape, .97);
          }
          continue;
        }
        const swingStart = .55;
        const u = T.MathUtils.clamp((progress - swingStart) / (1 - swingStart), 0, 1);
        const arc = Math.sin(Math.PI * u) ** 2;
        pitch(limb + 'Thigh', 6 * arc);
        pitch(limb + 'Calf', -10 * arc);
        pitch(limb + 'Foot', -7 * Math.max(0, sign * swing) ** 6);
      }
      for (const {name, axis, amount} of curl) {
        const {bone, rest} = bones[name];
        bone.quaternion.copy(rest).multiply(delta.setFromAxisAngle(axis, amount * rad));
        record(name);
      }
      // Separate chains on the long coat. Offset each successive joint so
      // the hems and ribbons follow the step instead of snapping with the hip.
      if (bones.B_skirt_01) {
        const flare = run ? 30 + 6.5 * Math.cos(2 * cycle + .55) : 6 - 3 * Math.cos(2 * cycle);
        const bend = [0, .32, .55, .19, -.24, -.33];
        for (const chain of ['B_skirt_', 'L_ribbon1_', 'L_ribbon2_', 'R_ribbon_']) {
          const skirt = chain === 'B_skirt_';
          const side = chain[0] === 'R' ? -1 : 1;
          for (let j = 1; j <= 5; j++) {
            const name = chain + '0' + j;
            if (!bones[name]) break;
            const wave = cycle - .33 * j;
            const sweep = flare * bend[j] * (skirt ? 1 : chain === 'L_ribbon2_' ? .56 : 0);
            const trail = sweep + (run ? 1.2 : .4) + (run ? 1.4 + .6 * j : 1.3) * Math.sin(2 * wave);
            const sway = (run ? 1.85 : 1.1) * Math.sin(wave);
            turn(name, trail + (skirt ? 0 : side * 1.3 * Math.cos(wave)), 0, sway);
          }
        }
        const lead = (run ? 14 : 6) + (run ? 11 : 6) * Math.cos(cycle + .63);
        turn('F_ribbon1_01', -lead, 0, 3 * Math.sin(cycle));
        turn('F_ribbon1_02', -lead * .46, 0, 4 * Math.sin(cycle - .48));
      }
      if (addHair) {
        turn('Hair_Upper', (run ? 17 : 4) + 2.5 * Math.sin(2 * cycle - .45), 0, 3 * Math.sin(cycle - .22));
        turn('Hair_Lower', (run ? 3 : 0) + 3 * Math.sin(2 * cycle - 1.2), 0, 4 * Math.sin(cycle - .83));
      }
    }
  } finally {
    for (const [bone, pos, q, scale] of rest) {
      bone.position.copy(pos); bone.quaternion.copy(q); bone.scale.copy(scale);
    }
  }
  const revised = source.tracks.filter(track => !keys.has(track.name.split('.')[0]) || !track.name.endsWith('.quaternion'));
  for (const [name, values] of keys) revised.push(new T.QuaternionKeyframeTrack(name + '.quaternion', times, values));
  if (solveStride) {
    const i = revised.findIndex(track => track.name === hipsName + '.position');
    revised[i] = new T.VectorKeyframeTrack(hipsName + '.position', times, positions);
  }
  return new T.AnimationClip(source.name, source.duration, revised);
}

// Loose back panels are painted to both calves on the imported long coat.
// Give the lining and outer fabric the same height-based blend on their own
// five joints. The front overlap stays on its leading thigh.
export function walkingRobe(mesh, bones, height) {
  const original = mesh.geometry;
  const ribbon = mesh.name === 'body04001';
  if (!bones.B_skirt_05 || !(ribbon || /^cloth0[12]001$/.test(mesh.name))) return original;
  const joints = mesh.skeleton.bones;
  const prefix = ribbon ? 'L_ribbon2_0' : 'B_skirt_0';
  const chain = [1,2,3,4,5].map(i => joints.indexOf(bones[prefix+i]?.bone));
  if (chain.includes(-1)) return original;
  const belt = bones.Pelvis.bone.getWorldPosition(new T.Vector3());
  mesh.updateWorldMatrix(true, false);
  const free = original.clone();
  const {position, skinIndex, skinWeight} = free.attributes;
  const p = new T.Vector3();
  for (let i=0; i<position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).sub(belt).divideScalar(height);
    const back = T.MathUtils.smoothstep(-p.z, .012, .122) * T.MathUtils.smoothstep(-p.y, .015, .096);
    if (back < .001) continue;
    const joint = T.MathUtils.clamp(-p.y * 11, 0, 4);
    const low = Math.min(Math.floor(joint),3), part = joint - low;
    const retain = skinWeight.getX(i)+skinWeight.getY(i);
    const first = retain ? skinWeight.getX(i) / retain : 1;
    skinIndex.setXYZW(i,skinIndex.getX(i),skinIndex.getY(i),chain[low],chain[low+1]);
    skinWeight.setXYZW(i,first*(1-back),(1-first)*(1-back),back*(1-part),back*part);
  }
  return free;
}
