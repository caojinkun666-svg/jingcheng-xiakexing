// Dialogue shared by the keyboard and voice-input paths.
const work={
 guard:['我值这一班门。马进城得收缰，行人留中道。','换岗要等下一通鼓。您有什么事，趁这会儿问吧。'],
 trade:['我得先理货，再把今儿的账记清。您来得正巧。','赶早市看成色，收晚市看价钱。这可是我的经验。'],
 art:['台上唱一句，台下得练上几百回。听见那一下板了吗？','我最喜欢散戏前那一小段，满场都静下来听。'],
 child:['我刚数过街口的灯笼！风一吹，又要从头数啦。','你走慢一点，我带你去看街上最热闹的地方。'],
 civil:['我正在核对今日的簿子。墨还没干，得轻轻翻。','记事先写日子，再写人名。隔得再久也找得着。'],
 craft:['活儿要做得久用，得先把手头这道工序做好。','师傅常说，手慢不要紧，眼里得有个准头。'],
 town:['我正要往街上走一趟。你也来赶集？','忙里偷闲，沿街听听人说话，也是一桩乐事。']
};
export function occupation(n){
 const label=n.role+n.name+(n.url||n.model||'');
 if(/卫|军|巡|兵|校尉|guard|镖头/.test(label))return 'guard';
 if(/童|孩子|小姑娘/.test(n.name+n.role)||(n.url==='girl'&&n.height<1.48))return 'child';
 if(/戏|伶|演员/.test(label))return 'art';
 if(/铺|摊|掌柜|商|茶|绣娘/.test(label))return 'trade';
 if(/书|簿|官|使|账/.test(label))return 'civil';
 if(/匠|作|手艺|学徒/.test(label))return 'craft';
 return 'town';
}
export function seedOf(id){let h=2166136261;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
export function spokenText(body){
 const quotes=Array.from(body.matchAll(/「([^」]+)」/g),m=>m[1]);return quotes.length?quotes.join(' '):body;
}
export function replyTo(n,text,state,turn,objective){
 const group=occupation(n),i=(seedOf(n.id)+turn)%2;
 if(/正阳门|箭楼|瓮城/.test(text))return group==='guard'?'站班得分清两处：明清北京正阳门，北面城楼，南面箭楼。旧时两楼之间还围着瓮城。':'听说过「前门」吧？说的就是北京正阳门。城楼和箭楼是两座，想弄清过门的旧规矩，找南门左卫。';
 if(/钟鼓楼|鼓楼|钟楼|报时/.test(text))return group==='civil'?'北京中轴线北端是钟鼓楼。旧京全城听它们报时。你看值簿上这一栏，记的就是更次。':'要论旧京哪处声音传得远，得说中轴线北端的钟鼓楼。市集再闹，人也要听时报。';
 if(/太和殿|螭首|石龙|台基/.test(text))return group==='craft'?'太和殿下有三层汉白玉台基。栏下石龙嘴是出水口，雕得再漂亮，也得让水走得通。':'太和殿栏下的石龙逢大雨会吐水。修桥的周石对这种石活最上心，你去问他。';
 if(/名字|称呼|贵姓|是谁|你叫/.test(text))return '街坊都叫我'+n.name+'。';
 if(/任务|差事|线索|下一步|正事/.test(text))return objective||'眼下没有急事。你要是肯帮忙，可以问问街坊。';
 if(/吃|茶|饿|酒|客栈|住店/.test(text))return '要坐下来歇脚就去八角酒楼。一楼找乔掌柜，茶水和饭食都能问他。';
 if(/路|方向|怎么走|在哪|迷路|地图/.test(text))return '打开舆图能看街名。接了差事，再认脚下的飞燕纹，它会领你过街。';
 if(/多谢|谢谢|告辞|再见/.test(text))return '好说，路上慢走。';
 if(/你好|您好|在吗|早安|晚上好|打招呼/.test(text))return work[group][i];
 if(/名字|称呼|是谁|做什么|当差|干什么|生意|工作|聊聊|手艺/.test(text))return n.line||work[group][i];
 if(/城门|站岗|换班/.test(text))return work.guard[i];
 if(/灯会|花灯|热闹|灯市/.test(text))return '灯市点灯的时候最好看。街上若遇见提花灯的小姑娘，问问她的灯修好了没有。';
 if(/天色|天气|下雨|下雪/.test(text))return '看天要看远山。山腰一团雾起，出门可得带把伞。';
 return i?'这事我知道得不多。你是想打听路，还是问我平日做什么？':'你说的我没听明白。问路、问活计，或是打听灯市，我都能聊两句。';
}
