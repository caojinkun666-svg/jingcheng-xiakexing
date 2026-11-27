import * as T from 'three';

const libraries=new Map();
const clips = new Map();
async function gaitFor(role) {
  const crowd=role.startsWith('crowd'),url=role==='crowdDoll'?'assets/fair/doll-walk.json?v=44':crowd?'assets/market-crowd/walk.json?v=44':'assets/resident-walk.json?v=44';
  if(!libraries.has(url))libraries.set(url,new T.FileLoader().setResponseType('json').loadAsync(url));
  const {frames,roles}=await libraries.get(url);
  if (clips.has(role)) return clips.get(role);
  const {stride, channels} = roles[role];
  const times = Array.from({length: frames + 1}, (_, i) => i / frames);
  const walk = [], idle = [];
  for (const [joint, values] of Object.entries(channels)) {
    if (joint === 'translation') {
      walk.push(new T.VectorKeyframeTrack(crowd?'Pelvis.position':'Hip.position', times, values));
      continue;
    }
    const path = joint + '.quaternion';
    walk.push(new T.QuaternionKeyframeTrack(path, times, values));
    // Relax the shoulders and hands between steps while the feet return to their standing pose.
    if (/Clavicle|Upperarm|Forearm|Hand/.test(joint)) {
      const a = new T.Quaternion().fromArray(values, 4 * frames / 4);
      const b = new T.Quaternion().fromArray(values, 4 * 3 * frames / 4);
      idle.push(new T.QuaternionKeyframeTrack(path, [0], a.slerp(b, .5).toArray()));
    }
  }
  const result = {stride, walk: new T.AnimationClip('街坊步行', 1, walk), idle: new T.AnimationClip('歇脚', 1, idle)};
  clips.set(role, result);
  return result;
}

export async function residentWalk(role, actor, height, groundAt, soles, seed) {
  const {model, root, visual, bones} = actor;
  const clips = await gaitFor(role);
  const mixer = new T.AnimationMixer(model);
  const walk = mixer.clipAction(clips.walk).play(), idle = mixer.clipAction(clips.idle).play();
  const stride = height * clips.stride;
  let phase = seed, blend = 0, lastSpeed = 0, lastTurn = 0, settled = false, clearance = 0;
  const vertex = new T.Vector3();
  function update(dt, speed, time, turn = 0) {
    if (settled && !speed && !turn) return;
    lastSpeed = speed;
    lastTurn = turn;
    const pivot = Math.min(.68, Math.abs(turn) * .23);
    const pace = Math.max(speed, pivot);
    const amplitude = T.MathUtils.clamp(.42 + .38 * pace, .42, 1);
    const goal = amplitude * T.MathUtils.smoothstep(pace, 0, .32);
    blend = T.MathUtils.damp(blend, goal, 12, dt);
    phase = (phase + dt * pace / (stride * amplitude)) % 1;
    settled = !pace && blend < .001;
    if (settled) blend = 0;
    walk.time = phase;
    walk.setEffectiveWeight(blend);
    idle.setEffectiveWeight(1 - blend);
    mixer.update(0);

    root.position.y = groundAt(root.position.x, root.position.z) + .008;
    visual.position.y = 0;
    root.updateMatrixWorld(true);
    // Sample both shoe soles after skinning to ground the heel strike and toe-off.
    let low = Infinity;
    for (const {m, i} of soles) {
      m.localToWorld(m.getVertexPosition(i, vertex));
      low = Math.min(low, vertex.y);
    }
    if (Number.isFinite(low)) visual.position.y = root.position.y - low;
    clearance = Number.isFinite(low) ? low + visual.position.y - root.position.y + .008 : 0;
    root.updateMatrixWorld(true);
  }
  return {...actor, update, get footBeat(){return Math.floor(phase*2);}, getState: () => ({
    clip: blend > .01 ? 'Walk' : 'Idle', phase, blend, speed: lastSpeed, turn: lastTurn,
    bodyY: visual.position.y, minClearance: clearance, boneCount: Object.keys(bones).length,
    thigh: bones.L_Thigh.bone.quaternion.toArray(),
    worldForward: [Math.sin(root.rotation.y), 0, Math.cos(root.rotation.y)]
  })};
}
