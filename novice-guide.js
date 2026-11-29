const storageKey = 'jingcheng.novice.v1';

const lessons = [
  {id:'move', title:'先走两步', text:'用 W、A、S、D 在街上走几步。移动鼠标可以环视，按住 Ctrl 可以点界面。'},
  {id:'map', title:'在舆图上认路', text:'按 M 或点左下角「舆图」，找到南门的黄色任务标记。看好方向后，再按 M 回到街上。'},
  {id:'gate', title:'向南门左卫递文牒', text:'走近守门军士「南门左卫」，按 F 交谈。选一句答复，例如「眼下还没有。想先找份活。」'},
  {id:'inn', title:'去八角酒楼投宿', text:'在舆图上找到八角酒楼，走过正门进屋。在一楼门内找乔掌柜，按 F 交谈，再选「搁下行李，上二楼找杜镖头」。'},
  {id:'chief', title:'接下戏衣镖', text:'上八角酒楼二楼，走近杜镖头按 F。选择「接这趟镖，先去看怎么装箱」。'}
];
const paused = {id:'paused', title:'继续你的主线', text:'你暂缓了主线。想继续时，打开「翻开游记」，点「继续主线」。'};
const done = {id:'done', title:'戏衣镖已经接下', text:'接下来找裁缝铺的柳娘封箱。要找下一位委托人，可查右侧任务栏与舆图。'};

function loadProgress(){
  try {
    const value = JSON.parse(localStorage.getItem(storageKey));
    if (value && ['active','complete','skipped'].includes(value.status)) {
      return {status:value.status, walked:value.walked === true, mapped:value.mapped === true};
    }
  } catch {}
  return null;
}

