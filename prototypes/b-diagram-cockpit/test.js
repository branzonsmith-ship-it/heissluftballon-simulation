// Beweisflug: jedes Level ist mit dem Höhenplan in level.demo ohne Unfall schaffbar.
// Start: node prototypes/b-diagram-cockpit/test.js
const path = require('path');
const root = path.join(__dirname, '..', '..');
for (const f of ['src/state.js', 'src/physics/constants.js', 'src/physics/atmosphere.js', 'src/physics/balloon.js',
  'src/courses/registry.js', 'src/courses/play.js']) require(path.join(root, f));
require('./levels.js'); require('./sim.js');
const HB = globalThis.HB, K = HB.cockpit;
const DT = 1 / 60;
let failed = 0;

// Einfacher Pilot: wählt eine Wunsch-Steiggeschwindigkeit und regelt die Temperatur
function pilot(run) {
  const b = run.state.balloon, plan = run.level.demo;
  const target = plan.find((p) => b.x < p[0])[1];
  const g = Math.max(K.ground(run), HB.courses.play.supportAt(run.level, b.x + 60));
  let vDes;
  if (target < 0) vDes = Math.max(-2.6, -0.3 - (b.altitude - g) * 0.045);
  else vDes = Math.max(-2.5, Math.min(2.5, (target - b.altitude) * 0.12));
  const Teq = K.equilibriumAt(run, b.altitude);
  const Td = Teq + 6 * (vDes - b.vy) + 3 * vDes;
  return { burner: b.innerTemp < Td, vent: b.innerTemp > Td + 1.5 ? Math.min(1, (b.innerTemp - Td) / 4) : 0 };
}

for (const L of HB.cockpitLevels) {
  for (const env of ['mittel']) {
    const run = K.createRun(L, { envelope: env, passengers: 2, bags: 0 });
    let t = 0;
    let lastX = -1e9;
    while (!run.over && t < 900) {
      K.step(run, pilot(run), DT); t += DT;
      const bb = run.state.balloon;
      if (process.env.TRACE === L.id && bb.x - lastX > 20) { lastX = bb.x; console.log(`  x=${bb.x.toFixed(0)} h=${bb.altitude.toFixed(1)} vy=${bb.vy.toFixed(2)} T=${(bb.innerTemp - 273.15).toFixed(0)} t=${t.toFixed(0)}`); }
    }
    const ok = run.over && run.over.type === 'win';
    if (!ok) failed++;
    const b = run.state.balloon;
    console.log(ok ? '✓' : '✗', run.log.filter((e) => e.type === 'bump').map((e) => e.speed.toFixed(1)).join(','), L.id, env, run.over ? run.over.reason : 'Zeit um', `t=${t.toFixed(0)}s par=${L.par} x=${b.x.toFixed(0)} h=${b.altitude.toFixed(0)}`);
  }
}
process.exit(failed ? 1 : 0);
