import * as T from 'three';

// The old city's expanded plan and the southern district fit inside this rectangle.
const bounds={west:-290,east:290,north:-326,south:575};
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
function hash(x,z){
 const n=Math.sin(127.1*x+311.7*z)*43758.5453;
 return n-Math.floor(n);
}
function noise(x,z){
 const i=Math.floor(x),j=Math.floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j);
 return T.MathUtils.lerp(T.MathUtils.lerp(hash(i,j),hash(i+1,j),u),T.MathUtils.lerp(hash(i,j+1),hash(i+1,j+1),u),v);
}
function foothillRadius(dx,dz,centerZ){
 let lo=0,hi=850;
 for(let step=0;step<18;step++){
  const r=(lo+hi)*.5,x=r*dx,z=centerZ+r*dz;
  const gap=Math.hypot(Math.max(0,bounds.west-x,x-bounds.east),Math.max(0,bounds.north-z,z-bounds.south));
  if(gap<145)lo=r;else hi=r;
 }
 return hi;
}
function terrain(){
 const spokes=576,bands=98,positions=[],indices=[],centerZ=(bounds.north+bounds.south)/2;
 for(let i=0;i<spokes;i++){
  const a=i*2*Math.PI/spokes,dx=Math.cos(a),dz=Math.sin(a),start=foothillRadius(dx,dz,centerZ);
  for(let j=0;j<=bands;j++){
   const offset=j*8,r=start+offset,x=r*dx,z=centerZ+r*dz;
   const broad=noise(x/173+15,z/173),medium=noise(x/75,z/75+7);
   // Each skyline has its own saddles and drainage valleys.
   const cross=offset+(broad-.5)*105+(medium-.5)*43;
   const ridge=(center,width)=>Math.exp(-((cross-center)**2)/(width*width));
   const crest=ridge(125,67)*(34+65*broad)+ridge(345,95)*(83+154*medium)+ridge(595,116)*(135+205*broad);
   const gullies=1-Math.abs(2*noise(x/58+medium,z/58)-1);
   const y=-4+.72*smooth(0,78,offset)*(crest*(.75+.23*gullies+.12*noise(x/18,z/18))+7*medium);
   positions.push(x,y,z);
   if(j===bands)continue;
   const p=i*(bands+1)+j,q=((i+1)%spokes)*(bands+1)+j;
   indices.push(p,q,p+1,q,q+1,p+1);
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);
 geo.computeVertexNormals();geo.computeBoundingSphere();return geo;
}

export async function installMountains(scene){
 const texture=await new T.TextureLoader().loadAsync('assets/mountain-forest61.webp');
 texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 const state={forest:{value:texture},seasonTone:{value:new T.Color()},snow:{value:0},wet:{value:0},night:{value:0},haze:{value:scene.fog.color}};
 const tones=['#bdcf9e','#79b56a','#dcad73','#a2b5bc'].map(c=>new T.Color(c));
 const material=new T.ShaderMaterial({uniforms:state,vertexShader:`
 varying vec3 worldPos;varying vec3 slope;
 void main(){worldPos=position;slope=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
 uniform sampler2D forest;uniform vec3 seasonTone,haze;uniform float snow,wet,night;
 varying vec3 worldPos;varying vec3 slope;
 void main(){
  vec3 n=normalize(slope);
  vec2 uv=worldPos.xz/148.;
  vec3 grain=texture2D(forest,uv).rgb;
  float variation=dot(texture2D(forest,uv.yx*.39+vec2(.31,.52)).rgb,vec3(.24,.66,.10));
  float luma=dot(grain,vec3(.26,.64,.10));
  float cliff=smoothstep(.32,.75,1.-n.y+.14*luma);
  vec3 canopy=mix(grain,seasonTone*(.10+1.60*luma),.60)*(.92+.36*variation);
  vec3 granite=vec3(.24,.255,.245)*(.6+1.25*luma);
  vec3 base=mix(canopy,granite,cliff*.87);
  float cover=snow*smoothstep(.23,.95,n.y+.12*n.z+.0008*worldPos.y-.36*variation-.22*luma);
  vec3 frost=mix(vec3(.55,.68,.80),vec3(.98,.99,1.),clamp(n.y*.65+luma*.6,0.,1.));
  base=mix(base,frost,cover);
  float sun=max(dot(n,normalize(vec3(-.57,.67,.46))),0.);
  vec3 lit=base*(vec3(.35,.44,.54)+vec3(.89,.84,.72)*sun)*(1.-.20*wet);
  lit*=mix(vec3(1.),vec3(.052,.084,.15),night);
  float depth=length(cameraPosition-worldPos);
  float air=.035+.37*smoothstep(170.,1500.,depth)+.045*(1.-smoothstep(12.,124.,worldPos.y))+.19*wet;
  vec3 airColor=haze*mix(vec3(.70,.87,.95),vec3(1.),wet);
  gl_FragColor=vec4(mix(lit,airColor,air*(1.-.25*night)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 const mesh=new T.Mesh(terrain(),material);mesh.name='京郊四时远山';scene.add(mesh);
 state.seasonTone.value.copy(tones[0]);
 return function update(season,precipitation,night,wet,dt){
  const blend=1-Math.exp(-dt*1.25);
  state.seasonTone.value.lerp(tones[season],blend);
  const cover=season===3?(precipitation==='雪'?1:.93):precipitation==='雪'?.72:0;
  state.snow.value=T.MathUtils.lerp(state.snow.value,cover,blend);state.wet.value=wet;state.night.value=night;
 };
}
