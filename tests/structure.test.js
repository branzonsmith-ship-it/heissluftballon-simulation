// Prüft, dass jede Datei in src/ auch in index.html eingebunden ist (und umgekehrt).
// Häufigster Fehler beim Hinzufügen eines Moduls ohne Build-Schritt.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const included = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(path.join(root, dir))) {
    const p = path.join(dir, f);
    if (fs.statSync(path.join(root, p)).isDirectory()) walk(p);
    else if (p.endsWith('.js')) files.push(p.split(path.sep).join('/'));
  }
})('src');
const missing = files.filter((f) => !included.includes(f));
const dangling = included.filter((f) => !files.includes(f));
if (missing.length || dangling.length) {
  if (missing.length) console.log('✗ Nicht in index.html eingebunden:', missing.join(', '));
  if (dangling.length) console.log('✗ In index.html, aber Datei fehlt:', dangling.join(', '));
  process.exit(1);
}
if (included.indexOf('src/main.js') !== included.length - 1) { console.log('✗ src/main.js muss als letztes Skript geladen werden'); process.exit(1); }
console.log(`✓ Alle ${files.length} Skripte eingebunden, main.js zuletzt.`);
