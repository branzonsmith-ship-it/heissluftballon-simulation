#!/usr/bin/env node
// Prüfungen ohne Browser: Was würde veröffentlicht, was prüft die CI, stimmt das Merkmalsverzeichnis?
//   node tests/qa/static.test.cjs        (vorher: node tools/qa/build.cjs)
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const { suite, ROOT } = require('../../tools/qa/lib/checks.cjs');
const c = suite('static');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
const manifest = JSON.parse(read('dist/qa/build/manifest.json'));
const registry = JSON.parse(read('tests/qa/features.json'));

// 1 · Bau vollständig und mit Kennung
c.check('build.ohne-probleme', 'Bau meldet keine fehlenden Dateien', manifest.problems.length === 0, manifest.problems.join('; '));
for (const t of manifest.targets) {
  const html = read('dist/qa/build/' + t.entry);
  c.check('build.kennung.' + t.id, t.id + ' trägt die Versionskennung', html.includes('name="hb-build" content="' + manifest.version + '"'));
}

// 2 · Was die Pages-Veröffentlichung tatsächlich mitnimmt
const pages = read('.github/workflows/pages.yml');
const copied = (pages.match(/cp -r ([^\n]+?) _site\//) || [, ''])[1].split(/\s+/).filter(Boolean);
const shipped = f => copied.some(p => f === p || f.startsWith(p + '/'));
const sources = { 'flight-07': 'prototypes/d-albuquerque/index.html', 'opening-10': 'docs/feel/opening/rise.html', lessons: 'index.html' };
for (const [id, src] of Object.entries(sources)) c.check('pages.enthaelt-' + id, 'pages.yml veröffentlicht ' + id, shipped(src), 'kopiert wird nur: ' + copied.join(' '));

// 3 · Welche Prüfdateien laufen in einer Workflow-Datei des Zweigs
const workflows = fs.readdirSync(path.join(ROOT, '.github/workflows')).map(f => ({ f, text: read('.github/workflows/' + f) }));
const tests = tracked.filter(f => /\.test\.(c|m)?js$/.test(f) && !f.startsWith('tests/qa/'));
const old = workflows.filter(w => !/^(qa|release)/.test(w.f)), mine = workflows.filter(w => /^(qa|release)/.test(w.f));
const inOld = tests.filter(t => old.some(w => w.text.includes(t)));
const viaRunner = mine.some(w => w.text.includes('tools/qa/existing.cjs'));
c.check('ci.alle-pruefdateien', 'Allgemeine CI (ci.yml) führt alle Prüfdateien aus', inOld.length === tests.length, inOld.length + ' von ' + tests.length + ' · fehlend z. B. ' + tests.filter(t => !inOld.includes(t)).slice(0, 4).join(', '));
c.check('qa.alle-pruefdateien', 'QA-Workflow führt alle vorhandenen Prüfdateien aus', viaRunner, 'qa.yml muss tools/qa/existing.cjs aufrufen');
const browserTests = tracked.filter(f => /(feel\.cjs|rise\.test\.cjs|start\.test\.cjs|opening\/check\.cjs)$/.test(f));
c.check('ci.browserlaeufe-im-zweig', 'Browserprüfungen der Teams laufen in einem Workflow des Zweigs', browserTests.every(t => old.some(w => w.text.includes(t))), browserTests.join(', ') + ' stehen in keiner Workflow-Datei');

// 4 · Merkmalsverzeichnis: jedes Merkmal hat Kriterium und Prüfung, Belege sind im gebauten Produkt zu finden
const built = Object.fromEntries(manifest.targets.map(t => [t.id, read('dist/qa/build/' + t.entry)]));
for (const f of registry.features) {
  const where = f.target && built[f.target];
  if (!f.acceptance) c.check('registry.kriterium.' + f.id, f.id + ' hat ein Abnahmekriterium', false);
  if (['implemented', 'experimental'].includes(f.status)) {
    const missingTests = (f.tests || []).filter(t => !fs.existsSync(path.join(ROOT, t.split('#')[0])));
    c.check('registry.pruefung.' + f.id, f.id + ' nennt vorhandene Prüfungen', (f.tests || []).length > 0 && !missingTests.length, missingTests.join(', ') || 'keine Prüfung eingetragen');
    const lost = (f.evidence || []).filter(e => !where || !where.includes(e));
    c.check('registry.vorhanden.' + f.id, f.id + ' ist im gebauten Produkt vorhanden', !lost.length, 'fehlt in ' + f.target + ': ' + lost.join(' · '));
  }
  if (f.status === 'retired') {
    const back = (f.evidence || []).filter(e => where && where.includes(e));
    c.check('registry.entfernt.' + f.id, f.id + ' bleibt entfernt', !back.length, 'wieder da: ' + back.join(' · '));
  }
}
// 5 · Auftakt und Spiel: gibt es im Auftakt irgendeinen Weg ins Spiel?
c.check('integration.auftakt-fuehrt-ins-spiel', 'Auftakt 10 enthält einen Übergang zu Flug 07', /Albuquerque-07|d-albuquerque|HB\.abq\.start|flight-07/.test(built['opening-10'].replace(/<meta name="hb-target"[^>]*>/, '')), 'kein Verweis und kein eingebettetes Spiel');
c.done();
