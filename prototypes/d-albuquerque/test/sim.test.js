// node prototypes/d-albuquerque/test/sim.test.js – Autopilot fliegt das Level; alle drei Aufgaben müssen klappen.
const path = require('path');
const root = path.join(__dirname, '..', '..', '..');
for (const f of ['src/state', 'src/physics/constants', 'src/physics/atmosphere', 'src/physics/balloon',
  'prototypes/d-albuquerque/game/wind', 'prototypes/d-albuquerque/game/tuning', 'prototypes/d-albuquerque/game/level', 'prototypes/d-albuquerque/game/sim', 'prototypes/d-albuquerque/game/trim', 'prototypes/d-albuquerque/game/autopilot']) require(path.join(root, f + '.js'));
const HB = globalThis.HB, S = HB.abq.sim;
const turnAt = Number(process.argv[2]) || undefined;
const g = S.create(HB.abq.level, 3);
const ap = HB.abq.autopilot.create(); ap.turnAt = turnAt;
let t = 0, log = [];
while (g.phase !== 'done' && t < 400) {
  HB.abq.autopilot.control(ap, g);
  S.frame(g, 1 / 60); t += 1 / 60;
  for (const e of g.events) log.push(`${t.toFixed(1)}s ${e.type} ${e.dist != null ? e.dist.toFixed(1) : ''} ${e.speed != null ? e.speed.toFixed(2) : ''} x=${g.st.balloon.x.toFixed(0)} h=${g.st.balloon.altitude.toFixed(0)}`);
  g.events.length = 0;
  if (Math.round(t * 60) % 300 === 0) log.push(`  ${t.toFixed(0)}s ${ap.stage} x=${g.st.balloon.x.toFixed(0)} h=${g.st.balloon.altitude.toFixed(1)} vy=${g.st.balloon.vy.toFixed(2)}`);
}
console.log(log.join('\n'));
console.log(JSON.stringify(g.result));
// Der langsame Browser soll die Wiese ebenfalls treffen.
const slow = S.create(HB.abq.level, 4), pilot = HB.abq.autopilot.create();
for (let frame = 0; frame < 2000 && !slow.result; frame++) {
  HB.abq.autopilot.control(pilot, slow);
  S.frame(slow, 1 / 20);
  slow.events.length = 0;
}
const ok = g.result?.stars === 3 && slow.result?.stars === 3 && slow.result.soft;
console.log(ok ? '✓ Autopilot schafft alle drei Aufgaben' : '✗ Autopilot scheitert');
process.exit(ok ? 0 : 1);
