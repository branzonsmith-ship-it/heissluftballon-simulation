// Dasselbe Flugmodell wie im Spiel (src/physics/balloon.js), unverändert geladen. Nur in diesem Node-Prozess
// ersetzt eine Wetterquelle die drei Atmosphärenfunktionen – so wie ../site.js es für Versuch 10 tut.
// Die gemeinsamen Dateien werden nicht angefasst.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const SRC = fileURLToPath(new URL('../../../../../../src/', import.meta.url));

let weather = null; // { field, t0 } oder null = Originalatmosphäre des Spiels
require(SRC + 'state.js'); require(SRC + 'physics/constants.js'); require(SRC + 'physics/atmosphere.js');
const HB = globalThis.HB, original = HB.physics.atmosphere, C = HB.physics.constants;
let clock = 0;
HB.physics.atmosphere = {
  outsideTemp: (g, h) => (weather ? weather.field.sample(0, Math.max(h, 0), weather.t0 + clock).T : original.outsideTemp(g, h)),
  pressure: (g, h) => (weather ? weather.field.sample(0, Math.max(h, 0), weather.t0 + clock).p : original.pressure(g, h)),
  density: original.density,
  windAt: (w, h, layers) => (weather ? weather.field.sample(0, Math.max(h, 0), weather.t0 + clock).mean.along : original.windAt(w, h, layers)),
};
require(SRC + 'physics/balloon.js');
export const DT = 1 / 60; // feste Schrittweite des Spiels
export { C as constants };

/** Vorausschauender Zweipunktregler auf die Steiggeschwindigkeit. Liest nur den Flugzustand, nie das Wetter. */
export function autopilot(state, plan, F) {
  const b = state.balloon, d = state.derived, t = state.time;
  const tDescent = F.horizon - plan.h2 / F.sink;
  const target = t < plan.t1 ? plan.h1 : t < tDescent ? plan.h2 : -5;
  const want = Math.max(-F.sink, Math.min(F.climb, 0.05 * (target - b.altitude)));
  const inertia = d.mass + d.innerAirMass + C.ADDED_MASS * d.displacedAirMass;
  const ahead = b.vy + (d.forces.netY / inertia) * 10;
  return { burner: ahead < want - 0.1, vent: ahead > want + 0.8 };
}

/**
 * Ein Flug. control(state) liefert {burner, vent} je Schritt, ODER history = { burner: [[an, aus], …], vent: […] } in Schritten.
 * Rückgabe: Bahn alle 10 s, Landung, Steuerverlauf als Intervalle (Schrittnummern), Brennzeit.
 */
export function flight({ field, t0, control, history, params = {}, maxTime = 3600, startExcess = 35 }) {
  weather = field ? { field, t0 } : null; clock = 0;
  const sfcT = field ? field.sample(0, 0, t0).T : (params.groundTemp ?? 288.15);
  const state = HB.state.createState({ params: { groundTemp: sfcT, ...params }, balloon: { innerTemp: sfcT + startExcess } });
  HB.physics.balloon.computeDerived(state, 0);
  const rec = { burner: [], vent: [] }, on = { burner: -1, vent: -1 }, track = [];
  let n = 0, airborne = false, landing = null, burn = 0;
  const steps = Math.round(maxTime / DT);
  const mask = (list) => { const m = new Uint8Array(steps + 1); for (const [a, b] of list) m.fill(1, Math.max(0, a), Math.min(steps, b)); return m; };
  const hb = history && mask(history.burner), hv = history && mask(history.vent);
  let held = { burner: false, vent: false };
  for (; n < steps; n++) {
    clock = state.time;
    // Der Autopilot entscheidet einmal je Sekunde und hält die Wahl: Heizstöße dauern mindestens 1 s.
    if (!history && n % 60 === 0) held = control(state);
    const c = history ? { burner: hb[n] === 1, vent: hv[n] === 1 } : held;
    for (const k of ['burner', 'vent']) {
      if (c[k] && on[k] < 0) on[k] = n;
      if (!c[k] && on[k] >= 0) { rec[k].push([on[k], n]); on[k] = -1; }
      state.controls[k] = !!c[k];
    }
    if (c.burner) burn += DT;
    if (n % 600 === 0) track.push([+state.time.toFixed(2), +state.balloon.x.toFixed(2), +state.balloon.altitude.toFixed(2), +state.balloon.innerTemp.toFixed(2)]);
    state.events.length = 0;
    HB.physics.balloon.step(state, DT, 0);
    if (!state.balloon.onGround) airborne = true;
    const td = state.events.find((e) => e.type === 'touchdown');
    if (airborne && td) { landing = { t: +state.time.toFixed(3), x: +state.balloon.x.toFixed(3), speed: +td.speed.toFixed(3) }; break; }
  }
  for (const k of ['burner', 'vent']) if (on[k] >= 0) rec[k].push([on[k], n]);
  weather = null;
  return { landing, maxAltitude: +state.balloon.maxAltitude.toFixed(2), burnSeconds: +burn.toFixed(2), history: rec, track, steps: n };
}
