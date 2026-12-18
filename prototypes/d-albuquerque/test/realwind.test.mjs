// node prototypes/d-albuquerque/test/realwind.test.mjs – wie sim.test.js, aber mit dem echten Windfeld aus wind/ (Böen, Tagesgang).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { createWindField } from '../../../wind/index.js';
const require = createRequire(import.meta.url);
for (const f of ['src/state', 'src/physics/constants', 'src/physics/atmosphere', 'src/physics/balloon',
  'prototypes/d-albuquerque/game/wind', 'prototypes/d-albuquerque/game/tuning', 'prototypes/d-albuquerque/game/level', 'prototypes/d-albuquerque/game/sim', 'prototypes/d-albuquerque/game/trim', 'prototypes/d-albuquerque/game/autopilot']) require('../../../' + f + '.js');
const HB = globalThis.HB, S = HB.abq.sim;
const profile = JSON.parse(readFileSync(new URL('../../../wind/profiles/albuquerque.json', import.meta.url)));
HB.abq.createWindField = () => { const f = createWindField(profile); return { wind: (x, h, t) => f.wind(x, h, HB.abq.tune.wind.hour * 3600 + t) }; };
let ok = 0;
for (const seed of [1, 2, 3, 4, 5]) {
  const g = S.create(HB.abq.level, seed), ap = HB.abq.autopilot.create();
  let t = 0;
  while (g.phase !== 'done' && t < 400) { HB.abq.autopilot.control(ap, g); S.frame(g, 1 / 60); t += 1 / 60; g.events.length = 0; }
  console.log(`Seed ${seed}: ${g.result ? g.result.reason + ', ' + g.result.stars + ' Sterne' : 'kein Ende'}`);
  if (g.result && g.result.stars === 3) ok++;
}
console.log(ok === 5 ? '✓ Autopilot schafft mit echtem Wind alle drei Aufgaben' : `✗ nur ${ok}/5 Läufe mit drei Sternen`);
process.exit(ok === 5 ? 0 : 1);
