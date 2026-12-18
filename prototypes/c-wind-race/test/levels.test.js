// Beweist mit einem Autopiloten, dass jede Strecke lösbar ist, und misst die Zeit (Grundlage der Medaillen).
// Start: node prototypes/c-wind-race/test/levels.test.js
const path = require('path');
const root = path.join(__dirname, '..', '..', '..');
for (const f of ['src/state', 'src/physics/constants', 'src/physics/atmosphere', 'src/physics/balloon', 'src/courses/registry', 'src/courses/play'])
  require(path.join(root, f + '.js'));
for (const f of ['levels', 'sim', 'crash', 'autopilot']) require(path.join(__dirname, '..', 'race', f + '.js'));
const HB = globalThis.HB;
const { sim, autopilot, levels } = HB.race;

// Flugpläne: Liste von Schritten. alt = Zielhöhe bis Bedingung erfüllt; land = sanft landen (bis Halt erledigt)
// drop: x-Schwelle, ab der das Paket fällt (in Flugrichtung dir)
const PLANS = require('./plans.js');

let failed = 0;
const verbose = process.argv.includes('-v');
for (const def of levels) {
  for (const env of ['M']) {
    const run = sim.createRun(def, { envelope: env });
    const plan = PLANS[def.id];
    let i = 0, frames = 0;
    while (run.phase === 'fly' && frames < 60 * 240) {
      const st = plan[Math.min(i, plan.length - 1)];
      const b = run.state.balloon;
      let inp;
      if (st.land) inp = autopilot.control(run, 0, true);
      else inp = autopilot.control(run, st.alt, false);
      if (st.drop != null && (st.dir > 0 ? b.x >= st.drop : b.x <= st.drop)) inp.drop = true;
      if (frames < 2) inp.burner = true;
      sim.tick(run, inp);
      frames++;
      const done = st.land || st.drop != null ? run.stopIdx > st.stop : (st.dir > 0 ? b.x >= st.x : b.x <= st.x);
      if (done && i < plan.length - 1) { i++; if (verbose) console.log(`  ${def.id} step ${i} t=${run.time.toFixed(1)} x=${b.x.toFixed(0)} alt=${b.altitude.toFixed(0)}`); }
      if (verbose && frames % 300 === 0) console.log(`    t=${run.time.toFixed(0)} x=${b.x.toFixed(0)} alt=${b.altitude.toFixed(1)} vy=${b.vy.toFixed(2)} T=${(b.innerTemp-273.15).toFixed(1)} eq=${(run.state.derived.equilibriumTemp-273.15).toFixed(1)} stop=${run.stopIdx}`);
    }
    if (run.phase === 'done') console.log(`✓ ${def.id} (${env}) ${run.time.toFixed(1)} s, Hopser ${run.hops}, Bonks ${run.bonks}`);
    else { failed++; console.log(`✗ ${def.id} (${env}) ${run.phase} ${run.crashReason} at x=${run.state.balloon.x.toFixed(0)} alt=${run.state.balloon.altitude.toFixed(0)} t=${run.time.toFixed(1)} stop=${run.stopIdx}`); }
  }
}
process.exit(failed ? 1 : 0);
