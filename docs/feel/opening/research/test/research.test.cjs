// node docs/feel/opening/research/test/research.test.cjs · prüft die Forschungsbibliothek, kein npm nötig.
'use strict';
const assert = require('assert');
const S = require('../lib/sim.cjs'), B = require('../lib/bounds.cjs'), P = require('../lib/pilot.cjs'), Q = require('../lib/search.cjs'), Z = require('../lib/puzzles.cjs'), CF = require('../lib/counterfactual.cjs');
const { K } = S;
let count = 0;
const test = (name, fn) => { fn(); count++; console.log('✓ ' + name); };

test('Schnellrechenwerk ist bitgleich mit dem gemeinsamen Modell (src/physics, unverändert)', () => {
  const r = S.rng(5);
  for (let k = 0; k < 6; k++) {
    const sc = S.scenario({ wind: K.wind.box, terrain: Z.ridge(200, 80, 30), horizon: 240, start: { agl: k ? 20 + 80 * r() : 0, vy: -r(), dT: k ? -4 * r() : -3 } });
    const plan = { burns: [[5 * r(), 2 + 8 * r()], [60 + 30 * r(), 5 * r()]], vents: [[120 + 20 * r(), 6 * r()]], drops: [40 + 100 * r()] };
    const a = S.fly(sc, plan, { engine: 'real', judge: false, record: 30 }), b = S.fly(sc, plan, { engine: 'fast', judge: false, record: 30 });
    assert.deepStrictEqual(a.end, b.end); assert.deepStrictEqual(a.rec.h, b.rec.h); assert.deepStrictEqual(a.rec.x, b.rec.x); assert.deepStrictEqual(a.touch, b.touch);
  }
});

test('Plan und Bitmaske lassen sich verlustfrei ineinander umrechnen', () => {
  const plan = { burns: [[1, 2.5], [10, 0.5]], vents: [[20, 3]], drops: [7] }, back = S.maskToPlan(S.planToMask(plan, 60));
  assert.deepStrictEqual(back.burns.map((b) => b.map((v) => +v.toFixed(6))), plan.burns); assert.deepStrictEqual(back.drops.map((v) => +v.toFixed(6)), plan.drops);
  assert.deepStrictEqual(Array.from(S.planToMask(back, 60)), Array.from(S.planToMask(plan, 60)));
});

test('Gleicher Seed, gleicher Flug; anderer Seed, anderer Flug', () => {
  const sc = S.scenario({ horizon: 120, timeScale: 3, start: { agl: 40, vy: -1 }, goal: { noTouch: true, survive: true } });
  const go = (seed) => S.run(sc, P.pilot(sc, () => ({ target: 8 }), K.players.regular, seed));
  const a = go(3), b = go(3), c = go(4);
  assert.deepStrictEqual(Array.from(a.mask), Array.from(b.mask)); assert.strictEqual(a.end.h, b.end.h);
  assert.notDeepStrictEqual(Array.from(a.mask), Array.from(c.mask));
});

test('Außenhüllen schließen jede getestete Steuerfolge ein (240 Flüge, Höhe und Ort)', () => {
  const r = S.rng(9); let checked = 0;
  for (let k = 0; k < 40; k++) {
    const sc = S.scenario({ wind: K.wind.box, horizon: 120, start: { agl: 10 + 200 * r(), vy: 1 - 4 * r(), dT: -8 + 12 * r() } }), e = B.envelopes(sc, S.initial(sc), 120, {});
    assert(e.sound);
    const ctrls = [() => S.BURN | S.DROP, () => S.VENT, () => 0];
    for (let j = 0; j < 3; j++) { const m = P.masher(k * 10 + j, 0.6 * r(), 1 + 6 * r()), rr = S.rng(k * 7 + j); ctrls.push(() => m() | (rr() < 0.001 ? S.DROP : 0)); }
    for (const c of ctrls) {
      const res = S.run(sc, c, { judge: false, record: K.bounds.sampleEvery });
      for (let i = 0; i < res.rec.t.length; i++) {
        assert(res.rec.h[i] <= e.hHi[i] + 1e-6 && res.rec.h[i] >= e.hLo[i] - 1e-6, `Höhe außerhalb der Hülle bei t=${res.rec.t[i]}`);
        assert(res.rec.x[i] <= e.xHi[i] + 1e-6 && res.rec.x[i] >= e.xLo[i] - 1e-6, `Ort außerhalb der Hülle bei t=${res.rec.t[i]}`);
      }
      checked++;
    }
  }
  assert.strictEqual(checked, 240);
});

