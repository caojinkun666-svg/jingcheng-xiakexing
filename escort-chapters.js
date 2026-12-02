export const escortOrders = [
  {
    id: 'play', name: '第一镖 · 戏箱过街', goods: '戏衣箱',
    from: '柳娘的裁缝铺', to: '戏台后台', start: 'playBill',
    nodes: ['playBill', 'playPack', 'playLane', 'playLanding', 'playStage', 'playCopy', 'playReceipt'],
    cargoStages: ['playLane', 'playLanding', 'playStage']
  },
  {
    id: 'seal', name: '第二镖 · 两本粮簿', goods: '封存的粮簿匣',
    from: '正阳门沈主簿处', to: '南郊递送点', start: 'sealBill',
    nodes: ['sealBill', 'sealStitch', 'sealWitness', 'sealGate', 'sealCounter', 'sealKeeper', 'sealReceipt'],
    cargoStages: ['sealStitch', 'sealWitness', 'sealGate', 'sealCounter', 'sealKeeper', 'sealReceipt']
  },
  {
    id: 'wage', name: '第三镖 · 六串脚钱', goods: '六封脚钱',
    from: '八角酒楼账房', to: '南郊陈五处', start: 'wageBill',
    nodes: ['wageBill', 'wageCount', 'wageYard', 'wageShop', 'wageTrust', 'wagePay', 'wageReceipt'],
    cargoStages: ['wageYard', 'wageShop', 'wageTrust', 'wagePay']
  }
];

const marked = (state, flag) => state.escortFlags?.includes(flag) === true;

