// Outdoor coordinates in world metres. The palace asset's courtyard gate faces local +X.
export const qingyangPlot={x:-120,z:85.7,halfWidth:32.9,halfDepth:22.8};
export const winePlot={x:-46.7,z:76.7,halfWidth:10,halfDepth:10};
export const formerWinePlot={x:25.35,z:65,halfWidth:10,halfDepth:10};
export const templeFairPlot={x:-131.5,z:133.25};

// Source coordinates are metres in the estate GLB. Its public gate now faces the western lane.
export const estatePlot={x:-50,z:134,scale:.85,halfWidth:14.5,halfDepth:12.1};
export function estateAt(u,v){return {x:estatePlot.x-v*estatePlot.scale,z:estatePlot.z+u*estatePlot.scale};}
export function estateLocal(x,z){return {u:(z-estatePlot.z)/estatePlot.scale,v:(estatePlot.x-x)/estatePlot.scale};}
export const bedroomPlots=[
 {name:'西一寝宫',model:'lane-house',x:-110.8,z:132.3,oldX:-40.04,oldZ:20.944},
 {name:'西二寝宫',model:'lane-house',x:-34.8,z:94.6,oldX:-16.9,oldZ:22.39},
 {name:'东一寝宫',model:'residence',x:24.8,z:69.0,oldX:16.9,oldZ:22.39},
 {name:'东二寝宫',model:'residence',x:44.3,z:69.0,oldX:40.04,oldZ:20.944}
];
export const fairStalls=[[-145,126.4],[-145,138.2],[-94.5,129],[-94.5,138]];