export function setupNoviceGuide(){
  const help = document.getElementById('play-help');
  const summary = document.getElementById('play-help-toggle');
  const summaryText = summary.querySelector('span');
  const originalTitle = summaryText.textContent;
  const originalBody = document.getElementById('play-help-body');
  const settings = document.getElementById('game-settings');
  const map = document.getElementById('map');
  const card = document.createElement('section');
  card.id = 'novice-guide';
  card.hidden = true;
  card.setAttribute('aria-label','进城指引');
  card.innerHTML = `<div class="novice-current" aria-live="polite" aria-atomic="true">
    <div class="novice-progress"><span class="novice-track" aria-hidden="true"><i></i></span><span class="novice-count"></span></div>
    <h2></h2><p></p></div><div class="novice-actions"><button type="button" id="novice-skip">跳过指引</button><button type="button" id="novice-next" hidden>下一步</button></div>`;
  originalBody.before(card);
  const replay = document.createElement('button');
  replay.id = 'novice-replay';
  replay.type = 'button';
  replay.textContent = '重看新手指引';
  replay.disabled = true;
  const handout = document.createElement('a');
  handout.href = 'novice-quickstart.pdf';
  handout.download = '京城侠客行-新手指引.pdf';
  handout.textContent = '一页图文指引（PDF）';
  const guideTools = document.createElement('div');
  guideTools.className = 'novice-setting-tools';
  guideTools.append(replay,handout);
  settings.querySelector('.settings-actions').before(guideTools);

  const skip = card.querySelector('#novice-skip');
  const next = card.querySelector('#novice-next');
  const count = card.querySelector('.novice-count');
  const bar = card.querySelector('.novice-track i');
  const title = card.querySelector('h2');
  const body = card.querySelector('p');
  let record = loadProgress();
  let node = null;
  let isPaused = false;
  let reviewIndex = null;
  let distance = 0;
  let congrats = false;
  let dismissal = 0;

  function save(status){
    record.status = status;
    try {localStorage.setItem(storageKey,JSON.stringify(record));} catch {}
  }

  function current(){
    if (reviewIndex !== null) return lessons[reviewIndex];
    if (congrats) return done;
    if (record?.status !== 'active' || !node) return null;
    if (isPaused) return paused;
    if (node === 'inn') return lessons[3];
    if (node === 'playBill') return lessons[4];
    if (node !== 'gate') return null;
    if (!record.walked) return lessons[0];
    return record.mapped ? lessons[2] : lessons[1];
  }

  function render(){
    const lesson = current(), id = lesson?.id || '';
    const review = reviewIndex !== null;
    const mode = review ? 'review' : 'play';
    if (card.dataset.step === id && card.dataset.mode === mode) return;
    card.dataset.step = id;
    card.dataset.mode = mode;
    help.classList.toggle('novice-active',Boolean(lesson));
    help.classList.toggle('novice-map-step',!review && id === 'map');
    summaryText.textContent = lesson ? (review ? '重温新手指引' : '新手指引') : originalTitle;
    card.hidden = !lesson;
    originalBody.hidden = Boolean(lesson);
    summary.setAttribute('aria-controls',lesson ? card.id : originalBody.id);
    if (!lesson) return;
    const index = lessons.indexOf(lesson);
    const amount = index >= 0 ? index+1 : id === 'done' ? lessons.length : 0;
    count.textContent = amount ? amount+' / '+lessons.length : '已暂缓';
    bar.style.width = (100 * amount / lessons.length)+'%';
    title.textContent = lesson.title;
    body.textContent = lesson.text;
    skip.hidden = id === 'done';
    skip.textContent = review ? '结束回看' : '跳过指引';
    next.hidden = !review && id !== 'done';
    next.textContent = id === 'done' || (review && index === lessons.length-1) ? '完成' : '下一步';
  }

  function dismiss(){
    clearTimeout(dismissal);
    if (reviewIndex === null && record.status === 'active') save('skipped');
    reviewIndex = null;
    congrats = false;
    render();
    summary.focus({preventScroll:true});
  }
  skip.addEventListener('click',dismiss);
  next.addEventListener('click',()=>{
    if (reviewIndex === null || reviewIndex === lessons.length-1) {dismiss();return;}
    reviewIndex++;
    render();
  });
  // Let the browser activate the focused button without also jumping or issuing a game command.
  card.addEventListener('keydown',event=>{
    if (event.target.closest('button') && [' ','Enter'].includes(event.key)) event.stopPropagation();
  });

  replay.addEventListener('click',()=>{
    clearTimeout(dismissal);
    congrats = false;
    distance = 0;
    if (node === 'gate') {
      reviewIndex = null;
      record = {status:'active',walked:false,mapped:false};
      save('active');
    } else {
      // Revisit completed instructions without rewinding the player's campaign.
      reviewIndex = 0;
    }
    render();
    settings.close();
    help.open = true;
    summary.focus({preventScroll:true});
  });

  // Observing the map itself covers the keyboard shortcut, minimap, HUD and quest links.
  const mapObserver = new MutationObserver(()=>{
    if (!map.open || record?.status !== 'active' || reviewIndex !== null || record.mapped) return;
    record.mapped = true;
    save('active');
    render();
  });
  mapObserver.observe(map,{attributes:true,attributeFilter:['open']});

  function syncStory(state){
    const oldNode = node;
    if (node === state.node && isPaused === Boolean(state.mainPaused)) return;
    node = state.node;
    isPaused = Boolean(state.mainPaused);
    if (!record) {
      record = {status:'active',walked:false,mapped:false};
      save(node === 'gate' && !isPaused ? 'active' : 'skipped');
    }
    replay.disabled = false;
    if (record.status === 'active' && !['gate','inn','playBill'].includes(node)) {
      save('complete');
      if (oldNode === 'playBill' && node === 'playPack' && reviewIndex === null) {
        congrats = true;
        dismissal = setTimeout(()=>{congrats=false;render();},10500);
      }
    }
    render();
  }
  function walk(dx,dz){
    if (card.dataset.step !== 'move' || reviewIndex !== null) return;
    distance += Math.hypot(dx,dz);
    if (distance < 1.25) return;
    record.walked = true;
    save('active');
    render();
  }
  return {syncStory,walk};
}
