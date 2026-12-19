#!/usr/bin/env node
// Führt jede vorhandene Prüfdatei der Teams aus, nicht nur die drei aus ci.yml.
// Neue Dateien nach dem Muster *.test.js|cjs|mjs werden automatisch mitgenommen.
//   node tools/qa/existing.cjs [--browser]   --browser nimmt auch die Playwright-Prüfungen der Teams dazu
const { execFileSync, spawnSync } = require('node:child_process'), path = require('node:path'), fs = require('node:fs');
const ROOT = path.resolve(__dirname, '../..'), OUT = process.env.QA_OUT || path.join(ROOT, 'dist/qa/report');
const BUILD = process.env.QA_BUILD || path.join(ROOT, 'dist/qa/build');
const files = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(f => /\.test\.(c|m)?js$/.test(f) && !f.startsWith('tests/qa/'));
// Prüfungen, die eine gebaute Datei und einen Browser brauchen.
const browser = { 'docs/feel/opening/rise.test.cjs': ['opening-10/Abheben-10.html'], 'docs/feel/opening/start.test.cjs': ['opening-09/Start-09.html'] };
const extra = ['docs/feel/opening/art/audit.cjs'];
const rows = [];
for (const f of [...files, ...extra]) {
  const needs = browser[f];
  if (needs && !process.argv.includes('--browser')) { rows.push({ file: f, status: 'ausgelassen', note: 'braucht Browser (--browser)' }); continue; }
  const args = needs ? [f, ...needs.map(n => path.join(BUILD, n))] : /^(docs\/feel\/opening\/(direction|wind)|wind\/test|parallax\/test)\//.test(f) ? ['--test', f] : [f];
  const t = Date.now(), r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout: 300000, env: { ...process.env, NODE_PATH: process.env.NODE_PATH || '' } });
  const ok = r.status === 0;
  rows.push({ file: f, status: ok ? 'ok' : 'FEHLER', ms: Date.now() - t, note: ok ? '' : (r.stderr || r.stdout || '').trim().split('\n').slice(-4).join(' | ').slice(0, 500) });
  console.log(ok ? 'ok     ' : 'FEHLER ', f, ok ? '' : rows.at(-1).note);
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'existing.json'), JSON.stringify({ suite: 'existing', rows }, null, 1));
const bad = rows.filter(r => r.status === 'FEHLER');
console.log(`existing: ${rows.filter(r => r.status === 'ok').length} ok · ${bad.length} Fehler · ${rows.filter(r => r.status === 'ausgelassen').length} ausgelassen`);
process.exitCode = bad.length ? 1 : 0;
