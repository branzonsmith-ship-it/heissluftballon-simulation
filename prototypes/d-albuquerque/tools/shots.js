// Screenshots der Phasen (Playwright): node prototypes/d-albuquerque/tools/shots.js [ordner]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const out = process.argv[2] || '/tmp/d-shots';
  require('fs').mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await p.waitForTimeout(500);
  await p.keyboard.press('p'); await p.waitForTimeout(6000);
  // Route zeichnen
  await p.mouse.move(640, 560); await p.mouse.down();
  for (const [x, y] of [[560, 540], [420, 540], [300, 520], [260, 380], [400, 330], [700, 330], [840, 380], [780, 540], [660, 560]]) await p.mouse.move(x, y, { steps: 5 });
  await p.mouse.up();
  await p.screenshot({ path: out + '/1-scout.png' });
  await p.keyboard.press('a'); // Vorführung
  for (const [t, n] of [[4000, '2-start'], [12000, '3-marker'], [16000, '4-oben'], [20000, '5-runter'], [18000, '6-schluessel'], [16000, '7-ende']]) {
    await p.waitForTimeout(t); await p.screenshot({ path: `${out}/${n}.png` });
  }
  console.log(errs.length ? 'Fehler:\n' + errs.join('\n') : 'keine Fehler');
  await b.close();
})();
