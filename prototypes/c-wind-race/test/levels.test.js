// Beweist mit einem Autopiloten, dass jede Strecke lösbar ist, und misst die Zeit (Grundlage der Medaillen).
// Start: node prototypes/c-wind-race/test/levels.test.js
const path = require('path');
const root = path.join(__dirname, '..', '..', '..');
for (const f of ['src/state', 'src/physics/constants', 'src/physics/atmosphere', 'src/physics/balloon', 'src/courses/registry', 'src/courses/play'])
  require(path.join(root, f + '.js'));
for (const f of ['levels', 'sim', 'crash', 'autopilot']) require(path.join(__dirname, '..', 'race', f + '.js'));
const HB = globalThis.HB;
const { sim, autopilot, levels } = HB.race;

let failed = 0;
const verbose = process.argv.includes('-v');
for (const def of levels) {
  for (const env of ['M']) {
    const run = sim.createRun(def, { envelope: env });
    const mem = {};
    let frames = 0;
    while (run.phase === 'fly' && frames < 60 * 300) {
      const inp = autopilot.fly(run, mem);
      if (frames < 2) inp.burner = true;
      sim.tick(run, inp);
      frames++;
      const b = run.state.balloon;
      if (verbose && frames % 300 === 0) console.log(`    t=${run.time.toFixed(0)} x=${b.x.toFixed(0)} alt=${b.altitude.toFixed(1)} vy=${b.vy.toFixed(2)} stop=${run.stopIdx} ${mem.mode}`);
    }
    if (run.phase === 'done') console.log(`✓ ${def.id} (${env}) ${run.time.toFixed(1)} s, Hopser ${run.hops}, Bonks ${run.bonks}`);
    else { failed++; console.log(`✗ ${def.id} (${env}) ${run.phase} ${run.crashReason} at x=${run.state.balloon.x.toFixed(0)} alt=${run.state.balloon.altitude.toFixed(0)} t=${run.time.toFixed(1)} stop=${run.stopIdx}`); }
  }
}
process.exit(failed ? 1 : 0);