test('„Unmöglich“ ist nie widerlegbar, „möglich“ hat einen Zeugen im Referenzrechenwerk', () => {
  const r = S.rng(21), sc = S.scenario({}); let imp = 0, pos = 0;
  for (let k = 0; k < 120; k++) {
    const s = S.initial(S.scenario({ start: { agl: 3 + 120 * r(), vy: -5 * r(), dT: -10 + 12 * r() } })), v = B.canAvoidGround(sc, s, 3, 90);
    assert.notStrictEqual(v.verdict, 'unknown');
    if (v.verdict === 'impossible') {
      imp++;
      const q = S.fromState(sc, s, 3, { horizon: 90, goal: { noTouch: true, survive: true } });
      for (let j = 0; j < 8; j++) assert(!S.run(q, P.masher(k * 20 + j, 0.5 + 0.5 * r(), 2 + 8 * r())).ok, 'Zufallsdrücker entkommt einem bewiesenen Absturz');
    } else { pos++; assert.strictEqual(B.canAvoidGround(sc, s, 3, 90, 'real').verdict, 'possible'); }
  }
  assert(imp > 10 && pos > 10);
});

test('Vorgriffstabellen: mehr Sinken und kältere Hülle kosten mehr Höhe', () => {
  const sc = S.scenario({}), t = P.tables(sc, 545);
  assert(t.loss(-3, 0) > t.loss(-1, 0) && t.loss(-2, -6) > t.loss(-2, 0) && t.gain(2, 4) > t.gain(2, 0) && t.loss(-3, 0) > 20 && t.loss(-3, 0) < 35);
});

test('Suche findet die Lösungen eines Höhenfensters und zählt getrennte Lösungsgebiete', () => {
  const sc = S.scenario({ wind: Z.one(4), horizon: 200, start: { agl: 40, vy: 0, dT: 0 }, goal: { noTouch: true, corridors: [{ x0: 300, x1: 340, lo: 60, hi: 100 }] } });
  const a = Q.analyse(Q.grid(sc, 'burn1', [[0, 60, 31], [0.5, 8.5, 17]]));
  assert(a.best && a.area > 0.005 && a.area < 0.5 && a.islands >= 1);
  assert(S.fly(sc, Q.planOf('burn1', a.best), { engine: 'real' }).ok);
  const fake = { dims: [5, 5], total: 25, count: 5, axes: [[0, 4, 5], [0, 4, 5]], ok: Uint8Array.from([1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]) };
  assert.strictEqual(Q.analyse(fake).islands, 2);
});

test('Kontrafaktik: kleinste Änderung rettet einen gescheiterten Flug, belegt im Referenzrechenwerk', () => {
  const sc = S.scenario({ wind: Z.one(4), horizon: 200, start: { agl: 40, vy: 0, dT: 0 }, goal: { noTouch: true, corridors: [{ x0: 300, x1: 340, lo: 60, hi: 100 }] } });
  const bad = S.fly(sc, { burns: [[30, 2]] });
  assert(!bad.ok);
  const e = CF.explain(sc, bad.mask);
  assert(e.found && e.compare.fixed.ok && !e.compare.failed.ok && Math.abs(e.edit.delta) > 0);
  assert(S.fly(sc, e.plan, { engine: 'real' }).ok);
  assert.strictEqual(CF.explain(sc, S.fly(sc, e.plan).mask).already, true);
});

test('Aufgabenerzeuger ist deterministisch und bewertet mit Zeugen', () => {
  const a = Z.generate('bag', 3), b = Z.generate('bag', 3);
  assert.deepStrictEqual(a, b);
  const m = Z.evaluate(Z.generate('bag', 3), 3);
  assert(['witness', 'not-found', 'proven-impossible'].includes(m.proof));
});

test('Browserpaket läuft ohne Node-Schnittstellen und fliegt denselben Flug', () => {
  const vm = require('vm'), fs = require('fs'), path = require('path'), ctx = vm.createContext({});
  for (const f of ['src/state', 'src/physics/constants', 'src/physics/atmosphere', 'src/physics/balloon']) vm.runInContext(fs.readFileSync(path.join(S.ROOT, f + '.js'), 'utf8'), ctx);
  vm.runInContext(require('../bundle.cjs').build(), ctx);
  const code = `(function () { var F = FlightResearch, sc = F.S.scenario({ wind: F.K.wind.box, horizon: 200, start: { agl: 60 } });
    var r = F.S.fly(sc, { burns: [[5, 4]], vents: [[90, 3]] }, { engine: 'real', judge: false }), t = F.P.tables(sc, 545), s = F.S.initial(F.S.scenario({ start: { agl: 10, vy: -3, dT: -5 } }));
    return JSON.stringify({ end: r.end, loss: t.loss(-3, 0), verdict: F.B.canAvoidGround(sc, s, 3, 60).verdict, hasProcess: typeof process, hasRequire: typeof require }); })()`;
  const inBrowser = JSON.parse(vm.runInContext(code, ctx)), sc = S.scenario({ wind: K.wind.box, horizon: 200, start: { agl: 60 } });
  assert.deepStrictEqual(inBrowser.end, JSON.parse(JSON.stringify(S.fly(sc, { burns: [[5, 4]], vents: [[90, 3]] }, { engine: 'real', judge: false }).end)));
  assert.strictEqual(inBrowser.loss, P.tables(sc, 545).loss(-3, 0)); assert.strictEqual(inBrowser.verdict, 'impossible');
  assert.strictEqual(inBrowser.hasProcess, 'undefined'); assert.strictEqual(inBrowser.hasRequire, 'undefined');
});

console.log(`\n${count} Prüfungen bestanden`);
