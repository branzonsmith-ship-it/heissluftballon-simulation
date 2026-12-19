#!/usr/bin/env node
// Stabilität und Leistung an der gebauten Datei von Flug 07.
//   1 Lecks: 40 Neustarts, danach dürfen Listener, Bildschleifen und laufende Tonquellen nicht gewachsen sein.
//   2 Bildraten: dieselben Eingaben bei 20, 30, 60 und 144 Bildern/s müssen fast denselben Flug ergeben.
//   3 Messwerte ohne Schwelle: Ladezeit, Bildzeiten in Echtzeit, Speicher. Sie hängen vom Gerät ab und stehen nur im Bericht.
// Budgets: tests/qa/budgets.json. Sie sind aus Messungen abgeleitet, Quelle steht jeweils dabei.
const fs = require('node:fs'), path = require('node:path');
const { launch, open, adapters, advance, qa, OUT, BUILD, ENGINE } = require('../../tools/qa/lib/harness.cjs');
const { play } = require('../../tools/qa/lib/walk.cjs');
const { suite, ROOT } = require('../../tools/qa/lib/checks.cjs');
const budgets = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/qa/budgets.json'), 'utf8'));
const entry = 'flight-07/Albuquerque-07.html', small = { context: { viewport: { width: 480, height: 270 } } };
(async () => {
  const c = suite('perf'), browser = await launch(), m = {};
  try {
    // ---- 1 Lecks über Neustarts ----
    const s = await open(browser, entry, { seed: 21, ...small });
    await adapters.flight.ready(s.page); await advance(s.page, 500);
    const heap = async () => { if (ENGINE !== 'chromium') return null; const cdp = await s.context.newCDPSession(s.page); await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.collectGarbage'); const r = await cdp.send('Performance.getMetrics'); await cdp.detach(); return Object.fromEntries(r.metrics.map(x => [x.name, x.value])); };
    const cycle = async n => { for (let i = 0; i < n; i++) { await s.page.keyboard.press('Space'); await advance(s.page, 400); await s.page.keyboard.press('KeyS'); await advance(s.page, 100); await s.page.keyboard.press('KeyR'); await advance(s.page, 100); } };
    await cycle(5); const a = await qa(s.page), ha = await heap();
    await cycle(40); const b = await qa(s.page), hb = await heap();
    m.restarts = { listeners: [a.listenerTotal, b.listenerTotal], audioNodes: [a.audio.nodes, b.audio.nodes], sourcesRunning: [a.audio.started - a.audio.ended, b.audio.started - b.audio.ended], games: [a.games, b.games], rafMax: b.rafMax,
      heapMiB: ha && [ha.JSHeapUsedSize, hb.JSHeapUsedSize].map(x => +(x / 1048576).toFixed(2)), domListeners: ha && [ha.JSEventListeners, hb.JSEventListeners], nodes: ha && [ha.Nodes, hb.Nodes] };
    const grown = Object.keys(b.listeners).filter(k => b.listeners[k] > (a.listeners[k] || 0)).map(k => k + ' ' + (a.listeners[k] || 0) + '→' + b.listeners[k]);
    m.restarts.grown = grown;
    c.check('perf.listener-stabil', '40 Neustarts melden keine zusätzlichen Listener an', b.listenerTotal - a.listenerTotal <= budgets.restart.listenerGrowth, a.listenerTotal + ' → ' + b.listenerTotal + ' · ' + grown.join(', '));
    c.check('perf.eine-bildschleife', 'Nach 45 Neustarts läuft genau eine Bildschleife', b.rafMax === 1, 'höchstens ' + b.rafMax + ' Rückrufe je Bild');
    c.check('perf.tonquellen-enden', 'Laufende Tonquellen wachsen nicht mit den Neustarts', (b.audio.started - b.audio.ended) - (a.audio.started - a.audio.ended) <= budgets.restart.runningSourcesGrowth, JSON.stringify(m.restarts.sourcesRunning) + ' laufend · erzeugte Knoten ' + a.audio.nodes + ' → ' + b.audio.nodes);
    c.check('perf.tonknoten-je-neustart', 'Je Neustart entstehen höchstens ' + budgets.restart.audioNodesPerRestart + ' neue Tonknoten', (b.audio.nodes - a.audio.nodes) / 40 <= budgets.restart.audioNodesPerRestart, ((b.audio.nodes - a.audio.nodes) / 40).toFixed(1) + ' je Neustart');
    if (ha) c.check('perf.speicher-neustarts', 'Speicher wächst über 40 Neustarts um höchstens ' + budgets.restart.heapGrowthMiB + ' MiB', (hb.JSHeapUsedSize - ha.JSHeapUsedSize) / 1048576 <= budgets.restart.heapGrowthMiB, m.restarts.heapMiB.join(' → ') + ' MiB');
    c.check('perf.fehlerfrei', 'Keine Fehler während der Neustarts', b.errors.length + s.log.pageErrors.length === 0, [...b.errors, ...s.log.pageErrors].join(' | '));
    await s.close();

    // ---- 2 Gleicher Flug bei verschiedenen Bildraten (Handflug, feste Eingaben) ----
    const trace = ['wait:400', 'key:KeyT', 'wait:200', 'key:Space', 'hold:Space:1800', 'wait:3000', 'hold:ArrowDown:600', 'wait:2400', 'key:KeyS', 'hold:Space:900', 'wait:3000', 'key:KeyM', 'wait:2000'];
    m.rates = {};
    for (const hz of budgets.frameRates.rates) {
      const r = await play(browser, { adapter: 'flight', entry, seed: 21, hz, trace, ...small });
      const st = r.final.st; m.rates[hz] = { x: +st.x.toFixed(2), alt: +st.alt.toFixed(2), t: +st.t.toFixed(2), phase: st.phase, bags: st.bags, findings: r.findings.map(f => f.kind) };
    }
    const vals = Object.values(m.rates), spread = k => Math.max(...vals.map(v => v[k])) - Math.min(...vals.map(v => v[k]));
    m.rateSpread = { x: +spread('x').toFixed(2), alt: +spread('alt').toFixed(2), t: +spread('t').toFixed(2) };
    c.check('perf.bildrate-ort', 'Flugort weicht zwischen den Bildraten um höchstens ' + budgets.frameRates.maxSpreadX + ' m ab', m.rateSpread.x <= budgets.frameRates.maxSpreadX, JSON.stringify(m.rates));
    c.check('perf.bildrate-hoehe', 'Flughöhe weicht zwischen den Bildraten um höchstens ' + budgets.frameRates.maxSpreadAlt + ' m ab', m.rateSpread.alt <= budgets.frameRates.maxSpreadAlt, JSON.stringify(m.rateSpread));
    c.check('perf.bildrate-uhr', 'Simulationszeit weicht um höchstens ' + budgets.frameRates.maxSpreadT + ' s ab', m.rateSpread.t <= budgets.frameRates.maxSpreadT, JSON.stringify(m.rateSpread));

    // ---- 3 Echtzeit: Laden und Bildzeiten (nur Messwerte) ----
    const t0 = Date.now(), rt = await open(browser, entry, { clock: false, seed: 21 });
    await rt.page.waitForFunction(() => window.HB && HB.abq && HB.abq.sim && document.getElementById('caption').textContent, null, { timeout: 20000 });
    m.loadMs = Date.now() - t0;
    const times = async secs => rt.page.evaluate(sec => new Promise(done => { const d = []; let last = performance.now(), end = last + sec * 1000; const f = now => { d.push(now - last); last = now; now < end ? requestAnimationFrame(f) : done(d.slice(1)); }; requestAnimationFrame(f); }), secs);
    const dist = d => { const x = d.slice().sort((p, q) => p - q), at = p => +x[Math.min(x.length - 1, Math.floor(p * x.length))].toFixed(1); return { frames: x.length, p50: at(.5), p95: at(.95), p99: at(.99), max: at(1) }; };
    m.frameMsGround = dist(await times(3)); await rt.page.keyboard.press('Space'); m.frameMsFlight = dist(await times(4));
    await rt.close();
    m.sizes = JSON.parse(fs.readFileSync(path.join(BUILD, 'manifest.json'), 'utf8')).targets.map(t => ({ id: t.id, KiB: Math.round(t.bytes / 1024) }));
    for (const t of m.sizes) if (budgets.sizeKiB[t.id]) c.check('perf.groesse.' + t.id, t.id + ' bleibt unter ' + budgets.sizeKiB[t.id] + ' KiB', t.KiB <= budgets.sizeKiB[t.id], t.KiB + ' KiB');
  } finally { await browser.close(); }
  fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'perf-measurements.json'), JSON.stringify(m, null, 1));
  console.log(JSON.stringify(m));
  c.done();
})().catch(e => { console.error(e); process.exitCode = 2; });
