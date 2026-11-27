import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {timberDoor} from './estate-room.js?v=59';

const roomName = '皇家待客厅';
const cols = 211, rows = 161, layers = 70, cell = .12;
const count = rows * cols;
const doorX = -11.79;
function index(x, z) {
  const col = Math.round(x / cell) + 105, row = Math.round(z / cell) + 80;
  return col >= 0 && col < cols && row >= 0 && row < rows ? row * cols + col : -1;
}

async function loadRoom(world, wood) {
  const [gltf, response] = await Promise.all([
    new GLTFLoader().loadAsync('assets/royal-reception83.glb'),
    fetch('assets/reception83.bin')
  ]);
  if (!response.ok) throw Error('待客厅通行数据未载入');
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength !== count * 3 + Math.ceil(count * layers / 8)) throw Error('待客厅通行数据不完整');
  const floor = new Int16Array(bytes, 0, count);
  const clearance = new Uint8Array(bytes, count * 2, count);
  const shell = new Uint8Array(bytes, count * 3);
  const groundAt = (x, z) => (floor[index(x, z)] ?? -32768) / 100;
  const headroom = (x, z) => (clearance[index(x, z)] ?? 0) / 100;
  const scene = new T.Scene();
  scene.name = roomName;
  scene.background = new T.Color(0x37251e);
  scene.environment = world.environment;
  gltf.scene.traverse(o => { if (o.material?.map) o.material.map.anisotropy = 4; });
  scene.add(gltf.scene);

  const backing = new T.MeshStandardMaterial({color:0x4f3026, roughness:1});
  function closeSurface(w, h, d, x, y, z) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), backing);
    mesh.position.set(x, y, z);
    scene.add(mesh);
  }
  closeSurface(24.9, .18, 18.85, 0, -.2, 0);
  closeSurface(24.9, .18, 18.85, 0, 8.12, 0);
  for (const side of [-1, 1]) {
    closeSurface(.16, 8.4, 18.85, side * 12.42, 3.98, 0);
    closeSurface(24.9, 8.4, .16, 0, 3.98, side * 9.39);
  }
  const door = timberDoor(wood);
  door.rotation.y = Math.PI / 2;
  door.position.set(doorX, groundAt(-11.4, 0), 0);
  door.name = '返回会街别院的门';
  scene.add(door);
  const sky = new T.HemisphereLight(0xffecd4, 0x998484, 1.3);
  const daylight = new T.DirectionalLight(0xffede0, 1);
  daylight.position.set(-8, 10, 6);
  scene.add(sky, daylight);
  // Centres of the four gilded silk shades in the imported reception hall.
  const lamps = [-9.74,-5.35].flatMap(x => [-3.98,4].map(z => {
    const lamp = new T.PointLight(0xffcd91, 14, 13);
    lamp.position.set(x, 3.85, z);
    scene.add(lamp);
    return lamp;
  }));
  let shade;
  gltf.scene.traverse(o => { if (o.material?.name === '_70') shade = o.material; });
  if (shade) shade.emissive.set(0xffb265);
  function solid(p) {
    const i = index(p.x, p.z), k = Math.round(p.y / cell);
    if (i < 0 || k < 0 || k >= layers || (p.x < doorX + .11 && Math.abs(p.z) < 1.04 && p.y < door.position.y + 2.4)) return true;
    const bit = k * count + i;
    return Boolean(shell[bit >> 3] & (1 << (bit & 7)));
  }
  return {
    scene, seats:[], groundAt, headroom,
    blocked(x,z,jump=0) {
      const i = index(x,z);
      return i < 0 || floor[i] === -32768 || jump > clearance[i] / 100 || (x < doorX + .2 && Math.abs(z) < 1.04);
    },
    canStep:(x,z,nx,nz,y) => Math.abs(groundAt(nx,nz) - y) < .32,
    safeCamera(from,to) {
      const p = from.clone(), n = Math.max(1, Math.ceil(from.distanceTo(to) / (cell / 2)));
      for (let i = 1; i <= n; i++) {
        p.lerpVectors(from, to, i / n);
        if (solid(p)) return p.lerpVectors(from, to, (i - 1) / n);
      }
      return to;
    },
    atExit:p => p.x < doorX + .7 && Math.abs(p.z) < .8,
    updateLights(night) {
      sky.intensity = 1.35 - .42 * night;
      daylight.intensity = 1.1 - .9 * night;
      scene.environmentIntensity = .32 - .12 * night;
      for (const lamp of lamps) lamp.intensity = 13 + 26 * night;
      if (shade) shade.emissiveIntensity = .03 + .75 * night;
    }
  };
}

export function receptionPortal(city, world) {
  let pending;
  return {
    name:roomName, district:'会街别院', back:[111.6,211.75], returnYaw:0,
    arrival:[-9.85,0], yaw:-Math.PI / 2,
    near:p => Math.abs(p.x - 111.6) < 1.07 && p.z > 212.85 && p.z < 213.52 &&
      Math.abs(p.y - city.groundAt(p.x, p.z)) < .65,
    description:'穿过茶案可游览厅堂，走近来时的木门可返回会街别院。',
    load:() => pending ??= loadRoom(world, city.M.wood).catch(error => { pending = null; throw error; })
  };
}
