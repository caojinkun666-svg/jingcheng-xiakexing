(() => {
 const root = document.documentElement;
 const selector = '#fullscreen, #cover-fullscreen';
 let busy = false;
 let inPage = false;
 let lastNativeExit = -Infinity;

 function refresh() {
  const active = Boolean(document.fullscreenElement) || inPage;
  root.classList.toggle('immersive', active);
  for (const button of document.querySelectorAll(selector)) {
   const label = inPage ? '退出沉浸模式' : active ? '退出全屏' : '进入全屏';
   button.querySelector('span').textContent = !active && button.id === 'fullscreen' ? '全屏' : label;
   button.title = label;
   button.setAttribute('aria-label', label);
   button.setAttribute('aria-pressed', String(active));
   button.querySelector('path').setAttribute('d', active ? 'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5' : 'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5');
  }
 }
 async function toggle(button) {
  if (busy) return;
  const note = document.querySelector('#cover-fullscreen-note');
  if (note) note.textContent = '';
  busy = true;
  try {
   if (document.fullscreenElement) await document.exitFullscreen();
   else if (inPage) inPage = false;
   else await root.requestFullscreen();
  } catch {
   if (button.id === 'cover-fullscreen') {
    if (note) note.textContent = '当前窗口无法切换全屏，可在独立浏览器中打开游戏。';
   } else if (!document.fullscreenElement) inPage = true;
  } finally {
   busy = false;
   refresh();
  }
 }
 document.addEventListener('click', event => {
  const button = event.target.closest?.(selector);
  if (button) toggle(button);
 });
 document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) lastNativeExit = performance.now();
  refresh();
 });
 function exitCoverFullscreen(event) {
  const button = document.querySelector('#opening[open] #cover-fullscreen');
  if (!button) return;
  if (document.fullscreenElement || inPage) {
   event.preventDefault();
   event.stopImmediatePropagation();
   toggle(button);
  } else if (performance.now() - lastNativeExit < 200) {
   event.preventDefault();
   event.stopImmediatePropagation();
  }
 }
 // Some browsers deliver Escape to the modal as a cancel event.
 document.addEventListener('cancel', event => {
  if (event.target.id === 'opening') exitCoverFullscreen(event);
 }, true);
 window.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (document.querySelector('#opening[open]')) exitCoverFullscreen(event);
  else if (inPage && !document.querySelector('dialog[open]')) {
   inPage = false;
   refresh();
  }
 }, true);
 document.addEventListener('DOMContentLoaded', refresh);
 refresh();
})();