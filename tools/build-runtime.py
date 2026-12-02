"""Build the browser entry with esbuild 0.25.12. Run from the game directory."""
import argparse
import hashlib
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

MODULE = re.compile(r"""((?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["'](?:\./|\.\./)[^"']+?\.js)\?v=\d+(?=["'])""")
ENTRY = re.compile(r'<link id="game-runtime"[^>]*>')
BOOT = """<script type="module" id="start-game">
const runtime = document.getElementById('game-runtime');
function notify(type, detail) {
  window.dispatchEvent(new CustomEvent(type, {detail}));
}
async function download() {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) {
      notify('opening-progress', {value: 1, label: '正在重试下载游戏程序', note: '第 ' + attempt + ' 次重试，共可重试 2 次'});
      await new Promise(resolve => setTimeout(resolve, attempt * 500));
    }
    try {
      const response = await fetch(runtime.href, {cache: attempt ? 'reload' : 'default'});
      if (!response.ok) throw new Error('服务器返回 HTTP ' + response.status);
      const expected = Number(runtime.dataset.bytes), chunks = [];
      let received = 0;
      if (response.body) {
        const reader = response.body.getReader();
        let lastUpdate = -Infinity;
        while (true) {
          const {done, value} = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.byteLength;
          if (performance.now() - lastUpdate > 120 || received === expected) {
            lastUpdate = performance.now();
            notify('opening-progress', {value: Math.min(7, 1 + Math.floor(6 * received / expected)), label: '正在读取游戏程序', note: '已读取 ' + Math.ceil(received / 1024) + ' / ' + Math.ceil(expected / 1024) + ' KB'});
          }
        }
      } else {
        const bytes = await response.arrayBuffer();
        chunks.push(bytes);
        received = bytes.byteLength;
      }
      if (received !== expected) throw new Error('下载的游戏程序不完整');
      return new Blob(chunks, {type: 'text/javascript'});
    } catch (error) {
      if (attempt === 2) throw new Error('游戏程序下载失败，已重试两次。' + error.message);
    }
  }
}
try {
  await window.journeyRequested;
  const file = URL.createObjectURL(await download());
  try { await import(file); } finally { URL.revokeObjectURL(file); }
} catch (error) {
  notify('opening-error', {message: error?.message || '未能启动游戏程序'});
}
</script>"""

def build(game, executable):
    with tempfile.TemporaryDirectory() as work:
        stage = Path(work)
        (stage / 'vendor').mkdir()
        for folder in (Path('.'), Path('vendor')):
            for source in (game / folder).glob('*.js'):
                if re.fullmatch(r'runtime\d+\.js',source.name):
                    continue
                (stage / folder / source.name).write_bytes(MODULE.sub(r'\1', source.read_text('utf-8')).encode())
        bundle = stage / 'runtime163.js'
        subprocess.run([executable, 'game-v3.js', '--bundle', '--format=esm', '--platform=browser',
                        '--target=es2022', '--alias:three=./vendor/three.module.js', '--charset=utf8',
                        '--minify', '--legal-comments=inline', '--outfile=' + str(bundle)], cwd=stage, check=True)
        data = bundle.read_bytes()
    token = hashlib.sha256(data).hexdigest()[:16]
    tag = f'<link id="game-runtime" rel="game-source" href="runtime163.js?v={token}" data-bytes="{len(data)}" fetchpriority="high">'
    html = game / 'index.html'
    raw = html.read_bytes()
    text = raw.decode().replace('\r\n', '\n')
    if ENTRY.search(text):
        text = ENTRY.sub(tag, text, count=1)
        text, count = re.subn(r'<script type="module" id="start-game">.*?</script>', lambda _: BOOT, text, count=1, flags=re.S)
    else:
        text = text.replace('<script type="importmap">', tag + '<script type="importmap">', 1)
        text, count = re.subn(r"""<script type="module">import\('\./game-v3\.js\?v=\d+'\).*?</script>""", lambda _: BOOT, text, count=1)
    if count != 1 or tag not in text:
        raise ValueError('Could not identify the game entry in index.html')
    (game / 'runtime163.js').write_bytes(data)
    html.write_bytes((text.replace('\n', '\r\n') if b'\r\n' in raw else text).encode())
    print(game, len(data), token)

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game', type=Path, default=Path.cwd())
    parser.add_argument('--esbuild', default=shutil.which('esbuild') or 'esbuild')
    args = parser.parse_args()
    build(args.game.resolve(), args.esbuild)

