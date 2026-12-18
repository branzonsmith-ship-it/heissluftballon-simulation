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
html = html.replace('<script type="module" src="game/modules.mjs"></script>', '<script>globalThis.HB_ROOT = "./";</script>\n  <script type="module" src="game/modules.mjs"></script>');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.mkdirSync(path.join(out, 'game'), { recursive: true });
fs.copyFileSync(path.join(dir, 'game', 'modules.mjs'), path.join(out, 'game', 'modules.mjs'));
for (const f of ['wind/index.js', 'wind/profiles/albuquerque.json', 'parallax/index.js', 'parallax/geometry.js', 'sandbox/scenes/albuquerque.json', 'sandbox/assets/plates/index.json']) copy(f);
const scene = JSON.parse(fs.readFileSync(path.join(root, 'sandbox/scenes/albuquerque.json'), 'utf8'));
const pngs = new Set([...scene.rows.map((r) => r.plate + '.png'), 'balloon-b.png', 'balloon-c.png', 'balloon-d.png']);
for (const l of scene.layers) if (l.image && l.id !== 'plants-front') pngs.add(path.basename(l.image));
for (const p of pngs) copy('sandbox/assets/plates/' + p);
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); e.isDirectory() ? walk(f) : files.push(path.relative(out, f)); } })(out);
console.log(JSON.stringify(files));
