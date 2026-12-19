#!/usr/bin/env node
// Bedienbarkeit in vielen Fenstergrößen und Zuständen, gemessen an den gebauten Dateien:
// abgeschnittene, verdeckte oder zu kleine Bedienelemente, unlesbar kleine Schrift, leere Zeichenfläche, Fehler.
//   node tests/qa/layout.test.cjs [--target flight-07] [--shots]   --shots legt Bilder der Befunde in dist/qa/report/layout/
const fs = require('node:fs'), path = require('node:path');
const { launch, open, adapters, advance, qa, OUT, BUILD } = require('../../tools/qa/lib/harness.cjs');
const { perform } = require('../../tools/qa/lib/walk.cjs');
const { suite } = require('../../tools/qa/lib/checks.cjs');
const arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1] || true; };
const SIZES = [['telefon-klein', 320, 568, true], ['telefon', 390, 844, true], ['telefon-quer', 844, 390, true], ['tablet', 820, 1180, true], ['laptop', 1280, 800, false], ['breitbild', 2560, 1080, false]];
const STATES = {
  flight: [['start', ['wait:800']], ['flug', ['wait:500', 'key:Space', 'wait:2500']], ['flugwahl', ['key:KeyF', 'wait:300']], ['hangar', ['wait:300', 'key:KeyG', 'wait:300']], ['karte', ['wait:300', 'key:KeyK', 'wait:300']], ['uebung', ['key:Digit1', 'wait:600']]],
  opening: [['start', ['wait:300']], ['nach-handlung', ['key:Space', 'wait:2500']]],
  lessons: [['start', ['wait:600']]],
};
const EXTRA = { 'opening-10': [['sonde', ['click:sonde', 'wait:300']], ['berg', ['click:ridge', 'wait:300']], ['info', ['click:about', 'wait:300']]] };

// Läuft im Browser. Liefert Befunde als kurze Sätze.
const audit = (touch) => {
  const W = innerWidth, H = innerHeight, out = [];
  const shown = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > .05; };
  const scrolls = e => { for (let p = e.parentElement; p && p !== document.documentElement; p = p.parentElement) { const c = getComputedStyle(p); if (/(auto|scroll)/.test(c.overflowY + c.overflowX) && (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1)) return true; } return false; };
  const name = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '')) + (e.textContent.trim() ? ' »' + e.textContent.trim().slice(0, 18) + '«' : '');
  const ctrls = [...document.querySelectorAll('button,input,select,summary,[role=button]')].filter(e => !e.disabled && shown(e) && getComputedStyle(e).pointerEvents !== 'none');
  const pageScroll = document.documentElement.scrollHeight > H + 1;
  for (const e of ctrls) {
    const r = e.getBoundingClientRect(), inScroll = scrolls(e);
    const outside = r.left < -1 || r.right > W + 1 || (!pageScroll && (r.top < -1 || r.bottom > H + 1));
    if (outside && !inScroll) out.push('abgeschnitten: ' + name(e) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(','));
    if (!outside && r.top >= 0 && r.bottom <= H) {
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (top && top !== e && !e.contains(top) && !top.contains(e) && !(top.closest('label') && top.closest('label').contains(e))) out.push('verdeckt: ' + name(e) + ' von ' + name(top));
    }
    if (touch && e.type !== 'range' && Math.min(r.width, r.height) < 24) out.push('zu klein für Finger: ' + name(e) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
  }
  for (let i = 0; i < ctrls.length; i++) for (let j = i + 1; j < ctrls.length; j++) {
    const a = ctrls[i].getBoundingClientRect(), b = ctrls[j].getBoundingClientRect();
    if (ctrls[i].contains(ctrls[j]) || ctrls[j].contains(ctrls[i])) continue;
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 2 && h > 2) out.push('überlappt: ' + name(ctrls[i]) + ' und ' + name(ctrls[j]) + ' um ' + Math.round(w) + '×' + Math.round(h));
  }
  const seen = new Set();
  for (const e of document.querySelectorAll('body *')) {
    if (!shown(e) || !['SCRIPT', 'STYLE', 'CANVAS', 'SVG', 'PATH', 'G', 'CIRCLE'].every(t => e.tagName.toUpperCase() !== t)) continue;
    const text = [...e.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => n.textContent.trim()).join(' ');
    if (!text) continue;
    const size = parseFloat(getComputedStyle(e).fontSize), r = e.getBoundingClientRect(), key = name(e);
    // Tastenhinweise (kbd) sind auf Touch-Geräten ohne Tastatur nicht nötig und zählen dort nicht.
    if (size > 0 && size < 10 && !(touch && e.tagName === 'KBD') && !seen.has('s' + key)) { seen.add('s' + key); out.push('Schrift ' + size.toFixed(1) + ' px: ' + key); }
    if ((r.right > W + 2 || r.left < -2) && !scrolls(e) && !seen.has('t' + key)) { seen.add('t' + key); out.push('Text ragt aus dem Bild: ' + key + ' ' + Math.round(r.left) + '…' + Math.round(r.right)); }
  }
  if (document.documentElement.scrollWidth > W + 1) out.push('Seite breiter als das Fenster: ' + document.documentElement.scrollWidth + ' > ' + W);
  const cv = document.querySelector('canvas');
  if (cv && cv.width && cv.height) {
    try {
      const t = document.createElement('canvas'); t.width = 32; t.height = 18; const x = t.getContext('2d'); x.drawImage(cv, 0, 0, 32, 18);
      const d = x.getImageData(0, 0, 32, 18).data, colours = new Set(); for (let i = 0; i < d.length; i += 4) colours.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4));
      if (colours.size <= 2) out.push('Zeichenfläche leer oder einfarbig (' + colours.size + ' Farbtöne)');
    } catch (e) { out.push('Zeichenfläche nicht lesbar: ' + e.message); }
  }
  return out;
};

