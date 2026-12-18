// Rendert jeden Ort zu drei Tageszeiten nach docs/shots/ – zum Durchsehen ohne zu spielen.
//   npm i --no-save playwright   (einmalig; oder playwright-core + vorhandenes Chrome)
//   node sandbox/tools/shots.mjs [--out docs/shots] [--chrome /pfad/zu/chrome]
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback; };
const outDir = resolve(root, arg('--out', 'docs/shots'));
const SHOTS = {
  albuquerque: [['morgen', 6.6], ['mittag', 13], ['abend', 18.2], ['nacht', 22]],
  coast: [['morgen', 8], ['nachmittag', 15.5], ['abend', 19.5]],
  cappadocia: [['daemmerung', 5.5], ['morgen', 7], ['nachmittag', 14]],
};
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };

const server = http.createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
    const file = join(root, path);
    if (!file.startsWith(root)) throw new Error('außerhalb');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' }); res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = await import('playwright-core')); }
const exe = arg('--chrome', process.env.CHROME_PATH);
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const problems = [];
page.on('pageerror', (e) => problems.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
await mkdir(outDir, { recursive: true });
await page.goto(`${base}/sandbox/index.html?shot=1`);
await page.waitForFunction(() => window.__sandbox);
await page.evaluate(() => window.__sandbox.ready);
for (const [loc, times] of Object.entries(SHOTS)) for (const [name, hour] of times) {
  await page.evaluate(([l, h]) => window.__sandbox.show(l, h), [loc, hour]);
  const file = join(outDir, `${loc}-${name}.png`);
  await page.locator('canvas').screenshot({ path: file });
  console.log('✓', file.replace(root + '/', ''));
}
await browser.close(); server.close();
const real = problems.filter((p) => !/assets\/photos|404/.test(p)); // fehlende Fotos sind erlaubt (Farbflächen als Ersatz)
if (real.length) { console.error('Fehler in der Seite:\n' + real.join('\n')); process.exit(1); }
