// Baut die Vorschau mit den echten Modulen als Ordner: node prototypes/d-albuquerque/tools/site.js [ziel]
// Klassische Skripte werden eingebettet; ES-Module, Profile, Szene und Bildplatten werden mitkopiert (HB_ROOT = './').
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..'), root = path.join(dir, '..', '..');
const out = process.argv[2] || path.join(dir, 'dist', 'site');
fs.rmSync(out, { recursive: true, force: true });
const copy = (rel) => { const to = path.join(out, rel); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(root, rel), to); };
let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => {
  const code = fs.readFileSync(path.join(dir, src), 'utf8');
  return `<script>/* ${src} */\n${code.replace(/<\/script>/g, '<\\/script>')}\n</script>`;
});
html = html.replace('</head>', '<script>globalThis.HB_ROOT = "./";</script></head>');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.mkdirSync(path.join(out, 'game'), { recursive: true });
fs.copyFileSync(path.join(dir, 'game', 'modules.mjs'), path.join(out, 'game', 'modules.mjs'));
for (const f of ['wind/index.js', 'wind/importer.js', 'parallax/index.js', 'parallax/geometry.js']) copy(f);
fs.copyFileSync(path.join(dir, 'game/ridge.webp'), path.join(out, 'game/ridge.webp'));
for (const file of require('./plates.cjs')) copy(file);
for(const file of Object.values(HB.abq.tune.localPlates)) {
  const dest=path.join(out,file);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.copyFileSync(path.join(dir,file),dest);
}
for (const id of Object.keys(HB.abq.tune.regions.places)) copy('wind/profiles/'+id+'.json');
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); e.isDirectory() ? walk(f) : files.push(path.relative(out, f)); } })(out);
console.log(JSON.stringify(files));
