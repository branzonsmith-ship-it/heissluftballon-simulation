#!/usr/bin/env node
// Fasst alle Ergebnisdateien aus dist/qa/report/ zu einer lesbaren Seite zusammen (report.html, report.json).
// Enthält auch den Vergleich des Merkmalsverzeichnisses mit einem früheren Stand:
//   node tools/qa/report.cjs [--against <git-ref>]
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const ROOT = path.resolve(__dirname, '../..'), OUT = process.env.QA_OUT || path.join(ROOT, 'dist/qa/report');
const BUILD = process.env.QA_BUILD || path.join(ROOT, 'dist/qa/build');
const load = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const manifest = load(path.join(BUILD, 'manifest.json')) || { version: 'unbekannt', targets: [] };
const suites = ['static', 'existing', 'journey', 'layout', 'bugreport', 'perf'].map(n => load(path.join(OUT, n + '.json'))).filter(Boolean);
const fuzz = load(path.join(OUT, 'fuzz/summary.json'));
const perf = load(path.join(OUT, 'perf-measurements.json')), visual = load(path.join(OUT, 'bildvergleich.json'));
const registry = load(path.join(ROOT, 'tests/qa/features.json')), known = load(path.join(ROOT, 'tests/qa/known-defects.json'));

// Merkmalsvergleich: was ist seit dem Vergleichsstand verschwunden, neu oder im Status geändert?
const i = process.argv.indexOf('--against'), ref = i > 0 ? process.argv[i + 1] : null;
let diff = null;
if (ref) {
  let old = { features: [] };
  try { old = JSON.parse(execFileSync('git', ['show', ref + ':tests/qa/features.json'], { cwd: ROOT, encoding: 'utf8' })); } catch { }
  const a = new Map(old.features.map(f => [f.id, f])), b = new Map(registry.features.map(f => [f.id, f]));
  diff = { against: ref,
    removed: [...a.keys()].filter(k => !b.has(k)),   // aus dem Verzeichnis gelöscht: nie zulässig, stattdessen status "retired"
    added: [...b.keys()].filter(k => !a.has(k)),
    changed: [...b.values()].filter(f => a.has(f.id) && a.get(f.id).status !== f.status).map(f => ({ id: f.id, from: a.get(f.id).status, to: f.status, retired_in: f.retired_in || null })) };
  diff.unexplained = [...diff.removed, ...diff.changed.filter(c => c.to === 'retired' && !c.retired_in).map(c => c.id)];
}
const rows = suites.flatMap(s => s.rows.map(r => ({ suite: s.suite, ...r })));
const count = st => rows.filter(r => r.status === st).length;
const summary = { version: manifest.version, commit: manifest.commit, branch: manifest.branch, ok: count('ok'), known: count('bekannt'), failed: count('FEHLER'), fixed: count('behoben?'),
  fuzzFindings: fuzz ? fuzz.length : null, features: registry.features.reduce((m, f) => (m[f.status] = (m[f.status] || 0) + 1, m), {}), diff };
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ summary, rows, fuzz, targets: manifest.targets.map(t => ({ id: t.id, bytes: t.bytes, files: t.files.length })) }, null, 1));
const colour = { ok: '#2a7', bekannt: '#b80', FEHLER: '#c33', 'behoben?': '#c33', ausgelassen: '#888' };
const table = (head, body) => `<table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${body.join('')}</table>`;
const html = `<!doctype html><html lang="de"><meta charset="utf-8"><title>Prüfbericht ${esc(manifest.version)}</title>
<style>body{font:15px/1.45 system-ui,sans-serif;max-width:1100px;margin:2em auto;padding:0 1em;color:#222}table{border-collapse:collapse;width:100%;margin:1em 0}td,th{border-bottom:1px solid #ddd;padding:4px 8px;text-align:left;vertical-align:top}th{font-weight:600}code{font-size:.9em}small{color:#666}</style>
<h1>Prüfbericht</h1><p>Version <code>${esc(manifest.version)}</code> · Commit <code>${esc(manifest.commit)}</code> · Zweig ${esc(manifest.branch)}</p>
<p><b>${summary.ok}</b> bestanden · <b>${summary.known}</b> bekannte Mängel · <b>${summary.failed}</b> neue Fehler · <b>${summary.fixed}</b> als behoben zu bestätigen${fuzz ? ` · <b>${fuzz.length}</b> Befunde der Zufallsbedienung` : ''}</p>
${visual ? `<h2>Bildvergleich</h2><p>${visual.errors} technische Fehler · ${visual.changes} Änderungen zur Freigabe · ${visual.added} neue Ansichten · ${visual.same} gleich. <a href="bildvergleich.html">Vergleichsblatt öffnen</a></p>` : ''}
${perf ? `<h2>Messwerte</h2><p>Laden ${perf.loadMs} ms · Bildzeit am Boden p50 ${perf.frameMsGround?.p50} ms, p95 ${perf.frameMsGround?.p95} ms · im Flug p50 ${perf.frameMsFlight?.p50} ms, p95 ${perf.frameMsFlight?.p95} ms · Abweichung zwischen Bildraten: ${perf.rateSpread?.x} m Ort, ${perf.rateSpread?.alt} m Höhe. Bildzeiten hängen vom Gerät ab.</p>` : ''}
<h2>Fassungen</h2>${table(['Ziel', 'Dateien', 'Größe'], manifest.targets.map(t => `<tr><td>${esc(t.title)} <small>${esc(t.entry)}</small></td><td>${t.files.length}</td><td>${(t.bytes / 1024).toFixed(0)} KiB</td></tr>`))}
<h2>Bekannte Mängel</h2>${table(['Nr.', 'Mangel', 'Blockiert Freigabe'], known.defects.map(d => `<tr><td>${d.id}</td><td>${esc(d.title)}</td><td>${d.blocks_release ? 'ja' : 'nein'}</td></tr>`))}
<h2>Merkmale</h2><p>${Object.entries(summary.features).map(([k, v]) => v + ' ' + k).join(' · ')}</p>
${diff ? `<p>Vergleich mit <code>${esc(diff.against)}</code>: ${diff.added.length} neu, ${diff.changed.length} geändert, ${diff.removed.length} gelöscht${diff.unexplained.length ? ' · <b style="color:#c33">ohne Begründung verschwunden: ' + esc(diff.unexplained.join(', ')) + '</b>' : ''}</p>` : ''}
${table(['Merkmal', 'Ziel', 'Status', 'Abnahme'], registry.features.map(f => `<tr><td>${esc(f.id)}<br><small>${esc(f.title)}</small></td><td>${esc(f.target)}</td><td>${esc(f.status)}${f.defect ? ' · ' + f.defect : ''}</td><td>${esc(f.acceptance)}</td></tr>`))}
<h2>Prüfungen</h2>${table(['Lauf', 'Prüfung', 'Ergebnis', 'Hinweis'], rows.filter(r => r.status !== 'ok').concat(rows.filter(r => r.status === 'ok')).map(r => `<tr><td>${esc(r.suite)}</td><td>${esc(r.id || r.file)}<br><small>${esc(r.title || '')}</small></td><td style="color:${colour[r.status] || '#222'}">${esc(r.status)}${r.defect ? ' · ' + r.defect : ''}</td><td><small>${esc(r.detail || r.note || '')}</small></td></tr>`))}
${fuzz && fuzz.length ? '<h2>Zufallsbedienung</h2>' + table(['Ziel', 'Startwert', 'Befund', 'Schritte', 'Datei'], fuzz.map(f => `<tr><td>${esc(f.target)}</td><td>${f.seed} · ${esc(f.layout)}</td><td>${esc(f.kind)}<br><small>${esc(f.detail)}</small></td><td>${f.steps}</td><td><code>${esc(f.file)}</code></td></tr>`)) : ''}
</html>`;
fs.writeFileSync(path.join(OUT, 'report.html'), html);
console.log(JSON.stringify(summary));
if (diff && diff.unexplained.length) { console.error('Merkmale ohne Begründung verschwunden: ' + diff.unexplained.join(', ')); process.exitCode = 1; }
