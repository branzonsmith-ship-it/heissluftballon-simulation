// Aufgaben erzeugen und bewerten. Jede Aufgabe ist ein Szenario (sim.cjs) plus Steuerfamilie (search.cjs).
// Kennzahlen (alle gemessen, keine davon belegt Spielspaß):
//   solvable     Zeuge gefunden          proof  'witness' | 'proven-impossible' | 'not-found'
//   area         Anteil der Lösungen im Gitter (klein = genau, groß = versehentlich lösbar)
//   islands      getrennte Lösungsgebiete (Vielfalt der Wege)
//   tolerance    robuster Radius in Modellsekunden; tolReal[S] = tolerance / S in realen Sekunden
//   p200[S]      Erfolgsanteil des robustesten Plans bei ±200 ms realem Bedienfehler und Zeitraffer S
//   idle         gelingt die Aufgabe ohne jede Eingabe?      masher  Erfolgsanteil eines Zufallsdrückers
//   bits         −log2(area): wie viel Zeitgenauigkeit die Aufgabe verlangt
'use strict';
const S = require('./sim.cjs');
const B = require('./bounds.cjs');
const P = require('./pilot.cjs');
const Q = require('./search.cjs');
const { K } = S;
const pick = (r, a, b) => a + (b - a) * r();
const round = (v, n = 1) => Math.round(v / n) * n;
const one = (speed) => ({ layers: [{ from: -1e4, to: null, speed }] });
const ridge = (x, w, h) => [[x - w - 1e4, 0], [x - w, 0], [x, h], [x + w, 0], [x + w + 1e4, 0]].sort((a, b) => a[0] - b[0]);

const GENERATORS = {
  // C · Ein einziger Heizstoß trägt über einen Rücken auf die Wiese dahinter.
  hop(r) {
    const dir = r() < 0.5 ? -1 : 1, u = dir * round(pick(r, 2, 5), 0.5), xr = dir * round(pick(r, 150, 380), 10), h = round(pick(r, 12, 45)), w = round(pick(r, 50, 110), 10);
    const xf = xr + dir * round(pick(r, 180, 420), 10), half = round(pick(r, 40, 140), 5);
    return { type: 'C', insight: 'delay', family: 'burn1', axes: [[0, 90, 46], [0.5, 12.5, 25]],
      sc: { wind: one(u), terrain: ridge(xr, w, h), horizon: 240, start: { agl: round(pick(r, 25, 60)), vy: -round(pick(r, 0.4, 2.4), 0.1), dT: -round(pick(r, 0, 6)) },
        goal: { land: { x0: xf - half, x1: xf + half, soft: K.firm } } } };
  },
  // C · Ein Heizstoß durch ein Höhenfenster: zu früh aufhören oder zu spät, beides verfehlt.
  ring(r) {
    const u = round(pick(r, 2, 5), 0.5), agl = round(pick(r, 20, 60)), up = round(pick(r, 15, 90)), width = round(pick(r, 10, 70)), xg = round(pick(r, 200, 520), 10);
    return { type: 'C', insight: 'coast', family: 'burn1', axes: [[0, 90, 46], [0.5, 12.5, 25]],
      sc: { wind: one(u), horizon: 200, start: { agl, vy: -round(pick(r, 0, 1.5), 0.1), dT: -round(pick(r, 0, 4)) },
        goal: { noTouch: true, corridors: [{ x0: xg, x1: xg + round(pick(r, 20, 80), 10), lo: agl + up, hi: agl + up + width }] } } };
  },
  // D · Mit wenig Brennstoff aus der Höhe durch eine Scherung auf die Wiese.
  glide(r) {
    const uTop = round(pick(r, 2, 6), 0.5), uLow = round(pick(r, -4, 3), 0.5), z = round(pick(r, 60, 140), 5), agl = round(pick(r, 130, 260), 5), fuel = round(pick(r, 3, 10), 0.5);
    const xf = round(pick(r, 200, 900), 10), half = round(pick(r, 35, 90), 5);
    return { type: 'D', insight: 'cooling', family: 'burn2', axes: [[0, 150, 0], [0.3, fuel, 0], [2, 120, 0], [0.3, fuel, 0]], samples: 500,
      sc: { wind: { layers: [{ from: -1e4, to: z, speed: uLow }, { from: z, to: null, speed: uTop }] }, fuel, horizon: 330, start: { agl, vy: 0, dT: 0 },
        goal: { land: { x0: xf - half, x1: xf + half, soft: K.soft } } } };
  },
  // F · Der Brenner ist aus. Ein einziger Sack, eine einzige Entscheidung: wann?
  bag(r) {
    const dir = r() < 0.5 ? -1 : 1, u = dir * round(pick(r, 2, 5), 0.5), kg = round(pick(r, 30, 80), 5), xr = dir * round(pick(r, 120, 320), 10), h = round(pick(r, 0, 35));
    const xf = xr + dir * round(pick(r, 150, 380), 10), half = round(pick(r, 30, 80), 5);
    return { type: 'F', insight: 'mass', family: 'drop1', axes: [[0, 100, 201]],
      sc: { wind: one(u), terrain: h > 4 ? ridge(xr, round(pick(r, 50, 100), 10), h) : null, fuel: 0, ballast: { count: 1, kg }, horizon: 240,
        start: { agl: round(pick(r, 40, 110)), vy: -round(pick(r, 0.2, 1.5), 0.1), dT: -round(pick(r, 0, 3)) }, goal: { land: { x0: xf - half, x1: xf + half, soft: K.firm } } } };
  },
  // B · Einen Abschnitt in einem schmalen Höhenband durchqueren.
  band(r) {
    const u = round(pick(r, 2, 5), 0.5), agl = round(pick(r, 30, 90)), off = round(pick(r, -25, 40)), width = round(pick(r, 8, 24)), xa = round(pick(r, 100, 300), 10), len = round(pick(r, 150, 420), 10);
    const lo = Math.max(3, agl + off - width / 2);
    return { type: 'B', insight: 'rhythm', family: 'burn2', axes: [[0, 70, 0], [0.3, 9, 0], [3, 90, 0], [0.3, 9, 0]], samples: 500,
      sc: { wind: one(u), horizon: 260, start: { agl, vy: 0, dT: 0 }, goal: { noTouch: true, corridors: [{ x0: xa, x1: xa + len, lo, hi: lo + width }] } } };
  },
};

