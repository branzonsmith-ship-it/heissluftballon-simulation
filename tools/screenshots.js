// Bildschirmfotos aller Tafeln in festen Spielmomenten – für Design-Vergleiche und UX-Reviews.
// Voraussetzung: Node ≥ 18 und Playwright (npx playwright install chromium, falls nicht vorhanden).
// Start:  node tools/screenshots.js [ausgabeordner]   → standardmäßig screenshots/
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const OUT = path.resolve(process.argv[2] || 'screenshots');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
// [Tafel, Moment, Aktion vor dem Foto]
const SHOTS = [
  ['warme-luft', '1-start', { wait: 1500 }],
  ['warme-luft', '2-einfuehrung-weg', { wait: 7000 }],
  ['warme-luft', '3-heizen', { burner: 8000 }],
  ['warme-luft', '4-gemeistert', { burner: 25000, wait: 1500 }],
  ['schweben', '1-start', { wait: 7000 }],
  ['schweben', '2-steigen', { burner: 15000, wait: 8000 }],
  ['landen', '1-start', { wait: 7000 }],
  ['landen', '2-ventil', { vent: true, wait: 8000 }],
  ['last', '1-start', { wait: 7000 }],
  ['wetter', '1-start', { wait: 7000 }],
  ['hoehe', '1-steigen', { burner: 12000 }],
  ['freie-fahrt', '1-start', { wait: 7000 }],
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const viewport of [{ width: 1440, height: 860, name: 'laptop' }, { width: 390, height: 844, name: 'handy' }]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(URL + '#alle');
    await page.waitForTimeout(500);
    for (const [id, moment, act] of SHOTS) {
      await page.evaluate((lid) => HB.app.loadLesson(lid), id);
      if (act.vent) await page.keyboard.press('KeyV');
      if (act.burner) { await page.keyboard.down('Space'); await page.waitForTimeout(act.burner); await page.keyboard.up('Space'); }
      if (act.wait) await page.waitForTimeout(act.wait);
      const file = path.join(OUT, `${viewport.name}-${id}-${moment}.png`);
      await page.screenshot({ path: file });
      console.log(file);
    }
    if (errors.length) console.log('Konsolenfehler:', errors);
    await page.close();
  }
  await browser.close();
})();
