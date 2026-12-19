// Kleine Prüfliste mit Buchführung über bekannte Mängel.
// Jede Prüfung hat eine feste Kennung. Steht sie in tests/qa/known-defects.json, zählt ihr Scheitern als
// »bekannt« und färbt den normalen Lauf nicht rot. Im Freigabelauf (QA_RELEASE=1) blockiert jeder bekannte
// Mangel mit "blocks_release": true. Besteht eine als bekannt geführte Prüfung plötzlich, schlägt der Lauf fehl,
// bis der Eintrag entfernt ist. So verschwindet kein Mangel stillschweigend aus der Liste.
const fs = require('node:fs'), path = require('node:path');
const ROOT = path.resolve(__dirname, '../../..');
const OUT = process.env.QA_OUT || path.join(ROOT, 'dist/qa/report');
const known = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/qa/known-defects.json'), 'utf8')).defects;
function suite(name) {
  const rows = [];
  return {
    check(id, title, ok, detail = '') {
      const k = known.find(d => d.checks.includes(id));
      const status = ok ? (k ? 'behoben?' : 'ok') : (k ? 'bekannt' : 'FEHLER');
      rows.push({ id, title, status, detail: String(detail).slice(0, 600), defect: k ? k.id : null, blocks: !!(k && k.blocks_release) });
      console.log((status + '       ').slice(0, 9), id.padEnd(28), title, detail && !ok ? '· ' + String(detail).slice(0, 220) : '');
      return ok;
    },
    done() {
      fs.mkdirSync(OUT, { recursive: true });
      fs.writeFileSync(path.join(OUT, name + '.json'), JSON.stringify({ suite: name, rows }, null, 1));
      const release = !!process.env.QA_RELEASE;
      const bad = rows.filter(r => r.status === 'FEHLER' || r.status === 'behoben?' || (release && r.status === 'bekannt' && r.blocks));
      const count = s => rows.filter(r => r.status === s).length;
      console.log(`${name}: ${count('ok')} ok · ${count('bekannt')} bekannt · ${count('FEHLER')} neu · ${count('behoben?')} behoben?` + (release ? ' · Freigabelauf' : ''));
      process.exitCode = bad.length ? 1 : 0;
      return rows;
    },
  };
}
module.exports = { suite, known, ROOT, OUT };
