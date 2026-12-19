// Zahlen zur Prüfung des bestehenden Modells. Aufruf: node tools/audit.js → results/audit.json
// Rechnet mit den Konstanten des Spiels (src/physics/constants.js) und den echten Säulen des Datensatzes.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { listHrrr, profileFor } from '../lib/load.js';
import { createWindField } from '../lib/windfield.js';
import { flight, constants as C, DT } from '../lib/aircraft.js';
import * as th from '../lib/thermo.js';
const OUT = fileURLToPath(new URL('../results/', import.meta.url));
const V = 2800, m = 350 + 3 * C.PERSON_MASS, R = C.R_AIR, median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const hover = (p, T) => { const need = p / (R * T) - m / V; return need > 0 ? p / (R * need) : Infinity; };
const maxLoad = (p, T) => V * (p / (R * T) - p / (R * C.MAX_INNER_TEMP));
const days = listHrrr().filter((d) => d.hourUtc === 13).map((d) => createWindField(profileFor(d.date, [13], { turbulence: { enabled: false } })));
const sfc = days.map((f) => f.sample(0, 2, f.profile.t0));
const p0 = median(sfc.map((s) => s.p)), T0 = median(sfc.map((s) => s.T)), q0 = median(sfc.map((s) => s.q));
// Statische Stabilität: Änderung des freien Auftriebs je Meter Höhengewinn bei fester (Spiel) bzw. adiabatisch gekühlter Innenluft
function stiffness(p, Tout, lapse, Tin, adiabatic) {
  const rho = p / (R * Tout), dpdz = -rho * C.G;
  let k = dpdz * (V / R) * (1 / Tout - 1 / Tin) + (p * V / R) * (lapse / (Tout * Tout));
  if (adiabatic) k += -(p * V / R) * ((C.G / C.CP_AIR) * (Tin / Tout)) / (Tin * Tin);
  return k * 100; // kg je 100 m; negativ = rücktreibend
}
const Th = hover(p0, T0);
// echte Temperaturgradienten 50–300 m über Grund (K/m, positiv = Abnahme mit der Höhe)
const lapses = days.map((f) => -(f.sample(0, 300, f.profile.t0).T - f.sample(0, 50, f.profile.t0).T) / 250);
const lapseMed = median(lapses), lapseMin = Math.min(...lapses), lapseMax = Math.max(...lapses);
// Gleicher Heizstoß an einem kalten und einem warmen Morgen, unverändertes Spielmodell auf Meereshöhe
const pulse = (groundTemp, seconds) => { const r = flight({ field: null, params: { groundTemp }, history: { burner: [[0, Math.round(seconds / DT)]], vent: [] }, maxTime: 900, startExcess: 35 }); return { maxAltitude: r.maxAltitude, landed: r.landing }; };
const out = {
  generated_by: 'tools/audit.js', balloon: { volume: V, mass: m, maxInnerTemp: C.MAX_INNER_TEMP },
  site: { medianSurfacePressurePa: +p0.toFixed(0), medianSurfaceTempK: +T0.toFixed(2), medianSpecificHumidity: +q0.toFixed(4), n: days.length, kind: 'analysis' },
  density: { game: +(C.P0 / (R * T0)).toFixed(4), albuquerqueDry: +(p0 / (R * T0)).toFixed(4), albuquerqueMoist: +th.density(p0, T0, q0).toFixed(4) },
  hoverTempK: { gameSeaLevel: +hover(C.P0, T0).toFixed(1), albuquerque: +Th.toFixed(1) },
  maxLoadKg: { gameSeaLevel: +maxLoad(C.P0, T0).toFixed(0), albuquerque: +maxLoad(p0, T0).toFixed(0), albuquerqueAt303K: +maxLoad(p0, 303.15).toFixed(0) },
  hoverTempByMorningK: { at268K: +hover(p0, 268.15).toFixed(1), at283K: +hover(p0, 283.15).toFixed(1), at303K: +hover(p0, 303.15).toFixed(1) },
  humidityLiftLossKg: +((p0 / (R * T0) - th.density(p0, T0, q0)) * V).toFixed(1),
  lapseRates50to300m: { median: +lapseMed.toFixed(4), min: +lapseMin.toFixed(4), max: +lapseMax.toFixed(4), gameAssumes: C.LAPSE },
  staticStiffnessKgPer100m: {
    game_ISA_fixedInnerTemp: +stiffness(p0, T0, C.LAPSE, Th, false).toFixed(2),
    realMedianLapse_fixedInnerTemp: +stiffness(p0, T0, lapseMed, Th, false).toFixed(2),
    strongestInversion_fixedInnerTemp: +stiffness(p0, T0, lapseMin, Th, false).toFixed(2),
    dryAdiabatic_fixedInnerTemp: +stiffness(p0, T0, 0.0098, Th, false).toFixed(2),
    ISA_adiabaticInnerAir: +stiffness(p0, T0, C.LAPSE, Th, true).toFixed(2),
    dryAdiabatic_adiabaticInnerAir: +stiffness(p0, T0, 0.0098, Th, true).toFixed(2),
  },
  inversionLiftLossKgPerK: +((p0 / (R * T0) - p0 / (R * (T0 + 1))) * V).toFixed(1),
  innerAirAdiabaticCoolingKPer100m: +(100 * (C.G / C.CP_AIR) * (Th / T0)).toFixed(2),
  heat: { innerAirMassKg: +(p0 * V / (R * Th)).toFixed(0), burnerKPerS: +(C.BURNER_POWER / ((p0 * V / (R * Th)) * C.CP_AIR)).toFixed(2),
    gameLossAtHoverKW: +(C.ENVELOPE_LOSS * (p0 * V / (R * Th)) * C.CP_AIR * (Th - T0) / 1000).toFixed(0),
    burnerDutyAtHover: +(C.ENVELOPE_LOSS * (p0 * V / (R * Th)) * C.CP_AIR * (Th - T0) / C.BURNER_POWER).toFixed(3),
    propaneKgPerHourAtHover_LHV46MJ: +(C.ENVELOPE_LOSS * (p0 * V / (R * Th)) * C.CP_AIR * (Th - T0) / 46.4e6 * 3600).toFixed(1) },
  samePulseColdWarm_gameModelSeaLevel: { seconds: 30, cold268K: pulse(268.15, 30), mild283K: pulse(283.15, 30), warm303K: pulse(303.15, 30) },
  drag: { area: +(Math.PI * Math.cbrt(3 * V / (4 * Math.PI)) ** 2).toFixed(0), terminalClimb50kgExcess: { cd03: +Math.sqrt(2 * 50 * C.G / (p0 / (R * T0) * 0.3 * Math.PI * Math.cbrt(3 * V / (4 * Math.PI)) ** 2)).toFixed(2), cd05: +Math.sqrt(2 * 50 * C.G / (p0 / (R * T0) * 0.5 * Math.PI * Math.cbrt(3 * V / (4 * Math.PI)) ** 2)).toFixed(2) } },
};
writeFileSync(OUT + 'audit.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