(async () => {
  const c = suite('layout'), browser = await launch(), only = arg('target'), shots = arg('shots');
  const manifest = JSON.parse(fs.readFileSync(path.join(BUILD, 'manifest.json'), 'utf8'));
  const all = [];
  try {
    for (const t of manifest.targets) {
      if (t.needsServer || t.internal || (only && t.id !== only)) continue;
      const states = [...STATES[t.adapter], ...(EXTRA[t.id] || [])];
      for (const [size, w, h, touch] of SIZES) {
        const found = [];
        for (const [state, trace] of states) {
          const s = await open(browser, t.entry, { context: { viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 }, seed: 5 });
          try {
            await adapters[t.adapter].ready(s.page);
            for (const step of trace) { await perform(s.page, step, touch); await advance(s.page, 50); }
            const info = await qa(s.page), list = await s.page.evaluate(audit, touch);
            for (const e of [...info.errors, ...s.log.pageErrors]) list.push('Fehler: ' + e.slice(0, 160));
            for (const f of list) found.push(state + ' · ' + f);
            if (list.length && shots) { const dir = path.join(OUT, 'layout'); fs.mkdirSync(dir, { recursive: true }); await s.page.screenshot({ path: path.join(dir, [t.id, size, state].join('-') + '.png') }); }
          } catch (e) { found.push(state + ' · Prüfung abgebrochen: ' + e.message.split('\n')[0]); }
          await s.close();
        }
        all.push(...found.map(f => ({ target: t.id, size, w, h, finding: f })));
        c.check('layout.' + t.id + '.' + size, t.id + ' bei ' + w + ' × ' + h + ' bedienbar', found.length === 0, found.length + ' Befunde · ' + found.slice(0, 6).join(' | '));
      }
    }
  } finally { await browser.close(); }
  fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'layout-findings.json'), JSON.stringify(all, null, 1));
  c.done();
})().catch(e => { console.error(e); process.exitCode = 2; });
