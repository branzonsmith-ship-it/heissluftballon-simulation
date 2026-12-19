#!/usr/bin/env node
// Bildvergleich. Zwei Befehle:
//   node tools/qa/visual.cjs capture <bauordner> <bildordner>      nimmt festgelegte Ansichten der gebauten Dateien auf
//   node tools/qa/visual.cjs compare <alt> <neu> <blatt.html>      vergleicht zwei Bildordner und schreibt ein Vergleichsblatt
// Uhr und Zufall sind fest, deshalb ergibt derselbe Bau dieselben Bilder. capture nimmt jede Ansicht zweimal auf und
// meldet Ansichten, die sich dabei unterscheiden (sie taugen nicht als Vergleich).
// Es gibt keine gespeicherten Sollbilder. Verglichen wird gegen einen Bau des freigegebenen Standes aus
// tests/qa/visual-approved.json, aufgenommen im selben Lauf und im selben Browser. Diese Datei ändert nur ein Mensch.
// Das Blatt trennt: technischer Fehler (leere Fläche, andere Bildgröße, Ansicht fehlt) und Änderung zur Freigabe.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const [cmd, A, B, C] = process.argv.slice(2);
const SHOTS = {
  flight: [
    ['start', ['wait:800']], ['sonde-steigt', ['wait:3000']], ['abheben', ['wait:500', 'key:Space', 'wait:2500']], ['steigflug', ['wait:500', 'key:Space', 'wait:3000', 'key:ArrowUp', 'wait:3000']],
    ['hoch-mit-messwerten', ['wait:500', 'key:Space', 'wait:3000', 'key:ArrowUp', 'key:ArrowUp', 'key:KeyI', 'wait:4500']], ['freie-sicht', ['wait:500', 'key:Space', 'wait:3000', 'key:KeyH', 'wait:300']],
    ['karte', ['wait:1500', 'key:KeyK', 'wait:400']], ['hangar', ['wait:400', 'key:KeyG', 'wait:400']], ['flugwahl', ['key:KeyF', 'wait:300']],
    ['kueste', ['key:Digit5', 'wait:1500']], ['kappadokien', ['key:Digit6', 'wait:1500']], ['uebung-auftrieb', ['key:Digit1', 'wait:1200']],
  ],
  opening: [['start', ['wait:300']], ['handlung-0,5s', ['key:Space', 'wait:500']], ['handlung-3s', ['key:Space', 'wait:3000']], ['ende', ['key:Space', 'wait:4500', 'wait:4500']]],
  lessons: [['tafel-1', ['wait:800']], ['flamme', ['hold:Space:1500', 'wait:500']]],
};
const EXTRA = { 'opening-10': [['sonde', ['click:sonde', 'wait:400']], ['berg-mitte', ['click:ridge', 'wait:300']], ['berg-rechts', ['click:ridge', 'key:ArrowRight', 'key:ArrowRight', 'key:ArrowRight', 'key:ArrowRight', 'wait:300']]] };
const LAYOUTS = [['laptop', 960, 540, false, 1], ['telefon', 390, 844, true, 1]];
// QA_VISUAL_TARGET begrenzt auf eine Fassung. QA_VISUAL_ONCE=1 nimmt jede Ansicht nur einmal auf (für den Vergleichsstand).
const ONLY = process.env.QA_VISUAL_TARGET, ONCE = !!process.env.QA_VISUAL_ONCE;
// QA_VISUAL_SHOTS=start,abheben nimmt nur die genannten Ansichten auf (für schnelle Proben).
const NAMES = process.env.QA_VISUAL_SHOTS ? process.env.QA_VISUAL_SHOTS.split(',') : null;

