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
const rates = [20, 25, 30, 60, 120];
let ok = 0;
for (const [i, fps] of rates.entries()) {
  const g = S.create(HB.abq.level, i + 1), ap = HB.abq.autopilot.create();
  for (let frame = 0; !g.result && frame < fps * 100; frame++) {
    HB.abq.autopilot.control(ap, g);
    S.frame(g, 1 / fps);
    g.events.length = 0;
  }
  console.log(fps, 'Hz', g.result?.reason, g.result?.stars, g.result?.x.toFixed(1), g.result?.speed?.toFixed(2));
  if (g.result?.stars === 3 && g.result.soft && g.result.sandbagsLeft === g.L.sandbags - 1) ok++;
}
console.log(ok === rates.length ? '✓ Vorführung trifft alle Ziele und landet sanft' : `✗ nur ${ok}/${rates.length} geschafft`);
process.exit(ok === rates.length ? 0 : 1);
