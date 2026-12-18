// Screenshots für Reviews: node prototypes/c-wind-race/tools/shots.js [ausgabeordner]
const { chromium } = require('playwright');
const path = require('path');
const out = process.argv[2] || '/tmp/c-shots';
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/0-lobby.png' });
  // Autopilot fliegt eine Strecke, Screenshots unterwegs
  async function fly(level, secs, name, crashAt) {
    await page.evaluate(([lv]) => { HB.race.app.select(lv); HB.race.app.start(); window.__mem = {}; 
      const tick = HB.race.sim.tick; HB.race.sim.tick = function (run, inp) { const a = HB.race.autopilot.fly(run, window.__mem); if (run.frame < 2) a.burner = true; if (window.__crash) { a.burner = true; a.vent = false; } return tick(run, a); }; }, [level]);
    for (let i = 0; i < secs.length; i++) {
      await page.waitForTimeout(secs[i] * 1000);
      if (crashAt && i === crashAt) await page.evaluate(() => { window.__crash = true; });
      await page.screenshot({ path: `${out}/${name}-${i}.png` });
    }
    await page.evaluate(() => { window.__crash = false; });
  }
  await fly(2, [2, 6, 6], 'daecher');
  await fly(4, [8, 8], 'sturm');
  // Absturz: Stromleitung in Strecke 3 erzwingen
  await page.evaluate(() => { HB.race.app.select(2); HB.race.app.start(); const r = HB.race.app.run; r.started = true; r.stopIdx = 2; r.state.balloon.x = 640; r.state.balloon.altitude = 12; r.state.balloon.onGround = false; r.state.balloon.vx = 4; r.state.balloon.innerTemp += 6; });
  await page.waitForTimeout(700); await page.screenshot({ path: out + '/crash-wire-0.png' });
  await page.waitForTimeout(1500); await page.screenshot({ path: out + '/crash-wire-1.png' });
  await page.evaluate(() => { HB.race.app.select(2); HB.race.app.start(); const r = HB.race.app.run; r.started = true; r.state.balloon.x = 255; r.state.balloon.altitude = 40; r.state.balloon.onGround = false; r.state.balloon.vy = -6; r.state.balloon.vx = 3; });
  await page.waitForTimeout(800); await page.screenshot({ path: out + '/crash-roof.png' });
  await page.waitForTimeout(1600); await page.screenshot({ path: out + '/crash-roof-1.png' });
  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'keine Fehler');
  await browser.close();
})();
