// Zwei Morgen, ein Flugmodell, eine einzige geänderte Entscheidung.
// Aufruf: node tools/replay.js [DatumA DatumB]     schreibt results/replay/*.json und results/replay.md
//         node tools/replay.js --check             rechnet alles neu und vergleicht mit den abgelegten Dateien
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { profileFor } from '../lib/load.js';
import { createWindField } from '../lib/windfield.js';
import { autopilot, flight, DT } from '../lib/aircraft.js';
import { WeatherSettings as K } from '../tuning.js';

const OUT = fileURLToPath(new URL('../results/', import.meta.url));
mkdirSync(OUT + 'replay', { recursive: true });
const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), check = process.argv.includes('--check');
const box = JSON.parse(readFileSync(OUT + 'box.json', 'utf8'));
const PAIRS = args.length === 2 ? [args] : [['2021-10-04', '2023-10-06'], ['2021-10-17', '2023-10-14']];
const F = K.flight, hash = (o) => createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 16);
const shift = (h, s, only = null) => ({ vent: h.vent, burner: h.burner.map((iv, i) => (only == null || i === only ? [iv[0] + s, iv[1] + s] : iv)) });
function diverge(a, b, dx = 30, dh = 15) { // erste Zeit, zu der sich zwei Bahnen sichtbar unterscheiden
  for (let i = 0; i < Math.min(a.track.length, b.track.length); i++) {
    if (Math.abs(a.track[i][1] - b.track[i][1]) > dx || Math.abs(a.track[i][2] - b.track[i][2]) > dh) return { t: a.track[i][0], dx: +(b.track[i][1] - a.track[i][1]).toFixed(1), dh: +(b.track[i][2] - a.track[i][2]).toFixed(1) };
  }
  return null;
}
const lines = ['# Wiederholbare Flüge: gleiche Eingaben, anderes Wetter\n', 'Erzeugt von `node tools/replay.js`. Flugmodell: `src/physics/balloon.js` unverändert, Schrittweite 1/60 s. Wetter: HRRR-Analyse 13 UTC (Modell).', 'x: + = nach Norden. Landung = erstes Aufsetzen. "Unterscheidbar" = Bahnen weichen um mehr als 30 m waagrecht oder 15 m senkrecht ab.\n'];
let failed = 0;
for (const [da, db] of PAIRS) {
  const field = {}, plan = {}, auto = {};
  for (const d of [da, db]) {
    const p = profileFor(d, [13], { turbulence: { enabled: false } });
    field[d] = { field: createWindField(p), t0: p.t0 };
    plan[d] = box.table.find((r) => r.date === d).bestPlan;
    auto[d] = flight({ ...field[d], control: (s) => autopilot(s, plan[d], F), maxTime: F.horizon + 900 });
  }
  lines.push(`## ${da} und ${db}\n`, '| Lauf | Eingaben | Wetter | Landung x m | Zeit s | Gipfel m | Brennzeit s |', '|---|---|---|---|---|---|---|');
  const row = (name, inp, wx, r) => lines.push(`| ${name} | ${inp} | ${wx} | ${r.landing ? r.landing.x.toFixed(0) : 'keine'} | ${r.landing ? r.landing.t.toFixed(0) : '–'} | ${r.maxAltitude.toFixed(0)} | ${r.burnSeconds.toFixed(0)} |`);
  for (const [own, other] of [[da, db], [db, da]]) {
    const H = auto[own].history;
    const same = flight({ ...field[own], history: H, maxTime: F.horizon + 900 });
    if (hash(same.track) !== hash(auto[own].track)) throw new Error('Wiederholung nicht deterministisch');
    const cross = flight({ ...field[other], history: H, maxTime: F.horizon + 900 });
    // Eine einzige Entscheidung: der Heizstoß, der den Wechsel auf die zweite Höhe einleitet, kommt 1 s bzw. 5 s später.
    const idx = H.burner.findIndex(([a]) => a * DT >= plan[own].t1);
    const late1 = flight({ ...field[own], history: shift(H, Math.round(1 / DT), idx), maxTime: F.horizon + 900 });
    const late5 = flight({ ...field[own], history: shift(H, Math.round(5 / DT), idx), maxTime: F.horizon + 900 });
    const all1 = flight({ ...field[own], history: shift(H, Math.round(1 / DT)), maxTime: F.horizon + 900 });
    row(`Plan ${own}`, `Autopilot, Plan ${JSON.stringify(plan[own])}`, own, same);
    row('gleiche Eingaben', `Aufzeichnung ${own}`, other, cross);
    row('ein Heizstoß 1 s später', `Aufzeichnung ${own}, Stoß ${idx}`, own, late1);
    row('ein Heizstoß 5 s später', `Aufzeichnung ${own}, Stoß ${idx}`, own, late5);
    row('alle Heizstöße 1 s später', `Aufzeichnung ${own}`, own, all1);
    const dv = diverge(same, cross);
    lines.push(`\nGleiche Eingaben auf dem anderen Morgen werden nach ${dv ? dv.t.toFixed(0) + ' s unterscheidbar (Δx ' + dv.dx + ' m, Δh ' + dv.dh + ' m)' : 'keiner Zeit unterscheidbar'}. Wetter verschiebt die Landung um ${cross.landing && same.landing ? (cross.landing.x - same.landing.x).toFixed(0) : '–'} m, ein um 1 s verschobener Heizstoß um ${late1.landing && same.landing ? (late1.landing.x - same.landing.x).toFixed(0) : '–'} m, um 5 s um ${late5.landing && same.landing ? (late5.landing.x - same.landing.x).toFixed(0) : '–'} m.\n`);
    lines.push('| Lauf | Eingaben | Wetter | Landung x m | Zeit s | Gipfel m | Brennzeit s |', '|---|---|---|---|---|---|---|');
    const file = { schema: 'hb-weather/replay/1', date: own, weather: { kind: 'analysis', source: field[own].field.columns[0].record.source.url, valid_utc: field[own].field.columns[0].record.valid_utc, site: 'fiesta_park', t0: field[own].t0 },
      model: 'src/physics/balloon.js', dt: DT, plan: plan[own], controls: H, outcome: { landing: same.landing, maxAltitude: same.maxAltitude, burnSeconds: same.burnSeconds },
      sameInputsOtherMorning: { date: other, landing: cross.landing, firstDistinguishable: dv }, oneBurnLater: { index: idx, by1s: late1.landing, by5s: late5.landing }, trackHash: hash(same.track), track: same.track };
    const path = `${OUT}replay/${own}.json`;
    if (check) { const old = JSON.parse(readFileSync(path, 'utf8')); const ok = old.trackHash === file.trackHash && JSON.stringify(old.controls) === JSON.stringify(H); console.log(own, ok ? 'identisch' : 'ABWEICHUNG'); if (!ok) failed++; }
    else writeFileSync(path, JSON.stringify(file));
  }
  lines.splice(-2, 2);
}
if (!check) { writeFileSync(OUT + 'replay.md', lines.join('\n') + '\n'); console.log(lines.join('\n')); }
process.exit(failed ? 1 : 0);
