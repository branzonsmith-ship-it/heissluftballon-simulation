// Eingaben in Chromium gegen die gebündelte, offline lauffähige Fassung.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const out = path.join(__dirname, '../dist');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  try {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.clock.install({ time: new Date('2026-03-20T07:00:00Z') });
    await p.clock.pauseAt(new Date('2026-03-20T07:00:01Z'));
    await p.setContent(fs.readFileSync(path.join(out, 'd-albuquerque.html'), 'utf8'));
    const snap = async name => {
      const buf = await p.screenshot({path: path.join(out, name + '.jpg'), quality: 72});
      console.log(name, await p.locator('body').innerText());
      if (name === 'start' || name === 'flug') {
        // Sichtprotokoll für die Auswertung ohne Artefakt-Download.
        for (const line of buf.toString('base64').match(/.{1,4096}/g)) console.log('frame-' + name + ' ' + line);
      }
    };
    await p.clock.runFor(64);
    await snap('start');
    await p.keyboard.press('p');
    await p.clock.runFor(3200);
    await snap('pilot');
    await p.keyboard.down('Space');
    await p.clock.runFor(1840);
    await snap('flug');
    await p.keyboard.up('Space');
    await p.clock.runFor(2300);
    await p.keyboard.press('s');
    await p.clock.runFor(100);
    await snap('sack');
    await p.keyboard.press('r');
    await p.setViewportSize({ width: 390, height: 844 });
    await p.clock.runFor(100);
    await snap('mobil');
    assert.deepEqual(errors, []);
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