function evaluate(pz, seed = 1) {
  const sc = S.scenario(pz.sc), m = { type: pz.type, insight: pz.insight, family: pz.family, events: Q.FAMILIES[pz.family].events };
  let best = null;
  if (pz.samples) {
    const s = Q.sample(sc, pz.family, pz.axes, pz.samples, seed);
    m.area = s.count / s.total; m.reasons = s.reasons; m.islands = null;
    if (s.count) { const b = Q.robustBest(sc, pz.family, s.hits, 0.2 * 3, seed); best = b.best; }
  } else {
    const g = Q.grid(sc, pz.family, pz.axes), a = Q.analyse(g);
    m.area = a.area; m.islands = a.islands; m.sizes = a.sizes.slice(0, 4); m.tolerance = a.tolerance; m.reasons = g.reasons; best = a.best;
  }
  m.solvable = !!best;
  m.idle = S.fly(sc, {}).ok;
  if (!best) {
    const g = sc.goal, s0 = S.initial(sc), box = g.land ? { x0: g.land.x0, x1: g.land.x1, lo: -1e9, hi: Math.max(...(sc.terrain || [[0, 0]]).map((p) => p[1])) + 0.5 } : g.corridors ? { x0: g.corridors[0].x0, x1: g.corridors[0].x1, lo: g.corridors[0].lo, hi: g.corridors[0].hi + 60 } : null;
    m.proof = box && B.boxUnreachable(sc, s0, box, sc.horizon).proven ? 'proven-impossible' : 'not-found';
    return m;
  }
  m.proof = 'witness'; m.best = best.map((v) => +v.toFixed(2)); m.bits = +(-Math.log2(m.area)).toFixed(2);
  const plan = Q.planOf(pz.family, best);
  m.p200 = {}; for (const ts of K.scales) m.p200[ts] = Q.robustness(sc, plan, 0.2 * ts, 24, seed + 7);
  let mash = 0; for (let i = 0; i < 12; i++) mash += S.run(sc, P.masher(seed * 100 + i)).ok ? 1 : 0;
  m.masher = mash / 12;
  m.human = {}; for (const who of ['novice', 'regular', 'expert']) { const r = S.rng(seed + 31); let ok = 0; for (let i = 0; i < 24; i++) ok += S.fly(sc, P.noisyPlan(plan, K.players[who], r, 3)).ok ? 1 : 0; m.human[who] = ok / 24; }
  const cor = sc.goal.corridors && sc.goal.corridors[0];
  if (cor) { // mit Rückkopplung: Reglerpilot hält die Mitte des Fensters
    m.closed = {};
    for (const [who, ts] of [['expert', 3], ['regular', 3], ['regular', 8.5]]) { const q = S.scenario({ ...pz.sc, timeScale: ts }); let ok = 0; for (let i = 1; i <= 6; i++) ok += S.run(q, P.pilot(q, () => ({ target: (cor.lo + cor.hi) / 2, vent: true }), K.players[who], seed + i)).ok ? 1 : 0; m.closed[who + '@' + ts] = +(ok / 6).toFixed(2); }
  }
  m.quality = quality(m);
  return m;
}
// Auswahlmaß: lösbar, nicht geschenkt, für Menschen bei Zeitraffer 3 gut machbar, gern mehrere Wege.
function quality(m) {
  if (!m.solvable || m.idle) return 0;
  // Gitterfamilien: robuster Radius in realen Sekunden bei Zeitraffer 3, am besten um 0,5 s (0,18 s … 1,4 s).
  // Stichprobenfamilien: Erfolgsanteil bei ±200 ms (offen) oder mit Reglerpilot (geschlossen), am besten um 0,8.
  // Nur B darf nachregeln (C heißt genau ein Stoß). B: Mittel aus Zeitraffer 3 und 8,5, damit „bei 3 sicher, bei 8,5 knapp“ vorn liegt.
  const p = m.type === 'B' && m.closed ? (m.closed['regular@3'] + m.closed['regular@8.5']) / 2 : m.p200[3];
  const bell = m.tolerance != null ? Math.exp(-Math.pow(Math.log2(m.tolerance / 3 / 0.5) / 1.5, 2)) : Math.exp(-Math.pow((p - 0.8) / 0.25, 2));
  return +((1 - m.masher) * bell * (0.7 + 0.15 * Math.min(m.islands || 1, 3))).toFixed(3);
}
// Rettungschance: Der erste Heizstoß geht daneben (Beginn und Dauer um 3·Toleranz versetzt). Gibt es einen zweiten, der es noch rettet?
function recovery(pz, m) {
  if (pz.family !== 'burn1' || !m.best) return null;
  const sc = S.scenario(pz.sc), e = Math.max(2, 3 * (m.tolerance || 1));
  let saved = 0, cases = 0;
  for (const [a, b] of [[e, 0], [-e, 0], [0, e / 2], [0, -e / 2]]) {
    const t0 = Math.max(0, m.best[0] + a), d0 = Math.max(0.2, m.best[1] + b);
    if (S.fly(sc, { burns: [[t0, d0]] }).ok) continue;
    cases++;
    let ok = false;
    for (let g = 2; g <= 70 && !ok; g += 4) for (let d = 0.5; d <= 8 && !ok; d += 1.5) ok = S.fly(sc, { burns: [[t0, d0], [t0 + d0 + g, d]] }).ok;
    if (ok) saved++;
  }
  return cases ? saved / cases : null;
}
function generate(type, seed) { const pz = GENERATORS[type](S.rng(seed)); pz.id = type + '-' + seed; return pz; }