export function addEscortChapters(beat, choice, go) {
  beat('playBill', 0, 'chief', '第一镖 · 戏箱过街', '进八角酒楼，上二楼找杜镖头接戏衣镖。',
    '杜镖头指指楼下。有人正拿筷子敲碗催开戏。「叶蓁托我请个稳当人。柳娘缝的靠旗装在箱里，折一根，台上就得少一员大将。这趟十六文，敢接么？」',
    go('接这趟镖，先去看怎么装箱', 'playPack'),
    ['台上的人怎么认我？', '「她认货，未必认你。出门前问清谁能开箱，到了就好说话。」']);

  beat('playPack', 0, 'merchant', '一根也不能折', '找裁缝铺柳娘封箱，选一条进戏台的路。',
    '柳娘把四面靠旗的竹杆插进箱槽，拿红线在封口绣了半朵梅：「另一半在叶蓁袖里。街口布棚矮，得有人卷棚；沿湖走宽些，可得把箱脚包严。」',
    [choice('走街口，请茶铺暂时卷起布棚', 'playLane', {escortFlag: 'play.street'}),
     choice('沿湖岸走，请船家借一块油布', 'playLanding', {escortFlag: 'play.lake'})]);

  beat('playLane', 0, 'waiter', '借半条街', '押箱到茶楼，找阿福给高出的靠旗让路。',
    '阿福踩上长凳，把遮阳布卷了半截。几个等戏的孩子顺手托住布边。「过吧！回头要是唱大将出阵，替我问问，最矮的那杆是谁背的？」',
    go('扶正旗杆，押到戏台', 'playStage'));

  beat('playLanding', 0, 'open-space-8', '借船不借水', '押箱到湖边，找船家黎舟包住箱脚。',
    '黎舟把船底的一块桐油布抽给你：「走岸上。船一晃，比走路还容易折旗。」他教你把布角朝外翻，等解绳时，积水就往地上落。',
    go('翻好布角，沿岸押到戏台', 'playStage'));

  beat('playStage', 0, 'open-space-18', '两半梅花', '押到戏台，由叶蓁验封收箱。',
    s => (marked(s, 'play.lake') ? '叶蓁解绳，布上的水珠果然落在箱外。' : '叶蓁数过四根竹杆，笑着抽出最短的一根：「这杆归我，我个子矮！」') +
      '她卷起戏袖，两半梅花恰好合拢。箱已交妥，她却从箱底揭下一张旧运票：「天，这上头记的是六袋米。谁拿废票给我垫的箱？」',
    [choice('请她把旧票原样收好，先回镖局交单', 'playReceipt', {escortFlag: 'play.held'}),
     choice('请她看着原票，我去值房留个副样', 'playCopy')]);

  beat('playCopy', 0, 'open-space-10', '纸边也有记性', '到天坛南阶旁找值日书吏郑槐，给戏箱底的旧运票留样。',
    '郑槐用薄纸拓下半个印子，在边上画好虫蛀的月牙缺口：「这两样一块儿对，将来才认得是哪一张。原票让戏班留着，垫箱的纸也有用处。」',
    [choice('带回留样，请镖头保管', 'playReceipt', {escortFlag: 'play.rubbing', item: '月牙票边拓样', reward: 4})]);

  beat('playReceipt', 0, 'chief', '第一张回单', '回八角酒楼二楼，向杜镖头交戏班回单。',
    s => (marked(s, 'play.rubbing') ? '镖头把拓样夹进镖簿，露出那道小月牙。' : '镖头记下了原票的去处：「东西在叶蓁手里，知道找谁就成。」') +
      '楼下正唱到大将出阵，第一声喝彩远远传来。' + (s.escortTour ? '「听，是你护住的四根旗。十六文，拿好。镖簿在桌上，要接的差事你自己挑。」' : '「听，是你护住的四根旗。十六文，拿好。灯会街有个叫阿梨的姑娘，正找人帮忙。」'),
    go('结清戏衣镖，去灯会街找阿梨', 'lamp0', 16, '戏班梅花回单'));

  beat('sealBill', 2, 'official', '第二镖 · 两本粮簿', '到正阳门找沈主簿，接下粮簿镖。',
    s => (s.route === 'cart' ? '沈主簿接过从米行追回的账页，把乔掌柜借出的那两袋米也记了进去。' : '沈主簿把粥棚的领粮数与私仓底账摆在一起，越看越皱眉。') +
      '「两份原账都要送到南郊。有人拿一张底票描过六回印，光给匣子上锁我睡不踏实。你想让谁帮你留一道凭据？」',
    [choice('请柳娘给匣口做一道能认出来的封缝', 'sealStitch', {escortFlag: 'seal.thread'}),
     choice('请郑槐给两本账做一张骑缝副单', 'sealWitness', {escortFlag: 'seal.paper'})]);

  beat('sealStitch', 2, 'merchant', '封口留一针', '带粮簿匣到裁缝铺，请柳娘缝双线封口。',
    '柳娘绕匣口缝了两道线，又故意漏过一针。「红线人人有，漏哪一针，只有收匣的人知道。我托戏班捎口信给陈五，你只管押匣走。」',
    go('带封匣到南门核验', 'sealGate'));

  beat('sealWitness', 2, 'open-space-10', '骑缝的半枚印', '带粮簿匣到天坛南阶旁找郑槐，给原账和副单做骑缝。',
    '郑槐把两纸并在一起盖印，交给你有字的半边，另一半请驿卒先带给陈五：「到了合着看。有人想换一页，两边的墨纹就接不上。」',
    go('揣好副单，押匣到南门', 'sealGate'));

  beat('sealGate', 2, 'south-right', '门簿缺了一个字', '押粮簿匣到南门，和右卫核对出门记录。',
    '右卫指着门簿：「前一车写的是六袋『粟』，这一栏只剩个『米』。我若落错了字，回头他们又会说是两车。你替我找个能担这字的人，省得拆匣。」',
    [choice('请值房查旧门簿的底联', 'sealCounter'),
     choice('请上一班左卫来认笔迹', 'sealKeeper'),
     choice('取出戏箱旧票的拓样，现场拼上缺口', 'sealReceipt',
       {requiresEscortFlag: 'play.rubbing', escortFlag: 'seal.match', skill: '智力', item: '合缝门票'})]);

  beat('sealCounter', 2, 'open-space-10', '被夹住的半行字', '押匣到天坛南阶旁找郑槐，核副联上的货名。',
    '郑槐拆开装订线，压在缝里的小字终于露出来，是「粟米」。他用小楷在副联写下全称：「少看这半个字，仓里就多出一辆根本没走过的车。」',
    [choice('把核过的字样带给收匣人', 'sealReceipt', {escortFlag: 'seal.checked', reward: 5})]);

  beat('sealKeeper', 2, 'south-left', '拇指上一点墨', '押匣找南门左卫，让他认当班时的简记。',
    '左卫伸出沾墨的拇指：「这笔是我的。那天陈五推车，我腾出一只手帮他扶袋子，少抄了个字。我亲自给右卫补上。」他在更簿上写下姓名。',
    [choice('收好守门人的具名证明，继续押送', 'sealReceipt', {escortFlag: 'seal.named', skill: '声望'})]);

  beat('sealReceipt', 2, 'south-resident-2', '押到手上的证据', '在南郊把粮簿匣当面交给脚夫陈五验收。',
    s => (marked(s, 'seal.thread') ? '陈五沿着红线一针一针摸，摸到空处，点点头：「叶姑娘捎来的话，正是第三针。」' : '陈五从鞋帮里掏出半张纸，两道印纹恰好接成一枚。') +
      '他把正本和副本分开收好。' + (s.escortTour ? '「这一份我收了，街坊想看就来找我。镖簿上这一趟，你可以写个清字了。」' : '「我替街坊看着这两本。那道官印是谁盖的，你可得听他自己讲。」'),
    go('取粮簿镖回单，去南郊见顾衡', 'minister', 26, '粮簿交割回单'));

  beat('wageBill', 3, 'chief', '第三镖 · 六串脚钱', '进八角酒楼，上二楼找杜镖头接脚钱镖。',
    s => (s.items?.includes('脚钱补发存根') ? '杜镖头看过补发存根，让人在每封钱上写清趟次。' : '杜镖头看着陈五举起的新收条，叫掌柜搬出一只钱匣。') +
      '「前头我们押的是戏衣、是账，这回该把人家挣的钱押回人家手里。六袋米，六份脚钱。谁抬的哪袋，就让谁来领。」',
    go('接脚钱镖，下楼和乔掌柜点封', 'wageCount'));

  beat('wageCount', 3, 'host', '第六封没写姓名', '在八角酒楼一楼找乔掌柜，点过六封工钱。',
    s => (marked(s, 'seal.match') ? '乔掌柜把合缝的门票放在钱匣底下，抬头朝你一笑：「你压根儿没开粮簿匣就把事办了。这回还得借你的眼力。」' : '掌柜把六封钱排成一行，每封系六枚铜钱。') +
      '「陈五跑了六趟，却托我空着最后一封。我一直当他是怕人追账。去问问，那名字还该不该写？」',
    go('收齐六封钱，押往南郊', 'wageYard'));

  beat('wageYard', 3, 'south-resident-2', '最后一袋谁抬的', '押脚钱到南郊，问陈五第六封该付给谁。',
    '陈五只拿五封：「末趟我扭了脚，车是我推去的，袋子是沈婆婆替我扛进棚的。那六文该给她。她不肯领，说账上不能写她名字。」他把第六封又放回你手里。',
    [choice('把钱押到粥棚，我听婆婆自己怎么说', 'wageShop'),
     choice('请书吏补登实际出力的人，写好再发', 'wageTrust')]);

  beat('wageShop', 3, 'south-resident-11', '六文怎么买姜', '把第六封押到南郊粥棚，当面问沈婆婆。',
    '婆婆接钱又放下：「救急的时候，我哪想过收工钱？要进我的名，我就拿这六文给明天的粥买块姜。受不受、怎么花，这回让我自己定。」她摘下围裙，叫邻居看锅，陪你一道去车场结清。',
    [choice('陪婆婆到车场，请她按自己的名字领', 'wagePay', {escortFlag: 'wage.ginger', skill: '声望'})]);

  beat('wageTrust', 3, 'open-space-10', '空白处添一行', '押着剩下的脚钱到天坛南阶旁找郑槐，给帮工补开名条。',
    '郑槐看了看狭窄的账格：「车主一行，帮工就不能有一行？」他在陈五名下另添一栏，趟次照旧，把最后一袋写给沈婆婆，打发伙计送去名条。',
    [choice('带着余下的脚钱，到车场等婆婆', 'wagePay', {escortFlag: 'wage.roll', skill: '智力', reward: 4})]);

  beat('wagePay', 3, 'south-resident-2', '账上终于是六份', '回到南郊车场，与陈五核齐六份脚钱。',
    s => marked(s, 'wage.ginger')
      ? '婆婆当面收下第六封，陈五也在自己的五封下面按印：「我还怕说出来给她添麻烦。明早我去喝她那碗姜粥，多给一个钱。」他把两张领条合在一起。'
      : '沈婆婆带着名条来车边，亲手领走了六文。陈五指着那多出来的一行，笑得合不拢嘴：「下次我家小子帮我推车，让他自己写名字。」他把两人的领条交给你。',
    go('收齐两张领条，回酒楼结镖', 'wageReceipt'));

  beat('wageReceipt', 3, 'host', '镖银之外', '回八角酒楼，在一楼找乔掌柜核销脚钱镖。',
    s => (marked(s, 'wage.ginger') ? '案上放着一小碟姜丝，沈婆婆专程捎来的。掌柜夹了一根，辣得直吸气，伸手却又夹了一根。' : '掌柜先看了新增的帮工栏，索性把明日的工单也照样重画了一遍。') +
      '他把镖钱数在你跟前。' + (s.escortTour ? '「这些年京城的镖走了多少趟我记不住，这一趟，那两个领钱的人可忘不了。」' : '「戏班知道你护得住东西，脚夫知道你护得住名字。楼上那张椅子空了好些年，今天有人提到你了。」'),
    go('领三十文镖钱，上楼议事', 'council', 30, '六封脚钱结镖单'));
}

