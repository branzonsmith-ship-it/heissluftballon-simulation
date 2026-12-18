// Reproduzierbare Flüge mit echten Tastendrücken, ohne Änderungen am Ballonzustand.
// Spiel mit python3 -m http.server 8765 im Hauptverzeichnis anbieten.
const { chromium } = require('playwright');
const fs = require('node:fs');
const out = process.argv[2] || __dirname + '/../dist/feel';
fs.mkdirSync(out, { recursive: true });

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  try {
    const page = await b.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'warning') console.log(m.text()); });
    // Zeitsteuerung von außen. Auch bei langsamer GPU erhält das Spiel alle Einzelbilder.
    await page.addInitScript(() => {
      let tick, time;
      window.requestAnimationFrame = fn => { tick = fn; };
      window.advance = ms => {
        time ??= performance.now();
        while (ms > 0) {
          const step = Math.min(40, ms);
          tick(time += step);
          ms -= step;
        }
      };
    });
    await page.goto(process.env.URL || 'http://127.0.0.1:8765/prototypes/d-albuquerque/');
    await page.waitForFunction(() => window.HB?.abq?.createWindField(HB.abq.level.windProfile).real, null, { polling: 100 });
    const advance = ms => page.evaluate(t => window.advance(t), ms);
    const snap = async name => {
      const buf = await page.screenshot({path: out + '/' + name + '.jpg', quality: 80});
      console.log(name, await page.locator('body').innerText());
      if (process.env.PRINT_FRAMES) {
        for (const data of buf.toString('base64').match(/.{1,4096}/g)) console.log('frame-' + name + ' ' + data);
      }
    };
    const k = page.keyboard;
    await page.waitForLoadState('networkidle');
    await advance(80);
    await snap('start');
    await k.press('p');
    await advance(3200);
    await snap('pilot');
    await k.down('Space');
    await advance(320);
    await snap('spark');
    await advance(1520);
    await snap('heat');
    await k.up('Space');
    await advance(2300);
    await snap('coast');
    await k.press('s');
    await advance(120);
    await snap('bag');
    await k.down('ArrowDown');
    await advance(560);
    await snap('vent');
    await k.up('ArrowDown');
    await advance(6500);
    await snap('turn');
    await advance(4600);
    await snap('sink');
    await k.press('r');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => innerWidth === document.querySelector('canvas').width, null, { polling: 50 });
    await advance(2000);
    await snap('mobile');
    if (errors.length) throw Error(errors.join('\n'));
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
