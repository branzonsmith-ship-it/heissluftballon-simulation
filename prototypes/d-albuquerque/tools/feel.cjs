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
      window.advance = (ms, render = true) => {
        time ??= performance.now();
        while (ms > 0) {
          const step = Math.min(40, ms);
          window.paint = render && ms <= step;
          tick(time += step);
          ms -= step;
        }
      };
    });
    await page.goto(process.env.URL || 'http://127.0.0.1:8765/prototypes/d-albuquerque/');
    await page.waitForFunction(() => window.HB?.abq?.createWindField(HB.abq.level.windProfile).real, null, { polling: 100 });
    // Bei langen Flügen nur die aufgenommenen Bilder rastern. Physik, Eingabe und Kamera
    // laufen mit allen Zwischenschritten. Nur die letzten Partikel einer Serie sieht man.
    await page.evaluate(() => {
      const { view, hud, sim } = HB.abq;
      for (const layer of [view, hud]) {
        const draw = layer.draw;
        layer.draw = (...args) => { if (window.paint) draw(...args); };
      }
      const frame = sim.frame;
      sim.frame = (game, dt) => { frame(game, dt); window.flight = game; };
    });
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
    await k.press('a');
    await advance(80);
    await page.waitForLoadState('networkidle');
    const until = async (stage, name) => {
      await page.evaluate(stage => {
        const ready = () => {
          const g = window.flight, b = g.st.balloon;
          if (stage === 'approach') return b.x < g.L.target.x + 82;
          if (stage === 'mark') return g.marker?.landed;
          if (stage === 'pole') return b.x < g.L.pole.x + 45 && b.vx < 0 && b.x > g.L.pole.x;
          if (stage === 'key') return g.key;
          return g.result;
        };
        for (let i = 0; i < 3000 && !ready() && !window.flight.result; i++) {
          window.advance(40, false);
        }
        if (!ready()) throw Error('Etappe verfehlt: ' + stage + ' ' + JSON.stringify(window.flight.result));
      }, stage);
      await advance(120);
      await snap(name);
    };
    for (const stage of ['approach', 'mark', 'pole', 'key', 'landing']) await until(stage, stage);
    console.log('RESULT', await page.evaluate(() => window.flight.result));
    await k.press('r');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => innerWidth === document.querySelector('canvas').width, null, { polling: 50 });
    await advance(2000);
    await snap('mobile');
    if (errors.length) throw Error(errors.join('\n'));
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
