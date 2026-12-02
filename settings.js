const storageKey = 'jingcheng.preferences';
const defaults = {name: '', volume: 100, look: 150, labels: true, guideSize: 82, guideTransparency: 35, guideDensity: 100, guideEnabled: true};

function bounded(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function validated(value) {
  return {
    name: typeof value?.name === 'string' ? value.name.trim().slice(0, 12) : '',
    volume: bounded(value?.volume, 0, 100, defaults.volume),
    look: bounded(value?.look, 50, 200, defaults.look),
    guideSize: bounded(value?.guideSize, 50, 140, defaults.guideSize),
    guideTransparency: bounded(value?.guideTransparency, 0, 100, defaults.guideTransparency),
    guideDensity: bounded(value?.guideDensity, 50, 200, defaults.guideDensity),
    guideEnabled: typeof value?.guideEnabled === 'boolean' ? value.guideEnabled : defaults.guideEnabled,
    labels: typeof value?.labels === 'boolean' ? value.labels : defaults.labels
  };
}

let saved;
try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
export const preferences = validated(saved);
let skinName = '京城侠客';

export function displayHeroName(currentSkin = skinName) {
  skinName = currentSkin;
  const heading = document.getElementById('hero-name');
  heading.textContent = preferences.name || skinName;
  heading.title = heading.textContent;
}

export function setupPreferences(sound, clearMovement, toast) {
  const get = id => document.getElementById(id);
  const dialog = get('game-settings'), form = get('preferences-form');
  const name = get('setting-name'), volume = get('setting-volume');
  const look = get('setting-look'), labels = get('setting-labels');

  const size = get('guide-size'), transparency = get('guide-transparency');
  const density = get('guide-density'), guideToggle = get('guide-toggle');
  const sliders = [volume, look, size, transparency, density];
  const strip = get('guide-preview');
  for (let i = 0; i < 25; i++) {
    const icon = new Image();
    icon.alt = '';
    icon.src = 'assets/quest-swallow82.webp';
    strip.append(icon);
  }
  function preview() {
    strip.style.setProperty('--step', (42 * 100 / density.valueAsNumber) + 'px');
    strip.style.setProperty('--scale', size.valueAsNumber / 100);
    strip.style.setProperty('--ink', 1 - transparency.valueAsNumber / 100);
  }
  function persist(message) {
    try { localStorage.setItem(storageKey, JSON.stringify(preferences)); }
    catch { message += '（仅本次有效）'; }
    toast(message);
  }
  function showGuideState() {
    guideToggle.setAttribute('aria-pressed', String(preferences.guideEnabled));
    guideToggle.querySelector('span').textContent = preferences.guideEnabled ? '导视开' : '导视关';
  }
  guideToggle.onclick = () => {
    preferences.guideEnabled = !preferences.guideEnabled;
    showGuideState();
    persist(preferences.guideEnabled ? '任务地面导视已开启' : '任务地面导视已关闭');
  };
  showGuideState();
  function showPercent(input) {
    form.querySelector('output[for="' + input.id + '"]').value = input.value + '%';
  }

  function fill(values) {
    name.value = values.name;
    name.placeholder = skinName;
    volume.value = values.volume;
    look.value = values.look;
    labels.checked = values.labels;
    size.value = values.guideSize;
    transparency.value = values.guideTransparency;
    density.value = values.guideDensity;
    for (const slider of sliders) showPercent(slider);
    preview();
  }

  function apply() {
    displayHeroName();
    sound.setVolume(preferences.volume / 100);
    document.body.classList.toggle('hide-npc-labels', !preferences.labels);
  }

  window.addEventListener('title-preferences',({detail})=>{
    Object.assign(preferences,validated({...preferences,...detail}));
    if((get('sound-toggle').getAttribute('aria-pressed')==='true')!==detail.audio)get('sound-toggle').click();
    showGuideState();apply();
  });
  apply();
  get('open-settings').addEventListener('click', () => {
    clearMovement();
    fill(preferences);
    dialog.showModal();
  });
  dialog.addEventListener('close', clearMovement);
  for (const slider of sliders) {
    slider.addEventListener('input', () => { showPercent(slider); preview(); });
  }
  get('setting-defaults').addEventListener('click', () => fill(defaults));
  form.addEventListener('submit', event => {
    event.preventDefault();
    Object.assign(preferences, validated({
      guideEnabled: preferences.guideEnabled, guideDensity: density.valueAsNumber,
      guideSize: size.valueAsNumber, guideTransparency: transparency.valueAsNumber,
      name: name.value, volume: volume.valueAsNumber, look: look.valueAsNumber, labels: labels.checked
    }));
    apply();
    dialog.close();
    persist('设置已保存');
  });
}
