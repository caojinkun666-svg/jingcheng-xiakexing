import {foods,foodByName,artUrl,fullness} from './provisions.js?v=128';
const catalogue = new Map();
function item(name, art, kind, note, detail, source) {
  catalogue.set(name,{name,art,kind,note,detail,source});
}
item('赊宿木牌',0,'信物','八角酒楼记下的一夜房钱。','掌柜把这块木牌交给初来京城的你。那夜楼上留了一张床，账可以等天亮再算。','八角酒楼 · 乔掌柜');
item('破损花灯',1,'灯会','灯骨折了一截，灯皮还在。','阿梨想把它挂在街口，好让远行的父亲认得回家的路。修灯这件小事，就从这道断口开始。','灯会街 · 阿梨');
item('细竹篾',2,'材料','小禾捎进城的两片竹篾。','篾条顺着竹纹劈成，能弯出圆弧。小禾挑了有韧性的两片，正好接起花灯的断骨。','修灯途中 · 小禾');
item('修复灯骨',3,'灯会','断口扣着一枚小铁扣。','周铁匠照着竹篾的宽窄打了铁扣。骨架已经能撑住灯皮，还差一条收边的绸。','铁匠铺 · 周铁匠');
item('红绸花灯',4,'灯会','灯边缀着柳娘绣的小花。','柳娘从给女儿裁衣余下的红绸里剪了一条，沿灯边细细缝上。举到亮处，针脚一圈都很匀。','裁缝铺 · 柳娘');
item('灯会凭帖',5,'文书','准许灯会期间通行的凭帖。','沈主簿登记用火后交来的帖子。带灯去巡守处报名时，出示的就是这一张。','正阳门 · 沈主簿');
item('信使口信',6,'线索','南门有一封从北边捎来的信。','赵校尉记得陆行舟带回了一封家书。记住这条消息，就能循着信使找到收信的小姑娘。','南城 · 赵校尉');
item('远方家书',7,'书信','阿梨父亲从远方寄回的信。','陆行舟一路把信带到南门。信里只有几句家常话：“勿念，春暖即归。记得替爹点一盏灯。”','南门 · 陆行舟');
item('京城人情 · 完成',8,'纪念','为阿梨点亮花灯的纪念。','竹篾、铁扣、绸边和家书，出自不同街坊的手。灯亮起来时，你也在京城认得了这些人。','灯会街 · 灯火归京');
item('油纸铁销',9,'镖货','油纸里裹着修车轴用的铁销。','这是周铁匠托付的第一趟短镖。拆开油纸，里头的铁销正等着装到陈五那辆运米车上。','铁匠铺 · 周铁匠');
item('六袋米的收条',10,'账证','收条背面画着六道杠。','陈五卸一袋米，孩子就替他画一道。这六道杠关系到脚夫一个月的工钱。','南郊 · 陈五');
item('核过的旧账',11,'账证','已经与六道杠核对过的仓账。','你和掌柜逐项对了袋数和卸货的日子。账上的缺口从此有了可以追查的来处。','八角酒楼 · 查验仓账');
item('掌柜的证词',12,'账证','乔掌柜辨认卸粮手印的证词。','掌柜认的是当日按印的人。把这份证词和纸上的袋数放在一起，旧账就多了一个旁证。','八角酒楼 · 查验手印');
item('赈粮单',13,'文书','押送救急粮食的交割单。','粥棚等着下米。乔掌柜嘱咐，车数和袋数都要亲眼看过，才能在回执上签字。','八角酒楼 · 赈粮差事');
item('粥棚领粮簿',14,'账证','粥棚实际收到粮食的记录。','沈婆婆等到这车米，终于能把粥煮稠一些。这本簿子记的是到了锅边的粮。','南郊粥棚 · 沈婆婆');
item('私仓底账',15,'账证','藏在空米袋里的私仓账页。','赈粮车转进了私仓。袋底留下的账页把车辙和收米的人连了起来。','赈粮案 · 追查粮车');
item('酒楼借粮凭据',16,'账证','掌柜开自家米仓垫粮的凭据。','你追车时，乔掌柜拆了自家仓锁，把米先借给粥棚。纸上记着这笔应当归还的粮。','八角酒楼 · 乔掌柜');
item('认错呈文',17,'文书','顾衡把自己的名字写在第一行。','奏报声称粮已发足，盖的正是顾衡的印。他写下这份呈文，请陈五看过，再一同查清真账。','南郊 · 顾衡');
item('原始底册',18,'账证','陈五一直贴身保存的底册。','看到顾衡愿意认错，陈五才把底册拿出来。这次按在纸上的，是他自己的手印。','南郊 · 陈五');
item('入宫交割凭记',19,'文书','殿前交出底册后留下的凭记。','宿卫只许赈务使入宫。你在阶下把底册交给顾衡，自己回南门等放粮的消息。','含元殿前 · 宫门宿卫');
item('放粮新收条',20,'账证','第一辆粮车出城时留下的新联。','这回陈五坐在车辕上，一袋一袋点给街坊听。收条上的数，是他自己数出来的。','南门 · 放粮交割');
item('双门车号拓记',21,'拓记','两道门簿上同一辆车的记号。','纸上留着相同的缺角。车先后过了两道门，中途断轴，进门与到仓原本就是两个时辰。','南门 · 核验门簿');
item('带锤痕的修车单',22,'账证','陈五认下的修车单。','车夫记得先响的是远鼓，后响的是铁锤。两回声音之间的工夫，正是那辆米车耽搁的时辰。','南郊 · 询问陈五');
item('脚钱补发存根',23,'账证','为误点粮车补发工钱的底联。','核清缘由之后，等车、修车和守粮的工夫终于有了去处。存根留在这里，日后还能复查。','八角酒楼 · 核清脚钱');
item('盟主信物',24,'信物','京畿镖局交到你手里的信物。','楼上议事时，脚夫和镖头们推你领头。往后遇到急镖，这件信物代表着大家托付的分量。','八角酒楼二楼 · 杜镖头');
item('小院房契',25,'契书','东北宅院的房契。','一百二十文办下这间小院。从此再晚进城，也有一扇属于自己的门可叩。','八角酒楼 · 置办宅院');
item('阿梨的兔儿灯',26,'灯会','阿梨特意为你搬家摘下的旧灯。','红绸有些旧了，灯骨上的小铁扣还在。阿梨把它交给你，这回由你领她回家。','灯会街 · 阿梨');
item('京城有家',27,'纪念','挂在自家门旁的一盏灯。','旧灯挂上竹钩，院外又传来询问明早镖程的声音。你推门应声，京城的日子还长。','东北宅院 · 归家');
item('手印拓片',28,'拓记','从旧墨迹里辨出的手印拓片。','凭先前查访问来的经验，你对出旧墨，留下一张可供比照的拓片。','八角酒楼 · 辨认旧墨');
item('戏班折子',29,'戏文','叶蓁唱过的《夜渡》折子。','台上的船在摇，岸边的灯却没动。你听出了唱词里的机锋，叶蓁便把折子赠给了你。','戏台 · 叶蓁');
item('市集吃食',30,'吃食','在街边摊上买的一份热食。','赶集路上花三文钱买来的小吃，还带着摊头的热气。同样的吃食会一起收在这一格。','街市 · 商贩');
for(const f of foods)item(f.name,f.art,'吃食','食用可恢复 '+f.fill+' 点饱食度。',f.detail+' 食用可恢复 '+f.fill+' 点饱食度。','京城市肆 · '+f.price+' 文');
item('月牙票边拓样',21,'镖证','旧运票边缘的缺口和半枚印记。','戏箱底下垫着一张运过六袋米的旧票。郑槐把虫蛀的月牙缺口连同半枚旧印拓在薄纸上，到南门时能与门簿当面比照。','戏衣镖 · 值房留样');
item('戏班梅花回单',4,'镖单','戏班签收四根靠旗的第一张回单。','叶蓁将衣袖与箱口的两半梅花对齐后开箱，四根旗杆完好。杜镖头在回单背面记下十六文镖钱。','戏衣镖 · 戏台交割');
item('合缝门票',21,'镖证','两道月牙缺口，拼回同一趟运粮的记录。','南门右卫把先前拓下的旧票拿到门簿旁边。缺口接得上，粮簿匣便能原封送出城。','粮簿镖 · 南门验封');
item('粮簿交割回单',14,'镖单','陈五亲自验过粮簿封匣的回单。','两本粮簿一路有人看守。陈五核对封记才收匣，此后粮食到了哪里、账由谁保管，都有人可以作证。','粮簿镖 · 南郊交割');
item('六封脚钱结镖单',23,'镖单','六份脚钱都有了领钱人的姓名。','陈五领了五封，最后一封归抬米进棚的沈婆婆。两张领条归在同一份结镖单里。','脚钱镖 · 酒楼核销');
item('钱袋',31,'钱财','随身携带的铜钱。','替街坊办差、跑镖挣来的钱都记在这里。逛市集买吃食、找掌柜置办小院，用的也是这串铜钱。','随身携带');

