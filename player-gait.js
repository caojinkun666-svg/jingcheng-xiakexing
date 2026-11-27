import * as T from 'three';
import {phyGaits} from './phy-gaits.js?v=137';

// Side-view running poses from the reference: phase from foot contact, fore/aft
// ankle offset and lift in leg lengths, and shoe pitch relative to standing.
const runningStride = [
  [0,     .35,  .005,   7], [.10,  .09, 0,  0], [.19, -.14, .015, -8],
  [.29,  -.40,  .085, -32], [.37, -.59, .21, -46], [.46, -.68, .39, -40],
  [.55,  -.60,  .49,  -30], [.65, -.37, .45, -23], [.75, -.01, .32, -13],
  [.85,   .33,  .21,    0], [.92,  .46, .105,  9], [.96, .435, .042, 11]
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
  const capture = profile || bones.R_Finger2_0 ? phyGaits[source.name] : null;
  const solveStride = run || Boolean(capture);
  const feet = capture ?? runningStride;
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
  const hipsName = source.tracks.some(track => track.name === 'Hip.position') ? 'Hip' : 'Pelvis';
  const neckName = run && !bones.Neck ? 'NeckTwist01' : 'Neck';
  const point = name => bones[name].bone.getWorldPosition(new T.Vector3());
  // Retarget in supported skeletons' shared, forward-facing world space.
  const legs = {};
  for (const side of solveStride ? ['L_', 'R_'] : []) {
    const hip = point(side+'Thigh'), knee = point(side+'Calf'), ankle = point(side+'Foot');
    const toes = point(side+'ToeBase').sub(ankle);
    legs[side] = {upper:hip.distanceTo(knee), lower:knee.distanceTo(ankle),
      ankleY:ankle.y, toePitch:Math.atan2(toes.y,toes.z)};
  }
  const clothDown = new Map();
  if (run) {
    for (const [name, {bone}] of Object.entries(bones)) {
      if (!/_(CuffFall|Skirt_(Front|Back)_Lower)$/.test(name)) continue;
      clothDown.set(name, new T.Vector3(0,-1,0).applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert()));
    }
  }
  const axis = new T.Vector3(1, 0, 0);
  const delta = new T.Quaternion(), parent = new T.Quaternion();
  const a = new T.Vector3(), b = new T.Vector3();
  const rad = Math.PI / 180;
  const leftOut = solveStride ? Math.sign(point('L_Upperarm').x - point('R_Upperarm').x) : 1;
  const animatedWrists = new Set(source.tracks.map(track => track.name));
  function record(name) {
    if (!keys.has(name)) keys.set(name, []);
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
      const t = frame / frames;
      times.push(t * source.duration);
      // Sample the start for the final key to close the loop exactly.
      for (const {target, sample} of tracks) target.fromArray(sample.evaluate((frame % frames) / frames * source.duration));
      const cycle = (t - contact) * 2 * Math.PI;
      const swing = Math.cos(cycle), load = Math.sin(cycle * 2);
      const contactPhase=(t-contact+1)%1;
      let lean = 1.2 + .6 * load;
      if (solveStride) {
        const pelvis = bones[hipsName].bone;
        const axisTorso = point(neckName).sub(point('Spine01'));
        lean = (capture ? strideValue(capture,contactPhase,6) : 17) - Math.atan2(axisTorso.z, axisTorso.y) / rad;
        // Compress slightly after landing, then carry the hips forward over the
        // planted shoe. Replacing the vertical track avoids doubling the bounce.
        const leg = legs.L_, length = leg.upper + leg.lower;
        const support = capture ? strideValue(capture,contactPhase,7) : .921 - .039*Math.cos(2*cycle-1.25);
        const hipY = (point('L_Thigh').y + point('R_Thigh').y) / 2;
        const center = pelvis.getWorldPosition(a);
        center.y += leg.ankleY + length * support - hipY;
        pelvis.position.copy(pelvis.parent.worldToLocal(center));
        pelvis.position.toArray(positions, positions.length);
      }
      pitch('Spine01', lean);
      pitch(neckName, -lean * .68);
      for (const [side, sign] of [['L', 1], ['R', -1]]) {
        const limb = side + '_';
        const progress = (contactPhase+(side==='R'?.5:0))%1;
        const opposite = -sign * swing;
        const delayed = -sign * Math.cos(cycle - .22);
        if (solveStride) {
          // Elbows clear the ribs on the backswing. The returning hand tracks
          // slightly inside its elbow without crossing the sternum.
          const outward = sign * leftOut;
          const upper = capture ? strideValue(capture,progress,4) : -12 + 35 * opposite;
          const fore = capture ? strideValue(capture,progress,5) : 75 + 35 * delayed;
          swingArm(limb+'Upperarm', limb+'Forearm', upper, outward * (.18 - .05 * opposite));
          swingArm(limb+'Forearm', limb+'Hand', fore, -outward * (run ? .19 + .09 * delayed : .05 + .06 * delayed));
          const name = limb+'Hand', hand = bones[name];
          if (animatedWrists.has(name+'.quaternion')) hand.bone.quaternion.slerp(hand.rest, .86);
          else hand.bone.quaternion.copy(hand.rest);
          record(name);
        } else {
          segmentPitch(limb+'Upperarm', limb+'Forearm', 12 * opposite, .80);
          segmentPitch(limb+'Forearm', limb+'Hand', 10 + 15 * delayed, .78);
        }
        if (solveStride) {
          const cuff = limb+'CuffFall';
          if (bones[cuff]) {
            bones[cuff].bone.quaternion.copy(bones[cuff].rest);
            // Loose cloth hangs below the wrist even when the forearm swings up.
            drapePitch(cuff, 12 + delayed * 8, .78);
          }
          const leg = legs[limb], length = leg.upper + leg.lower;
          const z = strideValue(feet, progress, 1) * length;
          const drop = point(limb+'Thigh').y - leg.ankleY - strideValue(feet, progress, 2) * length;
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
            if (!bones[lower]) continue;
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
      // The white robe rig has a separate ponytail joint with no base gait track.
      // Rebuild from bind each time so hair motion cannot accumulate across keys.
      if (addHair) {
        bones.Hair_Upper.bone.quaternion.copy(bones.Hair_Upper.rest);
        pitch('Hair_Upper', run ? 29 + 4 * Math.sin(2 * cycle - .45) : 3 + 1.5 * Math.sin(cycle - .45));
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



