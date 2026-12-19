#!/usr/bin/env node
// Spielt die gebauten Dateien bis zu ihren Endpunkten und fragt dort: Hat der Mensch eine sinnvolle nächste Handlung?
// Regel: Ein Endzustand (die Zeit allein ändert nichts mehr) muss mindestens eine Handlung anbieten, die in einen
// Zustand führt, der weder schon besucht wurde noch vom ersten Bildschirm aus direkt erreichbar ist.
// »Noch einmal dasselbe« zählt nicht als Fortsetzung. Bewusste Enden werden in tests/qa/features.json eingetragen.
const { launch } = require('../../tools/qa/lib/harness.cjs');
const { play, perform } = require('../../tools/qa/lib/walk.cjs');
const { suite } = require('../../tools/qa/lib/checks.cjs');
(async () => {
  const c = suite('journey'), browser = await launch();
  try {
    // ---- Auftakt 10 ----
    const o = { adapter: 'opening', entry: 'opening-10/Abheben-10.html', seed: 7, layout: 'laptop' };
    // In kleinen Schritten warten, damit jeder Zwischenzustand als besucht gilt. Einblendungen (Info, freies Bild) zählen nicht als Fortschritt.
    const core = sig => sig.split('·').slice(0, 2).join('·');
    const toEnd = ['key:Space', ...Array(18).fill('wait:500')];
    const end = await play(browser, { ...o, trace: toEnd });
    c.check('opening-10.erreicht-abheben', 'Ein Heizstoß führt zum Abheben', end.final.st.shot === 'lifted' && !end.findings.length, JSON.stringify(end.final.st) + JSON.stringify(end.findings));
    const visited = new Set(end.visited.map(v => core(v.sig))); visited.add(core(end.final.sig));
    const lateral = new Set();
    for (const a of ['click:sonde', 'click:ridge', 'click:about', 'click:lift']) lateral.add(core((await play(browser, { ...o, trace: [a] })).final.sig));
    const offers = [];
    for (const a of ['click:verb', 'click:sonde', 'click:ridge', 'click:about', 'key:Space', 'key:Enter', 'key:ArrowRight', 'key:KeyR', 'tap:0.500:0.400']) {
      const r = await play(browser, { ...o, trace: [...toEnd, a, 'wait:1500'] });
      offers.push({ a, to: r.final.sig, onward: !visited.has(core(r.final.sig)) && !lateral.has(core(r.final.sig)) });
    }
    c.check('opening-10.weiter-nach-abheben', 'Nach dem Abheben gibt es eine Handlung, die weiterführt', offers.some(x => x.onward),
      'Endzustand ' + end.final.sig + ' · ' + offers.map(x => x.a + '→' + x.to).join(', '));

    // ---- Flug 07 ----
    const f = { adapter: 'flight', entry: 'flight-07/Albuquerque-07.html', seed: 7, layout: 'laptop' };
    const up = await play(browser, { ...f, trace: ['wait:1000', 'key:Space', 'wait:3000'] });
    c.check('flight-07.hebt-ab', 'Leertaste hebt ab', up.final.st.phase === 'fly' && up.final.st.alt > 5 && !up.findings.length, JSON.stringify(up.findings));
    const bag = await play(browser, { ...f, trace: ['wait:1000', 'key:Space', 'wait:3000', 'key:KeyS', 'wait:200'] });
    c.check('flight-07.sandsack', 'S wirft einen Sandsack', bag.final.st.bags === up.final.st.bags - 1);
    await (async () => {
      const { open, adapters, advance } = require('../../tools/qa/lib/harness.cjs');
      const s = await open(browser, f.entry, { seed: 7 }); await adapters.flight.ready(s.page);
      await advance(s.page, 1000);
      const missing = await s.page.evaluate(adapters.flight.assets);
      c.check('flight-07.bildplatten-geladen', 'Alle Bildplatten der Einzeldatei sind geladen', missing.length === 0, missing.join(' · ')); await s.page.keyboard.press('Space'); await advance(s.page, 3000);
      const before = (await s.page.evaluate(adapters.flight.state)).bags;
      await s.page.keyboard.press('Control+KeyS'); await advance(s.page, 200);
      const after = (await s.page.evaluate(adapters.flight.state)).bags; await s.close();
      c.check('flight-07.strg-taste-ohne-wirkung', 'Strg+S (Seite speichern) löst keine Spielhandlung aus', after === before, 'Ballast ' + before + ' → ' + after + ' Säcke');
    })();
    for (const [name, trace] of [['am-boden', ['wait:500']], ['im-flug', ['key:Space', 'wait:4000']], ['in-der-karte', ['key:KeyK', 'wait:300']], ['im-hangar', ['key:KeyG', 'wait:300']], ['in-der-flugwahl', ['key:KeyF', 'wait:300']], ['in-einer-uebung', ['key:Digit1', 'wait:800']],
      // Ganzer Flug: die eingebaute Vorführung (A) landet nach rund 80 s Spielzeit, danach steht die Auswertung.
      ['nach-der-landung', ['key:KeyA', 'wait:110000']],
      // Ein Heizstoß, dann nichts mehr: der Ballon treibt links aus der Karte, das Spiel endet mit »weg« und zeigt die Auswertung.
      ['nach-dem-abtreiben', ['key:Space', 'wait:150000']], ['in-der-wiederholung', ['key:KeyA', 'wait:110000', 'key:KeyL', 'wait:1000']]]) {
      const r = await play(browser, { ...f, trace, recover: ['Escape', 'Escape', 'KeyR'], recovered: s => s && s.phase === 'scout' && !s.menu && !s.hangar && !s.chart && !s.playback });
      c.check('flight-07.neustart-' + name, 'Esc, Esc, R führt ' + name.replaceAll('-', ' ') + ' zurück an den Start', !r.findings.length, JSON.stringify(r.findings));
    }
    // ---- Flug 07 bis zum Ende. Die Vorführung fliegt, die Prüfung fragt am Ende dasselbe wie beim Auftakt: Geht es weiter? ----
    await (async () => {
      const { open, adapters, advance, qa } = require('../../tools/qa/lib/harness.cjs');
      const s = await open(browser, f.entry, { seed: 7 }); await adapters.flight.ready(s.page);
      const state = () => s.page.evaluate(adapters.flight.state), sig = async () => adapters.flight.signature(await state());
      await advance(s.page, 1000); const first = await sig();
      await s.page.keyboard.press('KeyA');
      let st, n = 0; do { await advance(s.page, 2000, 50); st = await state(); } while (++n < 150 && !(st.phase === 'done' && st.resultShown));
      const end = adapters.flight.signature(st), errors = (await qa(s.page)).errors;
      c.check('flight-07.vorfuehrung-bis-auswertung', 'Die Vorführung (A) fliegt einen ganzen Flug bis zur Auswertung', st.phase === 'done' && st.resultShown && st.result === 'landed' && !errors.length,
        'nach ' + n * 2 + ' s Spielzeit: ' + end + ' · Ausgang ' + st.result + ' · ' + JSON.stringify(errors));
      const offers = [];
      await perform(s.page, 'click:b-replay', false, 1000 / 60); await advance(s.page, 1500, 50); offers.push({ a: 'Wiederholung', to: await sig() });
      await s.page.keyboard.press('KeyL'); await advance(s.page, 1500, 50); const back = await sig();
      c.check('flight-07.wiederholung-endet', 'L beendet die Wiederholung und zeigt wieder die Auswertung', offers[0].to !== end && back === end, 'Wiederholung ' + offers[0].to + ' · danach ' + back + ' · erwartet ' + end);
      await perform(s.page, 'click:b-wind-day', false, 1000 / 60); await advance(s.page, 1500, 50); offers.push({ a: 'Neuer Wind', to: await sig() });
      await s.close();
      c.check('flight-07.weiter-nach-landung', 'Nach der Landung gibt es eine Handlung, die weiterführt', offers.some(x => x.to !== first && x.to !== end),
        'Endzustand ' + end + ' · ' + offers.map(x => x.a + '→' + x.to).join(', '));
    })();
  } finally { await browser.close(); }
  c.done();
})().catch(e => { console.error(e); process.exitCode = 2; });
