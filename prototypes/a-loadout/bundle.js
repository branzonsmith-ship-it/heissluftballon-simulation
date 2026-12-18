// Packt Prototyp A in EINE HTML-Datei (für Vorschau-Links). Start: node prototypes/a-loadout/bundle.js [ziel.html]
const fs = require('fs'), path = require('path');
const dir = __dirname, out = process.argv[2] || path.join(dir, 'vorschau.html');
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8').replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
  const code = fs.readFileSync(path.join(dir, src), 'utf8');
  return `<script>/* ${src} */\n${code.replace(/<\/script/gi, '<\\/script')}\n</script>`;
});
fs.writeFileSync(out, html);
console.log('geschrieben:', out, (html.length / 1024).toFixed(0) + ' KB');