// E · Die Box. Rückkehr zum Startplatz über gegenläufige Schichten, geflogen vom Reglerpiloten.
function boxPuzzle(r) {
  const z1 = round(pick(r, 80, 130), 5), z2 = z1 + round(pick(r, 40, 70), 5), far = round(pick(r, 150, 420), 10), half = round(pick(r, 40, 100), 5);
  return { type: 'E', insight: 'layers', sc: { wind: { layers: [{ from: -100, to: z1, speed: -round(pick(r, 3, 5.5), 0.5) }, { from: z1, to: z2, speed: 0.4 }, { from: z2, to: null, speed: round(pick(r, 3.5, 6.5), 0.5) }] },
    horizon: 900, start: { agl: 0, dT: -3 }, goal: { reach: [{ x: -far, dir: -1 }], land: { x0: -half, x1: half, soft: K.soft } } }, z1, z2, far };
}
function boxSchedule(p) {
  let stage = 0;
  return (o) => {
    if (stage === 0 && o.x <= p.turnX) stage = 1;
    if (stage === 1 && o.x >= p.descendX && o.h > p.high - 30) stage = 2;
    return stage === 0 ? { target: p.low } : stage === 1 ? { target: p.high, vent: true } : { land: true, vent: true, vLand: p.vLand };
  };
}
function evaluateBox(pz, skillName = 'ideal', seed = 1) {
  const sc = S.scenario(pz.sc), sols = [];
  for (const low of [40, 70]) for (const vLand of [1.2, 1.8]) for (let k = 0; k < 14; k++) {
    const p = { turnX: -pz.far - 10, low: Math.min(low, pz.z1 - 30), high: pz.z2 + 45, descendX: -pz.far + k * 60, vLand };
    const res = S.run(sc, P.pilot(sc, boxSchedule(p), K.players[skillName], seed));
    if (res.ok) sols.push({ p, t: res.tEnd, burn: res.burnSec, x: res.landed.x, speed: res.landed.speed });
  }
  return { solvable: sols.length > 0, count: sols.length, of: 56, sols };
}

module.exports = { GENERATORS, generate, evaluate, quality, recovery, boxPuzzle, boxSchedule, evaluateBox, one, ridge };
