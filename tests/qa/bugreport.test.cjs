#!/usr/bin/env node
// Prüft den eingebetteten Fehlerbericht an der gebauten Datei: Inhalt, kein Netz, keine Pfade, Startwert wiederholbar.
const fs = require('node:fs'), path = require('node:path');
const { launch, open, adapters, advance, BUILD } = require('../../tools/qa/lib/harness.cjs');
const { suite } = require('../../tools/qa/lib/checks.cjs');
(async () => {
  const c = suite('bugreport'), browser = await launch();
  const manifest = JSON.parse(fs.readFileSync(path.join(BUILD, 'manifest.json'), 'utf8'));
  try {
    const s = await open(browser, 'flight-07/Albuquerque-07.html', { seed: 11, context: { acceptDownloads: true } });
    await adapters.flight.ready(s.page);
    await advance(s.page, 600); await s.page.keyboard.press('Space'); await advance(s.page, 2500); await s.page.keyboard.press('KeyS'); await advance(s.page, 300);
    const before = (await s.page.evaluate(adapters.flight.state)).bags;
    const [download] = await Promise.all([s.page.waitForEvent('download', { timeout: 10000 }), s.page.keyboard.press('Control+Alt+KeyB')]);
    const file = await download.path(), text = fs.readFileSync(file, 'utf8'), r = JSON.parse(text);
    await advance(s.page, 200);
    const after = (await s.page.evaluate(adapters.flight.state)).bags;
    c.check('bugreport.datei', 'Strg+Alt+B speichert eine JSON-Datei', /^fehlerbericht-.*\.json$/.test(download.suggestedFilename()), download.suggestedFilename());
    c.check('bugreport.version', 'Bericht nennt Version und Fassung', r.build.version === manifest.version && r.build.target === 'flight-07', JSON.stringify(r.build));
    c.check('bugreport.startwert', 'Bericht nennt den Startwert der Simulation', r.seeds.length >= 1 && Number.isFinite(r.seeds.at(-1).seed) && r.reproduce === '?seed=' + r.seeds.at(-1).seed, JSON.stringify(r.seeds));
    c.check('bugreport.eingaben', 'Bericht enthält die letzten Eingaben und lesbare Schritte', r.inputs.some(e => e.code === 'Space') && r.inputs.some(e => e.code === 'KeyS') && r.steps.some(x => /Taste KeyS/.test(x)), JSON.stringify(r.steps));
    c.check('bugreport.zustand', 'Bericht enthält den Flugzustand', r.state.flight && r.state.flight.phase === 'fly' && r.state.flight.sandbags === before && r.state.flight.altitude > 1, JSON.stringify(r.state.flight));
    c.check('bugreport.einstellungen', 'Bericht enthält Fenster und Einstellungen', r.settings.width === 960 && r.settings.height === 540);
    c.check('bugreport.keine-pfade', 'Bericht enthält keinen Ordnerpfad', !/file:\/\/|\/home\/|\/Users\/|[A-Z]:\\\\/.test(text) && r.page.file === 'Albuquerque-07.html', text.match(/file:\/\/[^"]{0,60}|\/home\/[^"]{0,40}/)?.[0]);
    c.check('bugreport.kein-netz', 'Speichern löst keinen Netzabruf aus', s.log.network.length === 0, s.log.network.join(', '));
    c.check('bugreport.ohne-spielwirkung', 'Das Tastenkürzel löst keine Spielhandlung aus', after === before, 'Ballast ' + before + ' → ' + after);
    await s.close();
    // Derselbe Startwert über die Adresse
    const seed = r.seeds.at(-1).seed;
    const again = await open(browser, 'flight-07/Albuquerque-07.html', { seed: 99, query: '?seed=' + seed });
    await adapters.flight.ready(again.page); await advance(again.page, 300);
    const got = await again.page.evaluate(() => HBBugReport.collect().seeds.at(-1).seed);
    c.check('bugreport.nachstellen', '?seed= startet das Spiel mit dem Startwert aus dem Bericht', got === seed, got + ' statt ' + seed);
    await again.close();
    // Auftakt: Bericht ohne Flugzustand, aber mit Bildzustand
    const o = await open(browser, 'opening-10/Abheben-10.html', { seed: 3 });
    await adapters.opening.ready(o.page); await o.page.keyboard.press('Space'); await advance(o.page, 1500);
    const ro = await o.page.evaluate(() => HBBugReport.collect());
    c.check('bugreport.auftakt', 'Bericht im Auftakt nennt Version und Bildzustand', ro.build.target === 'opening-10' && !!ro.state.main && !!ro.state.main.shot && ro.inputs.some(e => e.code === 'Space'), JSON.stringify(ro.state.main));
    await o.close();
  } finally { await browser.close(); }
  c.done();
})().catch(e => { console.error(e); process.exitCode = 2; });