async function capture(build, out) {
  process.env.QA_BUILD = path.resolve(build);
  const { launch, open, adapters, advance, qa } = require('./lib/harness.cjs'), { perform } = require('./lib/walk.cjs');
  const manifest = JSON.parse(fs.readFileSync(path.join(build, 'manifest.json'), 'utf8')), browser = await launch(), index = [];
  fs.mkdirSync(out, { recursive: true });
  const take = async (t, layout, trace) => {
    const [, w, h, touch, dpr] = layout;
    const s = await open(browser, t.entry, { seed: 4, context: { viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: dpr } });
    try {
      await adapters[t.adapter].ready(s.page);
      for (const step of trace) { await perform(s.page, step, touch); await advance(s.page, 34); }
      const png = await s.page.screenshot({ animations: 'disabled', caret: 'hide' }), info = await qa(s.page);
      const missing = adapters[t.adapter].assets ? await s.page.evaluate(adapters[t.adapter].assets) : [];
      return { png, errors: [...missing, ...info.errors, ...s.log.pageErrors] };
    } finally { await s.close(); }
  };
  try {
    for (const t of manifest.targets) {
      if (t.needsServer || t.internal || (ONLY && t.id !== ONLY)) continue;
      for (const layout of LAYOUTS) for (const [name, trace] of [...SHOTS[t.adapter], ...(EXTRA[t.id] || [])]) {
        if (NAMES && !NAMES.includes(name)) continue;
        const id = [t.id, layout[0], name].join('--');
        try {
          const a = await take(t, layout, trace), b = ONCE ? a : await take(t, layout, trace);
          const stable = ONCE ? null : Buffer.compare(a.png, b.png) === 0;
          fs.writeFileSync(path.join(out, id + '.png'), a.png);
          index.push({ id, target: t.id, layout: layout[0], name, stable, errors: a.errors, sha256: crypto.createHash('sha256').update(a.png).digest('hex') });
          console.log(stable === false ? 'UNRUHIG ' : 'ok      ', id, a.errors.length ? '· Fehler: ' + a.errors[0].slice(0, 100) : '');
        } catch (e) { index.push({ id, target: t.id, layout: layout[0], name, failed: e.message.split('\n')[0] }); console.log('FEHLT   ', id, e.message.split('\n')[0]); }
      }
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify({ version: manifest.version, commit: manifest.commit, shots: index }, null, 1));
  const unstable = index.filter(s => s.stable === false).length, failed = index.filter(s => s.failed).length;
  console.log(index.length + ' Ansichten · ' + unstable + ' unruhig · ' + failed + ' fehlgeschlagen');
}

async function compare(oldDir, newDir, sheet) {
  const { launch } = require('./lib/harness.cjs');
  const a = JSON.parse(fs.readFileSync(path.join(oldDir, 'index.json'), 'utf8')), b = JSON.parse(fs.readFileSync(path.join(newDir, 'index.json'), 'utf8'));
  const browser = await launch(), page = await browser.newPage(), rows = [];
  const url = f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
  // Pixelvergleich im Browser. Liefert Anteil geänderter Pixel, Begrenzung, Anteil neu einfarbiger Fläche und ein Differenzbild.
  const diff = ([x, y]) => new Promise(async done => {
    const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    const [p, q] = await Promise.all([load(x), load(y)]);
    if (p.width !== q.width || p.height !== q.height) return done({ size: [p.width, p.height, q.width, q.height] });
    const cv = document.createElement('canvas'); cv.width = p.width; cv.height = p.height; const c = cv.getContext('2d', { willReadFrequently: true });
    c.drawImage(p, 0, 0); const d1 = c.getImageData(0, 0, cv.width, cv.height).data; c.drawImage(q, 0, 0); const d2 = c.getImageData(0, 0, cv.width, cv.height).data;
    const o = c.createImageData(cv.width, cv.height); let n = 0, x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1, max = 0;
    const flat = d => { const m = new Map(); for (let i = 0; i < d.length; i += 16) { const k = d[i] << 16 | d[i + 1] << 8 | d[i + 2]; m.set(k, (m.get(k) || 0) + 1); } return Math.max(...m.values()) / (d.length / 16); };
    for (let i = 0; i < d1.length; i += 4) {
      const e = Math.max(Math.abs(d1[i] - d2[i]), Math.abs(d1[i + 1] - d2[i + 1]), Math.abs(d1[i + 2] - d2[i + 2])), g = (d2[i] + d2[i + 1] + d2[i + 2]) / 3 * .25 + 180;
      if (e > 8) { n++; const px = i / 4 % cv.width, py = Math.floor(i / 4 / cv.width); x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); max = Math.max(max, e); o.data[i] = 220; o.data[i + 1] = 30; o.data[i + 2] = 60; }
      else { o.data[i] = o.data[i + 1] = o.data[i + 2] = g; }
      o.data[i + 3] = 255;
    }
    c.putImageData(o, 0, 0);
    done({ changed: n / (d1.length / 4), box: n ? [x0, y0, x1, y1] : null, max, flatOld: flat(d1), flatNew: flat(d2), picture: n ? cv.toDataURL('image/png') : null, w: cv.width, h: cv.height });
  });
  const ids = [...new Set([...a.shots, ...b.shots].map(s => s.id))].sort();
  for (const id of ids) {
    const o = a.shots.find(s => s.id === id), n = b.shots.find(s => s.id === id), fo = path.join(oldDir, id + '.png'), fn = path.join(newDir, id + '.png');
    if (!n || n.failed || !fs.existsSync(fn)) { rows.push({ id, kind: 'fehler', why: o ? 'Ansicht ließ sich im neuen Stand nicht aufnehmen' + (n && n.failed ? ': ' + n.failed : '') : 'fehlt' }); continue; }
    if (!o || o.failed || !fs.existsSync(fo)) { rows.push({ id, kind: 'neu', why: 'Ansicht gibt es im Vergleichsstand nicht', new: url(fn) }); continue; }
    if (o.sha256 === n.sha256) { rows.push({ id, kind: 'gleich' }); continue; }
    const r = await page.evaluate(diff, [url(fo), url(fn)]);
    let kind = 'aenderung', why = (r.changed * 100).toFixed(2) + ' % der Pixel geändert';
    if (r.size) { kind = 'fehler'; why = 'Bildgröße ' + r.size.slice(0, 2).join('×') + ' → ' + r.size.slice(2).join('×'); }
    else if (r.flatNew > .9 && r.flatOld < .7) { kind = 'fehler'; why = 'Fläche fast einfarbig geworden (' + Math.round(r.flatNew * 100) + ' % ein Farbton, vorher ' + Math.round(r.flatOld * 100) + ' %)'; }
    else if (n.errors && n.errors.length) { kind = 'fehler'; why = 'Fehlermeldung beim Aufnehmen: ' + n.errors[0].slice(0, 120); }
    else if (r.changed === 0) { kind = 'gleich'; why = 'nur Unterschiede unter der Schwelle'; }
    else if (o.stable === false || n.stable === false) why += ' · Ansicht ist unruhig, Vergleich unsicher';
    rows.push({ id, kind, why, changed: r.changed, box: r.box, old: url(fo), new: url(fn), diff: r.picture });
  }
  await browser.close();
  const count = k => rows.filter(r => r.kind === k).length, esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const order = { fehler: 0, aenderung: 1, neu: 2, gleich: 3 }, label = { fehler: 'Technischer Fehler', aenderung: 'Änderung · braucht Freigabe', neu: 'Neue Ansicht · braucht Freigabe', gleich: 'gleich' };
  rows.sort((p, q) => order[p.kind] - order[q.kind] || (q.changed || 0) - (p.changed || 0));
  const html = `<!doctype html><html lang="de"><meta charset="utf-8"><title>Bildvergleich ${esc(a.version)} → ${esc(b.version)}</title>
<style>body{font:15px/1.45 system-ui,sans-serif;margin:2em;color:#222;background:#f4f4f2}h2{margin-top:2em;font-size:1em}figure{margin:0;display:grid;grid-template-columns:repeat(3,1fr);gap:8px}img{width:100%;border:1px solid #bbb;background:#fff}figcaption{grid-column:1/-1;color:#555}.fehler h2{color:#b02}.gleich{color:#666}</style>
<h1>Bildvergleich</h1><p>Vergleichsstand <code>${esc(a.version)}</code> → neuer Stand <code>${esc(b.version)}</code></p>
<p><b>${count('fehler')}</b> technische Fehler · <b>${count('aenderung')}</b> Änderungen · <b>${count('neu')}</b> neue Ansichten · <b>${count('gleich')}</b> gleich</p>
<p>Technische Fehler sind unabhängig vom Geschmack falsch. Änderungen sind erst nach Zustimmung eines Menschen der neue Vergleichsstand: dazu den Commit in <code>tests/qa/visual-approved.json</code> von Hand eintragen. Kein Programm tut das.</p>
${rows.filter(r => r.kind !== 'gleich').map(r => `<section class="${r.kind}"><h2>${esc(label[r.kind])} · ${esc(r.id)}</h2><figure><figcaption>${esc(r.why)}${r.box ? ' · Bereich ' + r.box.join(', ') : ''}</figcaption>${r.old ? `<img src="${r.old}" alt="vorher">` : '<span></span>'}${r.new ? `<img src="${r.new}" alt="nachher">` : '<span></span>'}${r.diff ? `<img src="${r.diff}" alt="Differenz">` : '<span></span>'}</figure></section>`).join('\n')}
<p class="gleich">Gleich: ${rows.filter(r => r.kind === 'gleich').map(r => esc(r.id)).join(' · ')}</p></html>`;
  fs.mkdirSync(path.dirname(path.resolve(sheet)), { recursive: true }); fs.writeFileSync(sheet, html);
  const summary = { from: a.version, to: b.version, errors: count('fehler'), changes: count('aenderung'), added: count('neu'), same: count('gleich'), rows: rows.map(({ id, kind, why, changed }) => ({ id, kind, why, changed })) };
  fs.writeFileSync(sheet.replace(/\.html$/, '.json'), JSON.stringify(summary, null, 1));
  console.log(JSON.stringify({ ...summary, rows: undefined }));
  for (const r of rows.filter(r => r.kind !== 'gleich')) console.log(r.kind.padEnd(10), r.id, '·', r.why);
  process.exitCode = count('fehler') ? 1 : 0;
}
(cmd === 'capture' ? capture(A, B) : cmd === 'compare' ? compare(A, B, C) : Promise.reject(Error('capture <bau> <bilder> | compare <alt> <neu> <blatt.html>'))).catch(e => { console.error(e); process.exitCode = 2; });
