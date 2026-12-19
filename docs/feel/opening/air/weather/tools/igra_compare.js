// Radiosonde gegen Analyse. Aufruf: node tools/igra_compare.js → results/igra.json und results/igra.md
// Die Sonde startet am Sunport (KABQ), rund 17 km südlich des Startfelds. Verglichen wird deshalb mit der HRRR-Säule 'kabq'
// der Startstunde (11 UTC, wo vorhanden). Höhen jeweils über dem eigenen Boden (Sonde 1619 m, Modell 1563 m).
import { writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readIgra, readHrrr, DATA } from '../lib/load.js';
import { columnFromIgra } from '../lib/igra.js';
import { columnFromHrrr } from '../lib/hrrr.js';
import { createColumn } from '../lib/column.js';
import * as th from '../lib/thermo.js';
import { WeatherSettings as K } from '../tuning.js';
const OUT = fileURLToPath(new URL('../results/', import.meta.url));
const raw = readIgra(), mean = (a) => a.reduce((s, v) => s + v, 0) / a.length, rms = (a) => Math.sqrt(mean(a.map((v) => v * v)));
const at = (col, ground, agl) => col.sampleGeopotential(ground + agl);
function describe(vAt) { // gleiche Kriterien wie box_analysis.js
  const band = (lo, hi) => { const v = []; for (let z = lo; z <= hi; z += 10) { const x = vAt(z); if (x != null) v.push(x); } return v; };
  const low = mean(band(...K.box.lowBand)), up = band(...K.box.upperBand), upMax = Math.max(...up), upMin = Math.min(...up);
  let turn = null; for (let z = 30; z < 1500; z += 10) { const x = vAt(z); if (x != null && Math.sign(x) !== Math.sign(low) && Math.abs(x) > 0.3) { turn = z; break; } }
  const type = low <= -K.box.minSpeed && upMax >= K.box.minSpeed ? 'box' : low >= K.box.minSpeed && upMin <= -K.box.minSpeed ? 'box-umgekehrt' : Math.abs(low) < K.box.minSpeed ? 'unten-still' : low < 0 ? 'durchgehend-sued' : 'durchgehend-nord';
  return { type, low, upMax, hUpMax: K.box.upperBand[0] + 10 * up.indexOf(upMax), turn };
}
const bands = [[50, 150], [150, 500], [500, 1200]], dv = bands.map(() => []), dvec = bands.map(() => []), dT = bands.map(() => []);
const rows = [], confusion = {}, turnDiff = [];
for (const s of raw.soundings) {
  const rec = columnFromIgra(s, { url: raw.source.url, stationElevation: +raw.station.list_record.slice(31, 37) }), date = rec.valid_utc.slice(0, 10);
  const sonde = createColumn(rec, K.column), g1 = rec.site.elevation_gpm;
  const hour = [11, 12, 13].find((h) => existsSync(`${DATA}hrrr/hrrr_${date.replaceAll('-', '')}_${h}z.json`));
  const hrec = columnFromHrrr(readHrrr(date, hour), 'kabq'), model = createColumn(hrec, K.column), g2 = hrec.site.elevation_gpm;
  const vS = (z) => at(sonde, g1, z).v, vM = (z) => at(model, g2, Math.max(z, hrec.levels[0].h - g2)).v;
  bands.forEach(([lo, hi], i) => { for (let z = lo; z <= hi; z += 50) { const a = at(sonde, g1, z), b = at(model, g2, z); if (a.v == null || b.v == null) continue; dv[i].push(b.v - a.v); dvec[i].push(Math.hypot(b.u - a.u, b.v - a.v)); if (a.T != null && b.T != null) dT[i].push(b.T - a.T); } });
  const dS = describe(vS), dM = describe(vM);
  confusion[`${dS.type} | ${dM.type}`] = (confusion[`${dS.type} | ${dM.type}`] || 0) + 1;
  if (dS.turn != null && dM.turn != null) turnDiff.push(dM.turn - dS.turn);
  const sfc = rec.levels[0];
  rows.push({ date, release: rec.release_utc, modelledHeights: rec.modelledHeights, heightCheckMax: rec.heightCheck.length ? Math.max(...rec.heightCheck.map(Math.abs)) : null, levelsBelow1500m: rec.levels.filter((l) => l.h - g1 <= 1500).length, analysisHour: hour, sonde: dS, analysis: dM,
    surface: { T: sfc.T, ...th.windFromComponents(sfc.u ?? 0, sfc.v ?? 0) }, inversionK: Math.max(...rec.levels.filter((l) => l.h - g1 <= 600 && l.T != null).map((l) => l.T)) - sfc.T,
    profile: [50, 100, 200, 300, 400, 600, 800, 1000, 1200].map((z) => [z, +(vS(z) ?? NaN).toFixed(1), +(vM(z) ?? NaN).toFixed(1)]) });
}
const agree = rows.filter((r) => r.sonde.type === r.analysis.type).length;
const boxS = rows.filter((r) => r.sonde.type === 'box'), boxM = rows.filter((r) => r.analysis.type === 'box');
const summary = { generated_by: 'tools/igra_compare.js', station: raw.station.list_record, soundings: rows.length, missingDates: 80 - rows.length, soundingsWithModelledHeights: rows.filter((r) => r.modelledHeights > 0).length, worstHeightCheckM: +Math.max(...rows.filter((r) => r.modelledHeights > 0).map((r) => r.heightCheckMax ?? 0)).toFixed(1), analysisHours: rows.reduce((o, r) => ((o[r.analysisHour] = (o[r.analysisHour] || 0) + 1), o), {}),
  note: 'Sounding released about 11 UTC at the Sunport. Analysis column: HRRR grid point kabq at 11 UTC, the hour of release (12 or 13 UTC only if that file is missing; see analysisHour per row). HRRR assimilates this sounding, so agreement is expected and is a check of representation, not of forecast skill. v = northward wind component.',
  bands, northwardWind: { bias: dv.map((a) => +mean(a).toFixed(2)), rms: dv.map((a) => +rms(a).toFixed(2)), n: dv.map((a) => a.length) }, windVectorRms: dvec.map((a) => +rms(a).toFixed(2)),
  temperature: { bias: dT.map((a) => +mean(a).toFixed(2)), rms: dT.map((a) => +rms(a).toFixed(2)) },
  patterns: { sameType: agree, of: rows.length, boxInSonde: boxS.length, boxInAnalysis: boxM.length, boxInBoth: boxS.filter((r) => r.analysis.type === 'box').length, confusion },
  turningHeight: { n: turnDiff.length, bias: +mean(turnDiff).toFixed(0), rms: +rms(turnDiff).toFixed(0) },
  sondeInversionMedianK: +[...rows.map((r) => r.inversionK)].sort((a, b) => a - b)[Math.floor(rows.length / 2)].toFixed(1),
  scenarioDays: rows.filter((r) => ['2021-10-04', '2023-10-06', '2021-10-17', '2023-10-14'].includes(r.date)) };
