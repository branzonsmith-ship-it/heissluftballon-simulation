#!/usr/bin/env node
// Baut jede auslieferbare Fassung nach dist/qa/build/ und schreibt ein Manifest mit Prüfsummen.
//   node tools/qa/build.cjs [zielordner] [--verify]
// Die vorhandenen Bauprogramme der Teams werden unverändert aufgerufen. Dieses Programm fügt nur
// die Versionskennung (und den lokalen Fehlerbericht) hinzu und prüft, dass nichts fehlt.
// --verify baut zweimal und vergleicht jede Prüfsumme: derselbe Commit muss dieselben Bytes ergeben.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { execFileSync } = require('node:child_process');
// QA_ROOT baut einen anderen Quellstand (zum Beispiel einen Arbeitsbaum der letzten Freigabe) mit diesem Werkzeug.
const ROOT = path.resolve(process.env.QA_ROOT || path.join(__dirname, '../..'));
const args = process.argv.slice(2), verify = args.includes('--verify'), allowMissing = args.includes('--allow-missing');
const OUT = path.resolve(args.find(a => !a.startsWith('--')) || path.join(ROOT, 'dist/qa/build'));
const git = (...a) => { try { return execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { return ''; } };
const node = (script, ...a) => execFileSync(process.execPath, [path.join(ROOT, script), ...a], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]).sort();

// Kennung: Datum des Commits und Kurzhash. Kein Zeitpunkt des Bauens, sonst wäre der Bau nicht wiederholbar.
function version() {
  const commit = process.env.QA_COMMIT || git('rev-parse', 'HEAD');
  const date = (git('show', '-s', '--format=%cs', 'HEAD') || '0000-00-00').replaceAll('-', '');
  const dirty = git('status', '--porcelain', '--untracked-files=no') ? '-geaendert' : '';
  return { id: date + '-' + (commit.slice(0, 7) || 'unbekannt') + dirty, commit, branch: process.env.QA_BRANCH || git('rev-parse', '--abbrev-ref', 'HEAD'), dirty: !!dirty };
}

// Die Fassungen. entry = Datei, die ein Mensch öffnet. requires = Quelltextstellen, die in der fertigen Datei
// wiederzufinden sein müssen (schützt vor stillem Weglassen von Modulen, Profilen und Bildern).
const TARGETS = [
  { id: 'flight-07', kind: 'single', entry: 'Albuquerque-07.html', adapter: 'flight', title: 'Flug 07 · Einzeldatei',
    build: dir => node('prototypes/d-albuquerque/tools/bundle.js', path.join(dir, 'Albuquerque-07.html')),
    requires: ['HB_PACKAGE', 'wind/index.js', 'parallax/index.js', 'wind/profiles/albuquerque.json', 'wind/profiles/coast.json', 'wind/profiles/cappadocia.json', 'data:image/webp;base64,'] },
  { id: 'flight-07-web', kind: 'folder', entry: 'index.html', adapter: 'flight', title: 'Flug 07 · Webordner', needsServer: true,
    build: dir => node('prototypes/d-albuquerque/tools/site.js', dir),
    files: ['game/modules.mjs', 'wind/index.js', 'wind/importer.js', 'parallax/index.js', 'parallax/geometry.js', 'wind/profiles/albuquerque.json', 'wind/profiles/coast.json', 'wind/profiles/cappadocia.json'] },
  { id: 'opening-10', kind: 'single', entry: 'Abheben-10.html', adapter: 'opening', title: 'Auftakt 10 · Abheben und Messfahrt',
    build: dir => node('docs/feel/opening/rise.cjs', path.join(dir, 'Abheben-10.html')), requires: ['launchTen', 'studioData', 'data:image/webp;base64,'] },
  { id: 'opening-09', kind: 'single', entry: 'Start-09.html', adapter: 'opening', title: 'Auftakt 09 · Die erste Handbreit',
    build: dir => node('docs/feel/opening/start.cjs', path.join(dir, 'Start-09.html')), requires: ['data:image/'] },
  { id: 'studio-08', kind: 'single', entry: 'Regie-08.html', adapter: 'opening', title: 'Schnittplatz 08 · Regieprobe', internal: true,
    build: dir => node('docs/feel/opening/build.cjs', path.join(dir, 'Regie-08.html')), requires: [] },
  { id: 'lessons', kind: 'folder', entry: 'index.html', adapter: 'lessons', title: 'Lehrtafeln I–VIII',
    build: dir => { for (const f of ['index.html', 'src', 'styles', 'assets']) fs.cpSync(path.join(ROOT, f), path.join(dir, f), { recursive: true }); },
    files: ['src/main.js', 'styles/theme.css', 'styles/plate.css'] },
];