const byId = id => document.getElementById(id);
const panel = byId('pack'), grid = byId('story-pack'), tip = byId('pack-tip');
const label = new Intl.NumberFormat('zh-CN');
let selected = null, entries = new Map();
function picture(el, art) {
  if(typeof art==='string'){
    el.style.backgroundImage='url("'+artUrl(art)+'")';
    el.style.backgroundPosition='center';el.style.backgroundSize='contain';return;
  }
  el.style.backgroundImage='';el.style.backgroundSize='';
  el.style.backgroundPosition = (art%6)*20+'% '+Math.floor(art/6)*20+'%';
}
function describe(name) {
  return catalogue.get(name) || {name,art:32,kind:'随身物',note:'收在行囊中的'+name+'。',detail:'这件物品已经记入你的随身清单。',source:'随身收藏'};
}
let foodActions;
export function bindFoodActions(actions){
  foodActions=actions;
  byId('eat-food').onclick=()=>foodActions.eat(selected);
}
export function refreshServing(){
  const food=foodByName.get(selected),button=byId('eat-food');
  button.hidden=!food||!foodActions;
  if(button.hidden)return;
  const gain=Math.min(food.fill,100-fullness(foodActions.reserve()));
  button.disabled=gain<=0;
  button.textContent=gain?'食用 · 饱食 +'+gain:'已吃饱';
}
function select(name,scroll=false) {
  selected=name;
  const it=describe(name);
  refreshServing();
  picture(byId('pack-art'),it.art);
  byId('pack-kind').textContent=it.kind;
  byId('pack-item-name').textContent=name;
  byId('pack-detail').textContent=it.detail;
  byId('pack-source').textContent=it.source;
  byId('pack-quantity').textContent=label.format(entries.get(name))+(name==='钱袋'?' 文':' 件');
  for(const b of grid.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.item===name));
  if(scroll&&matchMedia('(max-width:580px)').matches)byId('pack-sheet').scrollIntoView({block:'nearest'});
}
function hideTip(){tip.hidden=true;}
function hint(button) {
  const r=button.getBoundingClientRect();
  tip.textContent=describe(button.dataset.item).note;tip.hidden=false;
  const t=tip.getBoundingClientRect();
  tip.style.left=Math.max(6,Math.min(innerWidth-t.width-6,r.left+r.width/2-t.width/2))+'px';
  tip.style.top=(r.top>=t.height+9?r.top-t.height-6:r.bottom+6)+'px';
}
grid.addEventListener('pointerover',e=>{const b=e.target.closest('button');if(b&&e.pointerType!=='touch')hint(b);});
grid.addEventListener('pointerout',e=>{if(!e.target.closest('button')?.contains(e.relatedTarget))hideTip();});
grid.addEventListener('focusin',e=>{if(e.target.matches('button:focus-visible'))hint(e.target);});
grid.addEventListener('focusout',hideTip);
grid.addEventListener('scroll',hideTip);
panel.addEventListener('scroll',hideTip,true);
panel.addEventListener('close',hideTip);
grid.addEventListener('click',e=>{const b=e.target.closest('button');if(b){hideTip();select(b.dataset.item,true);}});
export function renderInventory(items,cash) {
  entries=new Map([['钱袋',cash]]);
  for(const name of items)entries.set(name,(entries.get(name)||0)+1);
  byId('pack-count').textContent=(entries.size-1)+' 种物品';
  grid.replaceChildren();
  for(const [name,count] of entries){
    const it=describe(name),li=document.createElement('li'),button=document.createElement('button');
    const art=document.createElement('span'),caption=document.createElement('span');
    button.type='button';button.dataset.item=name;button.setAttribute('aria-description',it.note);button.setAttribute('aria-controls','pack-sheet');
    art.className='pack-thumb';picture(art,it.art);caption.textContent=name;button.append(art,caption);
    if(name!=='钱袋'&&count>1){const qty=document.createElement('small');qty.textContent='×'+count;button.append(qty);}
    li.append(button);grid.append(li);
  }
  hideTip();select(entries.has(selected)?selected:(items[0]||'钱袋'));
}