writeFileSync(OUT + 'igra.json', JSON.stringify({ summary, rows }, null, 1));
const f = (v, n = 1) => (v == null || Number.isNaN(v) ? '–' : v.toFixed(n));
let md = `# Radiosonde (gemessen) gegen HRRR-Analyse am Sunport\n\nErzeugt von \`node tools/igra_compare.js\`. v = Windanteil nach Norden in m/s, Höhen über Grund.\n\n| Datum | Start UTC | Sonde: Typ | unten | max. oben (Höhe) | Umkehr | Analyse: Typ | unten | max. oben (Höhe) | Umkehr |\n|---|---|---|---|---|---|---|---|---|---|\n`;
for (const r of rows) md += `| ${r.date} | ${r.release?.slice(11, 16) ?? '–'} | ${r.sonde.type} | ${f(r.sonde.low)} | ${f(r.sonde.upMax)} (${r.sonde.hUpMax}) | ${r.sonde.turn ?? '–'} | ${r.analysis.type} | ${f(r.analysis.low)} | ${f(r.analysis.upMax)} (${r.analysis.hUpMax}) | ${r.analysis.turn ?? '–'} |\n`;
writeFileSync(OUT + 'igra.md', md);
const { scenarioDays, ...short } = summary; console.log(JSON.stringify(short, null, 1));
for (const r of scenarioDays) console.log(r.date, 'release', r.release, 'hour', r.analysisHour, 'sonde', JSON.stringify(r.sonde), 'analysis', JSON.stringify(r.analysis), 'sfc', f(r.surface.speed), f(r.surface.dirFrom, 0), f(r.surface.T), 'inv', f(r.inversionK), '\n   z/sonde/analysis', JSON.stringify(r.profile));