const bugreport = fs.existsSync(path.join(__dirname, 'bugreport.js')) ? fs.readFileSync(path.join(__dirname, 'bugreport.js'), 'utf8') : '';
function stamp(file, v, target) {
  let html = fs.readFileSync(file, 'utf8');
  const meta = `<meta name="hb-build" content="${v.id}"><meta name="hb-target" content="${target.id}">`;
  if (!/<meta charset[^>]*>/i.test(html)) throw Error('Kein <meta charset> in ' + file);
  html = html.replace(/<meta charset[^>]*>/i, m => m + '\n' + meta);
  if (bugreport && !process.env.QA_NO_BUGREPORT) {
    const tag = '<script>/* tools/qa/bugreport.js */\n' + bugreport.replace(/<\/script/gi, '<\\/script') + '\n</script>';
    html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, () => tag + '\n</head>') : html.replace(/<body[^>]*>/i, m => m + tag);
  }
  fs.writeFileSync(file, html);
}

// Jede lokale Datei, auf die eine HTML-Datei verweist, muss im Ordner liegen.
function references(dir, entry) {
  const html = fs.readFileSync(path.join(dir, entry), 'utf8'), missing = [];
  for (const m of html.matchAll(/(?:src|href)="([^"#?]+)"/g)) {
    const ref = m[1]; if (/^(data:|https?:|mailto:|#|javascript:)/.test(ref)) continue;
    if (!fs.existsSync(path.join(dir, path.dirname(entry), ref))) missing.push(ref);
  }
  return missing;
}

function build(out) {
  const v = version(), problems = [], targets = [];
  fs.rmSync(out, { recursive: true, force: true });
  for (const t of TARGETS) {
    const dir = path.join(out, t.id); fs.mkdirSync(dir, { recursive: true });
    try { t.build(dir); } catch (e) {
      fs.rmSync(dir, { recursive: true, force: true });
      // Ältere Stände kennen manche Fassung noch nicht. Nur mit --allow-missing ist das kein Fehler.
      if (!allowMissing) problems.push(t.id + ': Bau fehlgeschlagen · ' + e.message.split('\n')[0]); else console.log(t.id.padEnd(15), 'in diesem Stand nicht vorhanden');
      continue;
    }
    const entry = path.join(dir, t.entry);
    if (!fs.existsSync(entry)) { problems.push(t.id + ': Einstieg ' + t.entry + ' fehlt'); continue; }
    stamp(entry, v, t);
    const html = fs.readFileSync(entry, 'utf8');
    for (const need of t.requires || []) if (!html.includes(need)) problems.push(t.id + ': »' + need + '« fehlt in ' + t.entry);
    for (const f of t.files || []) if (!fs.existsSync(path.join(dir, f))) problems.push(t.id + ': Datei ' + f + ' fehlt');
    for (const ref of references(dir, t.entry)) problems.push(t.id + ': ' + t.entry + ' verweist auf fehlende Datei ' + ref);
    if (t.kind === 'single' && /<script[^>]+src=|<link[^>]+href=(?!"data:)/i.test(html)) problems.push(t.id + ': Einzeldatei lädt noch fremde Dateien nach');
    const files = walk(dir).map(f => { const buf = fs.readFileSync(f); return { path: path.relative(out, f).split(path.sep).join('/'), bytes: buf.length, sha256: sha(buf) }; });
    targets.push({ id: t.id, title: t.title, kind: t.kind, adapter: t.adapter, entry: t.id + '/' + t.entry, internal: !!t.internal, needsServer: !!t.needsServer,
      bytes: files.reduce((a, f) => a + f.bytes, 0), files });
  }
  const manifest = { version: v.id, commit: v.commit, branch: v.branch, dirty: v.dirty, node: process.versions.node.split('.')[0], targets, problems };
  manifest.digest = sha(JSON.stringify(targets.map(t => t.files)));
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
  return manifest;
}

const first = build(OUT);
for (const t of first.targets) console.log(t.id.padEnd(15), String(t.files.length).padStart(3), 'Dateien', (t.bytes / 1024).toFixed(0).padStart(6), 'KiB');
console.log('Version', first.version, '· Prüfsumme', first.digest.slice(0, 16));
if (verify) {
  const second = build(OUT + '-zweitbau');
  const a = JSON.stringify(first.targets), b = JSON.stringify(second.targets);
  fs.rmSync(OUT + '-zweitbau', { recursive: true, force: true });
  if (a !== b) { first.problems.push('Bau nicht wiederholbar: zweiter Durchlauf ergibt andere Prüfsummen'); }
  else console.log('Zweiter Bau bytegleich.');
}
if (first.problems.length) { console.error('FEHLER\n - ' + first.problems.join('\n - ')); process.exit(1); }
