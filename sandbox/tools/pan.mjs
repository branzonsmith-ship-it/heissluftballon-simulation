// Kamerafahrt als GIF: zeigt, ob die Ebenen sich gegeneinander verschieben (Parallaxe sieht man nur in Bewegung).
//   node sandbox/tools/pan.mjs [--loc albuquerque] [--t 7] [--out docs/shots/albuquerque-fahrt.gif] [--chrome /pfad]
// Braucht playwright(-core) und ffmpeg.
import http from 'node:http';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { extname, join, resolve, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const arg = (n, f) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : f; };
const loc = arg('--loc', 'albuquerque'), hour = Number(arg('--t', 18.2)), frames = Number(arg('--frames', 60));
const out = resolve(root, arg('--out', `docs/shots/${loc}-fahrt.gif`));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer(async (req, res) => {
  try {
    const file = join(root, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, ''));
    if (!file.startsWith(root)) throw new Error('außerhalb');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' }); res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = await import('playwright-core')); }
const exe = arg('--chrome', process.env.CHROME_PATH);
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://127.0.0.1:${server.address().port}/sandbox/index.html?shot=1`);
await page.evaluate(() => window.__sandbox.ready);
await page.evaluate(([l, h]) => window.__sandbox.show(l, h, 6), [loc, hour]);
const dir = join(tmpdir(), `pan-${Date.now()}`); await mkdir(dir, { recursive: true });
for (let i = 0; i < frames; i++) {
  const u = i / (frames - 1), ease = 0.5 - 0.5 * Math.cos(Math.PI * u);
  const url = await page.evaluate(([x, h]) => window.__sandbox.pan(x, h), [-320 + 640 * ease, 20 + 70 * Math.sin(Math.PI * u)]);
  await writeFile(join(dir, `f${String(i).padStart(3, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close(); server.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '15', '-i', join(dir, 'f%03d.jpg'), '-vf', 'scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', out]);
await rm(dir, { recursive: true });
console.log('✓', out.replace(root + '/', ''));
