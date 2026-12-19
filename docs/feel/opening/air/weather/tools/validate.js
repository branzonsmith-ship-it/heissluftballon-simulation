// Vergleich mit unabhängigen bzw. teilunabhängigen Daten und Rechenzeit. Aufruf: node tools/validate.js → results/validation.json
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { listHrrr, profileFor, readIsd } from '../lib/load.js';
import { createWindField } from '../lib/windfield.js';
import * as th from '../lib/thermo.js';
const OUT = fileURLToPath(new URL('../results/', import.meta.url));
const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length), mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const isd = readIsd(), all = listHrrr(), days = all.filter((d) => d.hourUtc === 13);
const off = { turbulence: { enabled: false } };
const bands = [[10, 150], [150, 500], [500, 1200]];
const bandMean = (f, t, [lo, hi]) => { const v = []; for (let z = lo; z <= hi; z += 10) v.push(f.sample(0, z, t).mean.along); return mean(v); };

// 1) Analyse am Gitterpunkt KABQ (unterstes Niveau, rund 10 m) gegen ASOS-Messung 12:5x UTC
const dU = [], dV = [], dSpeed = [], dT = [], rows = [];
for (const d of days) {
  const ob = isd.obs.find((o) => o.utc.startsWith(d.date + 'T12:5') && o.report === 'FM-15');
  if (!ob || ob.wind_speed_ms == null || ob.temp_K == null) continue;
  const p = profileFor(d.date, [13], { ...off, site: 'kabq' }), lev = p.columns[0].record.levels[0];
  const o = ob.wind_dir_from_deg == null ? { u: 0, v: 0 } : th.componentsFromWind(ob.wind_speed_ms, ob.wind_dir_from_deg);
  if (ob.wind_dir_from_deg == null && ob.wind_speed_ms > 0) continue; // veränderliche Richtung: kein Vektorvergleich
  dU.push(lev.u - o.u); dV.push(lev.v - o.v); dSpeed.push(Math.hypot(lev.u, lev.v) - ob.wind_speed_ms); dT.push(lev.T - ob.temp_K);
  rows.push({ date: d.date, obs: [ob.wind_dir_from_deg, ob.wind_speed_ms, ob.temp_K], analysis: [+th.windFromComponents(lev.u, lev.v).dirFrom?.toFixed(0), +Math.hypot(lev.u, lev.v).toFixed(2), +lev.T.toFixed(2)] });
}
// 2) Reichweite einer Säule: Fiesta Park gegen KABQ (17 km) zur selben Zeit; 3) Streuung im 3×3-Gitter
const spatial = bands.map(() => []), spread = [];
for (const d of days) {
  const a = createWindField(profileFor(d.date, [13], off)), b = createWindField(profileFor(d.date, [13], { ...off, site: 'kabq' }));
  bands.forEach((bd, i) => spatial[i].push(bandMean(a, a.profile.t0, bd) - bandMean(b, b.profile.t0, bd)));
  for (const l of a.columns[0].record.levels.slice(1, 9)) spread.push(Math.hypot(l.spread3x3.u, l.spread3x3.v));
}
// 4) Wie schnell veraltet eine Sondierung? Änderung von Stunde zu Stunde an den vier Szenariotagen (11–16 UTC)
const byDate = {}; for (const d of all) (byDate[d.date] ||= []).push(d.hourUtc);
const hourly = bands.map(() => []), twoHour = bands.map(() => []);
const multi = Object.entries(byDate).filter(([, h]) => h.length >= 3); // alle Tage mit mindestens 11, 12 und 13 UTC
for (const [date, hours] of multi) {
  const f = hours.sort((a, b) => a - b).map((h) => createWindField(profileFor(date, [h], off)));
  for (let i = 1; i < f.length; i++) bands.forEach((bd, k) => hourly[k].push(bandMean(f[i], f[i].profile.t0, bd) - bandMean(f[i - 1], f[i - 1].profile.t0, bd)));
  for (let i = 2; i < f.length; i++) bands.forEach((bd, k) => twoHour[k].push(bandMean(f[i], f[i].profile.t0, bd) - bandMean(f[i - 2], f[i - 2].profile.t0, bd)));
}
// 5) Rechenzeit
const p = profileFor('2023-10-07'), t0 = performance.now(); let f;
for (let i = 0; i < 20; i++) f = createWindField(p);
const build = (performance.now() - t0) / 20;
const bench = (field, n = 400000) => { const s = performance.now(); let acc = 0; for (let i = 0; i < n; i++) acc += field.wind((i * 37) % 4000, 20 + (i * 13) % 1200, p.t0 + (i % 600)).u; return { perSecond: Math.round(n / ((performance.now() - s) / 1000)), acc }; };
const withGust = bench(f).perSecond, mean_ = bench(createWindField({ ...p, turbulence: { enabled: false } })).perSecond;
const out = {
  generated_by: 'tools/validate.js',
  surface_kabq: { n: dU.length, note: 'HRRR assimilates METAR, so this is a consistency check, not an independent validation. Analysis level is about 10 m above model ground; ASOS wind at 10 m, temperature at 2 m; ASOS wind is reported in whole knots and 10 degree steps.',
    windVectorRms: +Math.hypot(rms(dU), rms(dV)).toFixed(2), speedBias: +mean(dSpeed).toFixed(2), speedRms: +rms(dSpeed).toFixed(2), tempBias: +mean(dT).toFixed(2), tempRms: +rms(dT).toFixed(2) },
  representativeness: { bands, fiestaMinusKabqRms: spatial.map((a) => +rms(a).toFixed(2)), n: days.length, grid3x3SpreadMean: +mean(spread).toFixed(2), note: 'Along-valley wind difference between two grid columns 17 km apart, same analysis time.' },
  staleness: { days: multi.map(([d]) => d), bands, rmsChange1h: hourly.map((a) => +rms(a).toFixed(2)), rmsChange2h: twoHour.map((a) => +rms(a).toFixed(2)), n1h: hourly[0].length },
  benchmark: { node: process.version, buildMs: +build.toFixed(2), windCallsPerSecondWithGusts: withGust, windCallsPerSecondMeanOnly: mean_ },
  rows,
};
writeFileSync(OUT + 'validation.json', JSON.stringify(out, null, 1));
const { rows: _, ...short } = out; console.log(JSON.stringify(short, null, 1));
