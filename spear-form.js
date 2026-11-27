// 回风穿云 · reference choreography, seconds from the start of the clip.
export const formDuration=7.36;
const grip={
 ready:[.12,-.53,.30, .33,-.43,.69],
 gather:[.15,-.46,.16, .58,-.18,.53],
 diagonal:[.11,-.47,.18, .27,.41,.67],
 low:[-.15,-.37,.55, .46,-.31,.84],
 overhead:[.14,.68,.35, .47,.72,.37],
 wheel:[.12,.48,.35, .04,-.23,.80],
 lift:[.25,.17,.31, .43,.60,.52],
 drive:[-.19,-.31,.55, .46,-.26,.84],
 finish:[-.05,-.38,.55, .48,-.39,.82]
};
// Wrist locations in fractions of each skin's measured arm length.
export const spearGrips=[
 [0,'ready'],[.26,'lift'],[.49,'gather'],[.79,'diagonal'],[1.05,'diagonal'],
 [1.32,'overhead'],[1.56,'wheel'],[1.78,'gather'],[2.03,'low'],
 [2.32,'overhead'],[2.56,'gather'],[2.82,'drive'],[3.06,'lift'],
 [3.31,'overhead'],[3.55,'gather'],[3.89,'low'],[4.06,'drive'],
 [4.30,'overhead'],[4.53,'drive'],[4.65,'low'],[4.96,'lift'],
 [5.22,'overhead'],[5.50,'wheel'],[5.70,'gather'],[5.91,'finish'],
 [6.38,'finish'],[6.73,'low'],[7.06,'gather'],[formDuration,'ready']
].map(([time,name])=>[time,...grip[name]]);

// drop, local forward shift, lift, chest yaw, forward lean
export const stancePoses=[
 [0,0,0,0,0,0],[.24,.07,-.04,0,.27,-.10],[.48,.17,.02,0,.06,.13],
 [.80,.44,.16,0,-.30,.34],[1.08,.40,.15,0,-.23,.24],
 [1.28,.12,.045,.13,.22,-.15],[1.48,.035,.03,.58,.28,-.13],
 [1.72,.17,.06,.25,-.19,.16],[1.97,.41,.17,0,-.25,.36],
 [2.31,.12,.01,0,.23,-.16],[2.55,.22,.025,0,.16,.14],[2.83,.41,.19,0,-.24,.38],
 [3.11,.20,.045,0,.17,-.06],[3.32,.28,.03,0,.23,-.12],[3.58,.27,.08,0,.04,.17],
 [3.91,.39,.19,0,-.26,.35],[4.10,.22,.13,.13,-.04,.18],
 [4.27,.055,.12,.32,.16,-.14],[4.52,.30,.17,.03,-.20,.27],[4.67,.37,.16,0,-.23,.32],
 [4.93,.17,-.015,.02,.18,-.16],[5.24,.035,.04,.72,.28,-.24],
 [5.48,.07,.05,.68,-.25,.12],[5.69,.16,.11,.20,.01,.21],
 [5.92,.47,.21,0,-.28,.36],[6.16,.415,.19,0,-.24,.27],
 [6.61,.40,.18,0,-.18,.24],[6.95,.21,.075,0,-.08,.10],[formDuration,0,0,0,0,0]
];
// Left and right foot: stride and clearance above the standing ankle.
export const footwork=[
 [0,0,0,0,0],[.27,.08,.10,-.03,0],[.75,.34,0,-.22,0],
 [1.09,.34,0,-.22,0],[1.42,.14,.17,-.22,.34],[1.69,.075,.20,-.07,.14],
 [1.99,.30,0,-.22,0],[2.33,.25,0,-.12,.08],[2.58,.25,0,-.16,0],[2.84,.35,0,-.24,0],
 [3.29,.23,.055,-.12,0],[3.65,.26,0,-.17,0],[3.91,.36,0,-.19,0],
 [4.25,.24,.14,-.19,.24],[4.63,.34,0,-.23,0],[4.91,.18,0,-.12,.09],
 [5.27,.16,.33,-.18,.29],[5.51,.05,.21,-.23,.34],[5.92,.37,0,-.23,0],
 [6.71,.37,0,-.23,0],[6.98,.21,.08,-.18,0],[7.15,.04,0,-.08,.06],[formDuration,0,0,0,0]
];
// Relative facing; the final airborne half-turn lands facing back along the route.
export const facingTrack=[
 [0,0],[.27,-.57],[.55,-.21],[.8,0],[1.09,.07],[1.28,.48],
 [1.50,3.00],[1.76,5.87],[1.98,6.28],[2.30,6.51],[2.83,6.28],
 [3.32,6.60],[3.91,6.28],[4.30,6.64],[4.64,6.28],
 [4.96,6.47],[5.28,7.36],[5.57,8.91],[5.88,9.425],[formDuration,9.425]
];
export const beats=[[.55,.92],[1.77,2.13],[2.58,2.92],[3.57,4.00],[4.36,4.67],[5.71,6.10]];


// Cumulative travel in metres along the opening line; the finisher lands back along it.
export const travelTrack=[[0,0],[.26,0],[.79,.30],[1.10,.30],[1.73,.82],[1.98,.91],
 [2.45,.91],[2.83,1.16],[3.38,1.16],[3.94,1.55],[4.52,2.13],[4.86,2.13],
 [5.35,2.45],[5.66,2.48],[5.94,2.19],[formDuration,2.19]];
// Shape-preserving cubic tangents carry velocity through a key when motion continues
// in the same direction. At a reversal the corresponding component settles naturally.
export function motionTrack(keys){
 const slopes=keys.map((key,i)=>key.slice(1).map((value,j)=>{
  if(i===0||i===keys.length-1)return 0;
  const prev=keys[i-1],next=keys[i+1],before=key[0]-prev[0],after=next[0]-key[0];
  const a=(value-prev[j+1])/before,b=(next[j+1]-value)/after;
  if(a*b<=0)return 0;
  const w1=2*after+before,w2=after+2*before;
  return (w1+w2)/(w1/a+w2/b);
 }));
 return time=>{
  let i=0;while(i<keys.length-2&&time>keys[i+1][0])i++;
  const a=keys[i],b=keys[i+1],dt=b[0]-a[0],u=Math.max(0,Math.min(1,(time-a[0])/dt));
  const v=1-u;
  return a.slice(1).map((value,j)=>v*v*((1+2*u)*value+u*dt*slopes[i][j])+
   u*u*((3-2*u)*b[j+1]-v*dt*slopes[i+1][j]));
 };
}
