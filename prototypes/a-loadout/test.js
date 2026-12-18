// Prototyp A – Beweisflüge: jedes Level ist mit einer bestimmten Ausrüstung lösbar. Start: node prototypes/a-loadout/test.js
const path = require('path');
const root = path.join(__dirname, '..', '..');
for (const f of ['src/state.js', 'src/physics/constants.js', 'src/physics/atmosphere.js', 'src/physics/balloon.js']) require(path.join(root, f));
require('./levels.js'); require('./sim.js'); require('./ragdoll.js');
const { sim, levels } = globalThis.HBA;

// Höhenplan: [bis x, Zielhöhe über Talboden]; Zielhöhe < 0 = landen. drop: [x, …] Sandsack abwerfen
const PLANS = {
  wiese: { lo: { envelope: 'M', burner: 'double', bottles: 1, sand: 1, guests: 3 }, plan: [[370, 30], [9999, -1]] },
  hitze: { lo: { envelope: 'L', burner: 'double', bottles: 1, sand: 1, guests: 2 }, plan: [[83, 106], [247, 77], [9999, -1]], drop: [103] },
  gegenwind: { lo: { envelope: 'M', burner: 'jet', bottles: 2, sand: 2, guests: 2 }, plan: [[306, 96], [512, 58], [9999, -1]], drop: [291] },
  berg: { lo: { envelope: 'M', burner: 'double', bottles: 2, sand: 1, guests: 2 }, plan: [[105, 71], [431, 126], [9999, -1]], drop: [34] },
  bruecke: { lo: { envelope: 'S', burner: 'jet', bottles: 1, sand: 3, guests: 1 }, plan: [[290, 85], [480, 118], [9999, -1]], drop: [274] },
};

function pilot(run, plan) {
  const b = run.state.balloon, d = run.state.derived;
  const target = (plan.find((p) => b.x < p[0]) || plan[plan.length - 1])[1];
  let want;
  if (target < 0) {
    const h = b.altitude - sim.supportAt(run.level, b.x);
    want = -Math.min(2.2, 0.4 + h * 0.06);
  } else want = Math.max(-2, Math.min(3, (target - b.altitude) * 0.12));
  const tt = d.equilibriumTemp + 1.5 * want + 2 * (want - b.vy);
  return { burner: b.innerTemp < tt, vent: b.innerTemp > tt + 3 };
}

let fail = 0;
for (const L of levels) {
  const P = PLANS[L.id];
  const lo = Object.assign(sim.defaultLoadout(), P.lo);
  lo.instruments = { waage: true, wind: true, prognose: false };
  const run = sim.createRun(L, lo);
  const drops = (P.drop || []).slice();
  let t = 0, maxAlt = 0;
  while (run.phase === 'fly' && t < 400) {
    if (drops.length && run.state.balloon.x >= drops[0]) { drops.shift(); sim.dropSand(run); }
    sim.update(run, 1 / 60, pilot(run, P.plan)); t += 1 / 60;
    maxAlt = Math.max(maxAlt, run.state.balloon.altitude);
  }
  const ok = run.phase === 'landed';
  if (!ok) fail++;
  const r = run.result || {};
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${L.id.padEnd(10)} ${run.phase}/${r.key} ${r.reason || ''} x=${run.state.balloon.x.toFixed(0)} t=${run.time.toFixed(1)}s (par ${L.par}) max=${maxAlt.toFixed(0)}m fuel=${run.fuel.toFixed(1)} eq0=${(sim.equilibriumTemp(L, lo, 0) - 273.15).toFixed(0)}°C`);
}
// Ragdoll läuft ohne Fehler
const L = levels[0]; const run = sim.createRun(L, sim.defaultLoadout());
run.state.balloon.altitude = 20; run.state.balloon.vx = 4;
const rd = globalThis.HBA.ragdoll.create(run, { key: 'einen Baum', part: 'envelope', vx: 4, vy: -2 });
for (let i = 0; i < 600; i++) globalThis.HBA.ragdoll.step(rd, 1 / 60);
const bad = rd.pts.some((p) => !isFinite(p.x) || !isFinite(p.y));
console.log(bad ? 'FAIL ragdoll NaN' : 'OK   ragdoll stabil');
if (bad) fail++;
process.exit(fail ? 1 : 0);
