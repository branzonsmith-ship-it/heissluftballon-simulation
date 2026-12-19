// Kontrafaktische Wiederholung: die kleinste glaubhafte Änderung an den Eingaben, die den Flug gelingen lässt.
// Eingabe ist ein Szenario und die aufgezeichnete Bitmaske (run().mask). Umgebung, Wind und Startzustand
// bleiben identisch; beide Bahnen werden zum Schluss im Referenzrechenwerk ('real') neu geflogen.
'use strict';
const S = require('./sim.cjs');
const { K, C } = S;

const clone = (p) => ({ burns: p.burns.map((b) => b.slice()), vents: p.vents.map((b) => b.slice()), drops: p.drops.slice() });
function candidates(plan, d, failT) { // alle Änderungen der Größe d (Modellsekunden)
  const out = [];
  for (const [kind, list, word] of [['burn', plan.burns, 'Heizstoß'], ['vent', plan.vents, 'Ventilzug']]) list.forEach((ev, i) => {
    if (ev[0] > failT) return;
    for (const sg of [-1, 1]) {
      let q = clone(plan); q[kind + 's'][i][0] = Math.max(0, ev[0] + sg * d);
      out.push({ kind, op: 'shift', index: i, delta: sg * d, plan: q, text: `${word} ${i + 1} beginnt ${d.toFixed(1)} s ${sg < 0 ? 'früher' : 'später'}` });
      if (ev[1] + sg * d > K.dt) { q = clone(plan); q[kind + 's'][i][1] = ev[1] + sg * d; out.push({ kind, op: 'stretch', index: i, delta: sg * d, plan: q, text: `${word} ${i + 1} dauert ${d.toFixed(1)} s ${sg < 0 ? 'kürzer' : 'länger'}` }); }
    }
  });
  plan.drops.forEach((t, i) => { for (const sg of [-1, 1]) { const q = clone(plan); q.drops[i] = Math.max(0, t + sg * d); out.push({ kind: 'drop', op: 'shift', index: i, delta: sg * d, plan: q, text: `Ballast ${i + 1} fällt ${d.toFixed(1)} s ${sg < 0 ? 'früher' : 'später'}` }); } });
  for (let t = Math.max(0, failT - 60); t < failT; t += 3) { const q = clone(plan); q.burns.push([t, d]); q.burns.sort((a, b) => a[0] - b[0]); out.push({ kind: 'burn', op: 'insert', index: -1, delta: d, at: t, plan: q, cost: d + 1, text: `ein zusätzlicher Heizstoß von ${d.toFixed(1)} s bei ${t.toFixed(0)} s` }); }
  return out;
}
function find(sc, mask) {
  const base = S.run(sc, mask), plan = S.maskToPlan(mask);
  if (base.ok) return { already: true, base };
  let hit = null;
  const steps = K.counterfactual.steps;
  for (let k = 0; k < steps.length && !hit; k++) {
    const pool = candidates(plan, steps[k], base.tEnd).filter((c) => S.fly(sc, c.plan).ok);
    if (!pool.length) continue;
    pool.sort((a, b) => (a.cost ?? Math.abs(a.delta)) - (b.cost ?? Math.abs(b.delta)) || ['shift', 'stretch', 'insert'].indexOf(a.op) - ['shift', 'stretch', 'insert'].indexOf(b.op));
    hit = pool[0];
    if (hit.op !== 'insert') { // Größe zwischen dem letzten Fehlschlag und dem Treffer eingrenzen
      let lo = k ? steps[k - 1] : 0, hi = steps[k];
      for (let n = 0; n < 8; n++) { const mid = (lo + hi) / 2, c = candidates(plan, mid, base.tEnd).find((q) => q.kind === hit.kind && q.op === hit.op && q.index === hit.index && Math.sign(q.delta) === Math.sign(hit.delta)); if (c && S.fly(sc, c.plan).ok) { hi = mid; hit = c; } else lo = mid; }
    }
  }
  return { already: false, base, plan, hit };
}
// Beide Bahnen im Referenzrechenwerk; wo und warum sie auseinanderlaufen.
function compare(sc, maskA, planB) {
  const every = 6, a = S.run(sc, maskA, { engine: 'real', record: every }), b = S.fly(sc, planB, { engine: 'real', record: every });
  const n = Math.min(a.rec.t.length, b.rec.t.length);
  let ctl = null, div = null, maxDh = 0;
  for (let i = 0; i < n; i++) {
    if (ctl == null && a.rec.bits[i] !== b.rec.bits[i]) ctl = i;
    const dh = Math.abs(a.rec.h[i] - b.rec.h[i]);
    if (div == null && dh > K.counterfactual.diverge) div = i;
    if (dh > maxDh) maxDh = dh;
  }
  const last = n - 1, s = S.initial(sc), tab = S.air(sc.groundTemp, a.rec.h[last]);
  const liftPerK = (tab.p / (C.R_AIR * a.rec.T[last] * a.rec.T[last])) * sc.volume; // kg Tragkraft je Kelvin
  return { failed: { ok: a.ok, reason: a.reason, tEnd: a.tEnd }, fixed: { ok: b.ok, reason: b.reason, tEnd: b.tEnd },
    controlsDifferAt: ctl == null ? null : a.rec.t[ctl], pathsDivergeAt: div == null ? null : a.rec.t[div], lag: ctl != null && div != null ? a.rec.t[div] - a.rec.t[ctl] : null,
    atFailure: { t: a.rec.t[last], dh: b.rec.h[last] - a.rec.h[last], dvy: b.rec.vy[last] - a.rec.vy[last], dT: b.rec.T[last] - a.rec.T[last], liftKg: (b.rec.T[last] - a.rec.T[last]) * liftPerK },
    maxDh, startMass: s.mass };
}
function explain(sc, mask) {
  const f = find(sc, mask);
  if (f.already) return { already: true };
  if (!f.hit) return { already: false, found: false, reason: f.base.reason };
  const c = compare(sc, mask, f.hit.plan), x = c.atFailure;
  const why = `Bis ${c.controlsDifferAt.toFixed(1)} s sind beide Flüge gleich. ` +
    (c.pathsDivergeAt != null ? `Sichtbar (über ${K.counterfactual.diverge} m) trennen sich die Bahnen erst ${c.lag.toFixed(1)} s später. ` : '') +
    `Zum Zeitpunkt des Scheiterns (${x.t.toFixed(1)} s) ist der geänderte Flug ${Math.abs(x.dh).toFixed(1)} m ${x.dh >= 0 ? 'höher' : 'tiefer'}, ` +
    `seine Hülle ${Math.abs(x.dT).toFixed(1)} K ${x.dT >= 0 ? 'wärmer' : 'kälter'} (${Math.abs(x.liftKg).toFixed(0)} kg ${x.liftKg >= 0 ? 'mehr' : 'weniger'} Tragkraft).`;
  return { already: false, found: true, reason: f.base.reason, edit: { kind: f.hit.kind, op: f.hit.op, index: f.hit.index, delta: f.hit.delta, at: f.hit.at }, sentence: `Derselbe Flug, nur: ${f.hit.text}.`, why, compare: c, plan: f.hit.plan };
}

module.exports = { candidates, find, compare, explain };
