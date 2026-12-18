// Eine eigenständige HTML-Datei mit den Originalmodulen und Bildplatten. Kein Server nötig.
// node prototypes/d-albuquerque/tools/bundle.js [ziel.html]
const fs = require('node:fs'), path = require('node:path');
const dir = path.join(__dirname, '..'), root = path.join(dir, '..', '..');
const out = process.argv[2] || path.join(dir, 'dist', 'd-albuquerque.html');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const moduleURL = code => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
const geometry = moduleURL(read('parallax/geometry.js'));
const pack = {
  'wind/index.js': moduleURL(read('wind/index.js')),
  'parallax/index.js': moduleURL(read('parallax/index.js').replaceAll("'./geometry.js'", JSON.stringify(geometry))),
};
for (const name of ['wind/profiles/albuquerque.json', 'sandbox/scenes/albuquerque.json', 'sandbox/assets/plates/index.json']) {
  pack[name] = JSON.parse(read(name));
}
const scene = pack['sandbox/scenes/albuquerque.json'];
const images = new Set(scene.rows.map(r => 'assets/plates/' + r.plate + '.png'));
for (const layer of scene.layers) if (layer.image && layer.id !== 'plants-front') images.add(layer.image);
for (const letter of 'bcd') images.add('assets/plates/balloon-' + letter + '.png');
for (const name of images) {
  pack[name] = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'sandbox', name), 'base64');
}

const escape = source => source.replace(/<\/script/gi, '<\\/script');
let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
  const code = fs.readFileSync(path.join(dir, src), 'utf8');
  return `<script>/* ${src} */\n${escape(code)}\n</script>`;
});
const adapter = fs.readFileSync(path.join(dir, 'game/modules.mjs'), 'utf8');
html = html.replace('<head>', () => `<head>\n  <script>globalThis.HB_PACKAGE = ${escape(JSON.stringify(pack))};</script>`);
html = html.replace('<script type="module" src="game/modules.mjs"></script>',
  () => `<script type="module">\n${escape(adapter)}\n</script>`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('geschrieben', out, (Buffer.byteLength(html) / 1024 / 1024).toFixed(1), 'MiB');
