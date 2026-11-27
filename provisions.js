export const foods = [
  {name:'包子', art:'bao', price:3, fill:18, detail:'揭笼时最香，松软的面皮裹着一团鲜馅。'},
  {name:'鸡腿', art:'chicken', price:7, fill:36, detail:'卤透后烤出一层焦香，最适合跑长镖前备上一只。'},
  {name:'烧饼', art:'bread', price:4, fill:24, detail:'炉壁烘出的芝麻饼，掰开时酥皮一层叠一层。'},
  {name:'桃子', art:'peach', price:3, fill:15, detail:'桃尖泛着胭脂色，果肉柔软，汁水清甜。'},
  {name:'苹果', art:'apple', price:2, fill:12, detail:'果皮红润，咬上一口清脆有声。'},
  {name:'梨', art:'pear', price:1, fill:6, detail:'一枚金黄的脆梨，赶路途中吃着清甜。'}
];
export const foodByName = new Map(foods.map(f=>[f.name,f]));
export const artUrl = key => 'assets/food-'+key+'128.webp';
const grace = 120, secondsPerPoint = 40;
export const fullReserve = grace+100*secondsPerPoint;
export function normalizeReserve(value){
  return Number.isFinite(value)?Math.max(0,Math.min(fullReserve,value)):fullReserve;
}
export function fullness(seconds){
  return Math.max(0, Math.ceil((seconds-grace)/secondsPerPoint));
}
export function condition(seconds){
  if(seconds<=grace)return Math.ceil(Math.max(seconds,0)/2);
  const h=(seconds-grace)/secondsPerPoint;
  if(h>=60)return 100;
  return Math.round(h>=40?90+(h-40)/2:60+.75*h);
}
export function effectiveness(seconds){return .5+condition(seconds)/200;}
export function replenish(seconds,food){
  return Math.min(fullReserve,Math.max(grace,seconds)+food.fill*secondsPerPoint);
}
export function collapse(state){
  const losses={};
  for(const [key,rate,cap] of [['cash',.10,12],['rep',.05,2],['xp',.05,5]]){
    losses[key]=Math.min(cap,Math.ceil(state[key]*rate));
    state[key]-=losses[key];
  }
  state.foodReserve=grace+40*secondsPerPoint;
  return losses;
}
