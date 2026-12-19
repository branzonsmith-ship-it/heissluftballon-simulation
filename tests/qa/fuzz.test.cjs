#!/usr/bin/env node
// Zufallsbedienung gegen die gebauten Dateien. Jeder Lauf ist durch Ziel, Startwert und Layout bestimmt.
//   node tests/qa/fuzz.test.cjs [--seeds 6] [--steps 250] [--target flight-07] [--replay datei.json]
// Befunde landen mit verkürzter Schrittfolge in dist/qa/report/fuzz/. Dieselbe Datei spielt --replay wieder ab.
const fs = require('node:fs'), path = require('node:path');
const { launch, OUT, BUILD } = require('../../tools/qa/lib/harness.cjs');
const { play, shrink } = require('../../tools/qa/lib/walk.cjs');
const arg = (name, d) => { const i = process.argv.indexOf('--' + name); return i < 0 ? d : process.argv[i + 1]; };
const manifest = JSON.parse(fs.readFileSync(path.join(BUILD, 'manifest.json'), 'utf8'));
const RECOVER = { flight: { keys: ['Escape', 'Escape', 'KeyR'], // Eine Übung darf nach R wieder in der Luft beginnen (Übung 2 startet im Flug).
  ok: s => s && (s.phase === 'scout' || !!s.lesson) && !s.menu && !s.hangar && !s.chart && !s.playback },
  opening: { keys: ['Escape', 'Escape', 'KeyR'], ok: s => s && !s.clean } };
(async () => {
  const browser = await launch(), dir = path.join(OUT, 'fuzz'); fs.mkdirSync(dir, { recursive: true });
  const results = [];
  try {
    if (arg('replay')) {
      const f = JSON.parse(fs.readFileSync(arg('replay'), 'utf8'));
      const r = await play(browser, { ...f.run, trace: f.trace, recover: RECOVER[f.run.adapter]?.keys, recovered: RECOVER[f.run.adapter]?.ok });
      console.log(JSON.stringify(r.findings, null, 1)); process.exitCode = r.findings.length ? 1 : 0; return;
    }
    const seeds = +arg('seeds', 4), steps = +arg('steps', 200), only = arg('target');
    for (const t of manifest.targets) {
      if (t.needsServer || t.adapter === 'lessons' || t.internal || (only && t.id !== only)) continue;
      for (let i = 0; i < seeds; i++) {
        const run = { adapter: t.adapter, entry: t.entry, seed: 1000 + i * 7919, layout: ['laptop', 'phone', 'wide', 'phoneLandscape'][i % 4], hz: [60, 30, 144, 20][i % 4] };
        const rec = RECOVER[t.adapter];
        const r = await play(browser, { ...run, steps, recover: rec?.keys, recovered: rec?.ok });
        for (const f of r.findings) {
          let trace = r.trace.slice(0, f.step + 1), short = trace;
          if (f.kind !== 'harness' && !process.env.QA_NO_SHRINK) short = await shrink(browser, { ...run, recover: f.kind === 'kein-rueckweg' ? rec?.keys : undefined, recovered: rec?.ok }, f.kind === 'kein-rueckweg' ? r.trace : trace, f.kind);
          const file = path.join(dir, [t.id, f.kind, run.seed].join('-') + '.json');
          fs.writeFileSync(file, JSON.stringify({ target: t.id, version: manifest.version, run, finding: f, trace: short, fullLength: trace.length }, null, 1));
          results.push({ target: t.id, seed: run.seed, layout: run.layout, kind: f.kind, detail: f.detail, steps: short.length, file: path.relative(process.cwd(), file) });
          console.log('BEFUND', t.id, run.seed, run.layout, f.kind, '·', f.detail.slice(0, 160), '·', short.length, 'Schritte:', short.join(' | ').slice(0, 300));
        }
        console.log(t.id, 'seed', run.seed, run.layout, run.hz + ' Hz', r.trace.length, 'Schritte', r.visited.length, 'Zustände', r.findings.length ? r.findings.map(f => f.kind).join(',') : 'ohne Befund');
      }
    }
    fs.writeFileSync(path.join(dir, 'summary.json'), JSON.stringify(results, null, 1));
    process.exitCode = results.some(r => r.kind !== 'harness') ? 1 : 0;
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 2; });
