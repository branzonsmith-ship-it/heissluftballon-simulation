// node docs/feel/opening/research/bundle.cjs [ziel.js] · packt die Bibliothek in EINE klassische Skriptdatei für den Browser.
// Im Browser vorher laden: src/state.js, src/physics/constants.js, atmosphere.js, balloon.js (HB muss existieren).
// Danach steht globalThis.FlightResearch = { K, S, P, B, Q, CF } bereit. Keine Node-Schnittstellen im Ergebnis.
// S.realWind gibt es dort nicht; ein Windfeld-Objekt mit wind(x,h,t) direkt als scenario({wind}) übergeben.
'use strict';
const fs = require('fs'), path = require('path');
const FILES = ['tuning.js', 'lib/sim.cjs', 'lib/pilot.cjs', 'lib/bounds.cjs', 'lib/search.cjs', 'lib/counterfactual.cjs'];
function build() {
  const parts = FILES.map((f) => `mods[${JSON.stringify(path.basename(f))}] = function (module, exports, require, __dirname) {\n${fs.readFileSync(path.join(__dirname, f), 'utf8')}\n};`);
  return `// Erzeugt von docs/feel/opening/research/bundle.cjs. Nicht von Hand ändern.\n(function () {\n  var mods = {}, cache = {};\n` +
    `  function req(name) {\n    if (name === 'path') return { join: function () { return Array.prototype.join.call(arguments, '/'); } };\n` +
    `    var key = String(name).split('/').pop();\n    if (!mods[key]) return {}; // gemeinsame Physik ist bereits per <script> geladen\n` +
    `    if (!cache[key]) { var m = { exports: {} }; cache[key] = m; mods[key](m, m.exports, req, ''); }\n    return cache[key].exports;\n  }\n` +
    parts.join('\n') +
    `\n  globalThis.FlightResearch = { K: req('tuning.js'), S: req('sim.cjs'), P: req('pilot.cjs'), B: req('bounds.cjs'), Q: req('search.cjs'), CF: req('counterfactual.cjs') };\n})();\n`;
}
if (require.main === module) { const out = process.argv[2] || 'flight-research.js'; fs.writeFileSync(out, build()); console.log('→ ' + out); }
module.exports = { build, FILES };
