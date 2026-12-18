// Packt den Prototyp in EINE HTML-Datei (für Vorschau-Links): node prototypes/d-albuquerque/tools/bundle.js [ziel.html]
// Das Spiel selbst braucht keinen Build – index.html läuft direkt per Doppelklick.
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..');
const out = process.argv[2] || path.join(dir, 'dist', 'd-albuquerque.html');
let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
// Einzeldatei bleibt auch auf einem Webserver vom Projektordner unabhängig.
html = html.replace(/  <script type="module">[\s\S]*?<\/script>\n/,'');
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => {
  const code = fs.readFileSync(path.join(dir, src), 'utf8');
  return `<script>/* ${src} */\n${code.replace(/<\/script>/g, '<\\/script>')}\n</script>`;
});
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('geschrieben:', out, (html.length / 1024).toFixed(0) + ' KB');
