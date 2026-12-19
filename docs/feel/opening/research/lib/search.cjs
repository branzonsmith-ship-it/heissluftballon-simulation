// Lösungssuche in kleinen Steuerfamilien und Statistik der Lösungsmenge.
// Eine Familie bildet wenige Zahlen auf einen Plan ab (ein Heizstoß = Beginn und Dauer). Das Gitter wird
// vollständig geflogen. Ein Treffer ist ein Beweis der Lösbarkeit (Zeuge). Kein Treffer beweist nur:
// „keine Lösung in dieser Familie bei dieser Gitterweite“. Unmöglichkeit beweist erst bounds.cjs.
'use strict';
const S = require('./sim.cjs');
const P = require('./pilot.cjs');

const FAMILIES = {
  burn1: { events: 1, plan: (p) => ({ burns: [[p[0], p[1]]] }) },
  burn2: { events: 2, plan: (p) => ({ burns: [[p[0], p[1]], [p[0] + p[1] + p[2], p[3]]] }) },
  vent1burn1: { events: 2, plan: (p) => ({ vents: [[p[0], p[1]]], burns: [[p[0] + p[1] + p[2], p[3]]] }) },
  drop1: { events: 1, plan: (p) => ({ drops: [p[0]] }) },
  burn1drop1: { events: 2, plan: (p) => ({ burns: [[p[0], p[1]]], drops: [p[2]] }) },
};
const planOf = (fam, p) => FAMILIES[fam].plan(p);
const axisValue = (ax, i) => (ax[2] === 1 ? ax[0] : ax[0] + (ax[1] - ax[0]) * i / (ax[2] - 1));

// Vollständiges Gitter. axes: [[von, bis, anzahl], …] in Modellsekunden.
function grid(sc, fam, axes) {
  const dims = axes.map((a) => a[2]), total = dims.reduce((a, b) => a * b, 1), ok = new Uint8Array(total), reasons = {};
  let count = 0;
  for (let n = 0; n < total; n++) {
    const p = []; let r = n;
    for (let k = axes.length - 1; k >= 0; k--) { p[k] = axisValue(axes[k], r % dims[k]); r = Math.floor(r / dims[k]); }
    const res = S.fly(sc, planOf(fam, p));
    if (res.ok) { ok[n] = 1; count++; }
    reasons[res.reason] = (reasons[res.reason] || 0) + 1;
  }
  return { fam, axes, dims, total, ok, count, reasons };
}
// Zufallsstichprobe für Familien mit mehr als zwei Zahlen.
function sample(sc, fam, axes, n, seed) {
  const r = S.rng(seed), hits = [], reasons = {};
  for (let i = 0; i < n; i++) {
    const p = axes.map((a) => a[0] + (a[1] - a[0]) * r()), res = S.fly(sc, planOf(fam, p));
    if (res.ok) hits.push(p);
    reasons[res.reason] = (reasons[res.reason] || 0) + 1;
  }
  return { fam, axes, total: n, count: hits.length, hits, reasons };
}
// Inseln (getrennte Lösungsgebiete = grundverschiedene Lösungswege) und robuster Radius.
function analyse(g) {
  const { dims, ok, total, axes } = g, d = dims.length, stride = [];
  let s = 1; for (let k = d - 1; k >= 0; k--) { stride[k] = s; s *= dims[k]; }
  const coord = (n) => dims.map((m, k) => Math.floor(n / stride[k]) % m);
  const label = new Int32Array(total), sizes = [];
  for (let n = 0; n < total; n++) if (ok[n] && !label[n]) {
    const id = sizes.length + 1, stack = [n]; let size = 0; label[n] = id;
    while (stack.length) {
      const m = stack.pop(), c = coord(m); size++;
      for (let k = 0; k < d; k++) for (const e of [-1, 1]) { const v = c[k] + e; if (v < 0 || v >= dims[k]) continue; const q = m + e * stride[k]; if (ok[q] && !label[q]) { label[q] = id; stack.push(q); } }
    }
    sizes.push(size);
  }
  const allOk = (c, r) => { // alle Zellen im Würfel mit Halbkante r sind Lösungen
    const lo = c.map((v) => v - r), n = 2 * r + 1, cells = Math.pow(n, d);
    for (let q = 0; q < cells; q++) { let idx = 0, t = q; for (let k = d - 1; k >= 0; k--) { const v = lo[k] + t % n; t = Math.floor(t / n); if (v < 0 || v >= dims[k]) return false; idx += v * stride[k]; } if (!ok[idx]) return false; }
    return true;
  };
  let best = -1, radius = -1;
  for (let n = 0; n < total; n++) if (ok[n]) { const c = coord(n); let r = 0; while (r < 12 && allOk(c, r + 1)) r++; if (r > radius) { radius = r; best = n; } }
  const steps = axes.map((a) => (a[2] > 1 ? (a[1] - a[0]) / (a[2] - 1) : Infinity));
  return { area: g.count / total, islands: sizes.length, sizes: sizes.sort((a, b) => b - a), radius,
    best: best < 0 ? null : coord(best).map((i, k) => axisValue(axes[k], i)),
    tolerance: best < 0 ? 0 : Math.min(...steps) * (radius + 0.5) }; // s Modellzeit, halbe Zelle als Rand
}
// Erfolgsanteil eines Plans, wenn jeder Zeitpunkt und jede Dauer um ±err Modellsekunden danebenliegt.
function robustness(sc, plan, err, n, seed) {
  const r = S.rng(seed); let ok = 0;
  for (let i = 0; i < n; i++) if (S.fly(sc, P.shiftedPlan(plan, err, r)).ok) ok++;
  return ok / n;
}
// Lokale Verbesserung einer Stichprobenlösung: sucht den Plan mit größtem Erfolgsanteil unter Fehlern.
function robustBest(sc, fam, hits, err, seed) {
  let best = null, score = -1;
  for (const p of hits.slice(0, 12)) { const q = robustness(sc, planOf(fam, p), err, 16, seed); if (q > score) { score = q; best = p; } }
  return { best, score };
}

module.exports = { FAMILIES, planOf, grid, sample, analyse, robustness, robustBest };
