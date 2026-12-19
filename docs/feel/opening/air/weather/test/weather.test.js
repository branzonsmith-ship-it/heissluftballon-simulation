// node --test docs/feel/opening/air/weather/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as th from '../lib/thermo.js';
import { createColumn } from '../lib/column.js';
import { rotateGridWind } from '../lib/hrrr.js';
import { createWindField } from '../lib/windfield.js';
import { flyPibal, inferWinds, observe } from '../lib/pibal.js';
import { profileFor, listHrrr, readIsd } from '../lib/load.js';

const near = (a, b, e, msg) => assert(Math.abs(a - b) <= e, `${msg ?? ''} ${a} / ${b}`);
// Kleine künstliche Säule NUR zur Prüfung der Rechenwege. Keine Beobachtung.
const synthetic = (over = {}) => ({
  id: 'synthetic-test', kind: 'radiosonde', site: { lat: 35, elevation_gpm: 1600 },
  levels: [
    { h: 1600, p: 84000, T: 283, q: 0.004, ...th.componentsFromWind(3, 359) },
    { h: 1700, p: null, T: 284, q: 0.004, u: null, v: null },
    { h: 1900, p: 81000, T: 283.5, q: 0.003, ...th.componentsFromWind(3, 1) },
    { h: 2600, p: 74400, T: 279, q: 0.002, ...th.componentsFromWind(6, 180) },
  ], ...over,
});

test('Höhenmaße: geopotentiell ↔ geometrisch, Breite und Schwere', () => {
  near(th.gravity(45), 9.80620, 2e-4); near(th.gravity(0), 9.78033, 1e-4);
  for (const z of [0, 1600, 5000, 30000]) near(th.geometricFromGeopotential(th.geopotentialFromGeometric(z, 35), 35), z, 1e-6);
  const d = th.geometricFromGeopotential(5000, 35) - 5000;
  assert(d > 6 && d < 11, `Unterschied bei 5 km: ${d}`); // Meter, nicht Kilometer
});

test('Feuchte: virtuelle Temperatur, Taupunkt hin und zurück', () => {
  near(th.saturationVapourPressure(293.15), 2338, 12); // Tabellenwert 2339 Pa
  near(th.virtualTemperature(300, 0.01), 301.82, 0.02);
  const q = th.specificHumidityFromDewpoint(278.15, 85000);
  near(th.dewpointFromSpecificHumidity(q, 85000), 278.15, 1e-6);
  assert(th.density(85000, 283, 0.006) < th.density(85000, 283, 0)); // feuchte Luft ist leichter
});

test('Wind über Nord: 359° und 1° ergeben 0°, nicht 180°', () => {
  const c = createColumn(synthetic()), s = c.sampleGeopotential(1750);
  const w = th.windFromComponents(s.u, s.v);
  near(w.speed, 3, 0.01); assert(w.dirFrom < 1.01 || w.dirFrom > 358.99, `Richtung ${w.dirFrom}`);
  assert.equal(s.kind.u, 'interpolated');
});

test('Anker, fehlende Niveaus, Ende der Beobachtung', () => {
  const c = createColumn(synthetic());
  const a = c.sampleGeopotential(1600);
  assert.equal(a.kind.T, 'measured'); assert.equal(a.kind.rho, 'modelled'); near(a.T, 283, 1e-9);
  const m = c.sampleGeopotential(1700); // Temperatur gemessen, Wind und Druck fehlen auf diesem Niveau
  assert.equal(m.kind.T, 'measured'); assert.equal(m.kind.u, 'interpolated'); assert.equal(m.kind.p, 'interpolated');
  const above = c.sampleGeopotential(2601), below = c.sampleGeopotential(1590);
  assert.equal(above.support, false); assert.equal(above.T, null); assert.equal(above.kind.u, 'missing'); assert.equal(below.support, false);
  const gap = createColumn(synthetic(), { maxWindGap: 100 }).sampleGeopotential(1750);
  assert.equal(gap.kind.u, 'missing'); assert.equal(gap.u, null); assert.notEqual(gap.T, null);
  assert.throws(() => createColumn({ ...synthetic(), levels: [{ h: 1, T: 1 }] }));
  assert.throws(() => createColumn({ ...synthetic(), levels: [{ h: 2, T: 1 }, { h: 2, T: 1 }] }));
});

test('Stationshöhe: geometrische Eingabe wird in geopotentielle Meter umgerechnet', () => {
  const c = createColumn(synthetic());
  const z = th.geometricFromGeopotential(1900, 35);
  assert(z - 1900 > 1.5 && z - 1900 < 3.5);
  near(c.sample(z).p, 81000, 1e-6); near(c.sample(z).h, 1900, 1e-6);
});

test('Hydrostatik: künstliche Säule erkennt eine Druckinversion als großen Rest', () => {
  const good = createColumn(synthetic()).hydrostaticCheck();
  for (const r of good) assert(Math.abs(r.residual) < 25, JSON.stringify(r));
  const bad = synthetic(); bad.levels[2].p = 85000; // Druck steigt mit der Höhe
  assert(createColumn(bad).hydrostaticCheck().some((r) => Math.abs(r.residual) > 200));
});

test('Echte HRRR-Säulen: Hydrostatik, Monotonie, Herkunft', () => {
  const days = listHrrr().filter((d) => d.hourUtc === 13);
  assert(days.length >= 80);
  let worst = 0, cum = 0;
  for (const d of days) {
    const col = createWindField(profileFor(d.date)).columns[0];
    assert.equal(col.record.kind, 'analysis'); assert.match(col.record.source.url, /^https:\/\/noaa-hrrr-bdp-pds\.s3\.amazonaws\.com\/hrrr\.\d{8}\/conus\/hrrr\.t13z\.wrfnatf00\.grib2$/);
    const rows = col.hydrostaticCheck(); let sum = 0;
    for (const r of rows) { worst = Math.max(worst, Math.abs(r.residual)); sum += r.residual; }
    cum = Math.max(cum, Math.abs(sum) / (col.anchors.at(-1).h - col.anchors[0].h));
    for (let i = 1; i < col.anchors.length; i++) assert(col.anchors[i].p < col.anchors[i - 1].p);
  }
  assert(worst < 6, `größter Schichtrest ${worst} m`); assert(cum < 0.006, `kumuliert ${cum}`);
});

test('Gitterwind wird auf Erdkoordinaten gedreht', () => {
  const r = rotateGridWind(0, 10, -106.6); // Gitter-Nord zeigt bei Albuquerque etwa 5,7° westlich von Nord
  near(Math.hypot(r.u, r.v), 10, 1e-9); near(Math.atan2(r.u, r.v) * 180 / Math.PI, -5.66, 0.05);
  const z = rotateGridWind(3, 4, -97.5); near(z.u, 3, 1e-12); near(z.v, 4, 1e-12);
});

test('Windfeld: Schnittstelle, Determinismus, Boden, divergenzfreie Böen', () => {
  const p = profileFor('2023-10-07');
  const f = createWindField(p), g = createWindField(profileFor('2023-10-07'));
  for (const k of ['wind', 'layers', 'terrainAt', 'profile']) assert(k in f);
  const a = f.wind(120, 300, p.t0 + 17), b = g.wind(120, 300, p.t0 + 17);
  assert.deepEqual(a, b); assert.deepEqual(Object.keys(a).sort(), ['u', 'w']);
  assert.deepEqual(f.wind(0, 0, p.t0), { u: 0, w: 0 });
  let maxDiv = 0, maxW = 0;
  for (let i = 0; i < 400; i++) {
    const x = (i * 97) % 3000, h = 42.5 + 5 * ((i * 53) % 210), t = p.t0 + i, e = 0.05; // Abschnittsmitten der 5-m-Tabelle
    const du = (f.sample(x + e, h, t).gust.u - f.sample(x - e, h, t).gust.u) / (2 * e);
    const dw = (f.sample(x, h + e, t).gust.w - f.sample(x, h - e, t).gust.w) / (2 * e);
    maxDiv = Math.max(maxDiv, Math.abs(du + dw)); maxW = Math.max(maxW, Math.abs(f.sample(x, h, t).w));
  }
  assert(maxDiv < 2e-5, `Divergenz ${maxDiv} 1/s`); // Geschwindigkeitsgradienten selbst liegen bei 0,1 1/s assert(maxW < 1.5, `w ${maxW}`);
  const L = f.layers(); assert(L.length >= 2 && L.at(-1).to === null);
  for (let i = 1; i < L.length; i++) assert.equal(L[i].from, L[i - 1].to);
  assert.notDeepEqual(createWindField({ ...p, seed: p.seed + 1 }).wind(120, 300, p.t0 + 17), a);
});

test('Planungsgrenze: was über dem Pilotballon liegt, ändert die Schätzung nicht', () => {
  const p = profileFor('2023-10-07', [13], { turbulence: { enabled: false } });
  const q = structuredClone(p);
  for (const l of q.columns[0].record.levels) if (l.h - q.columns[0].record.site.elevation_gpm > 900) { l.u += 9; l.v -= 7; }
  const o = { top: 600, t0: p.t0 };
  const ea = inferWinds(observe(flyPibal(createWindField(p), o), { seed: 3 })), eb = inferWinds(observe(flyPibal(createWindField(q), o), { seed: 3 }));
  assert.deepEqual(ea, eb);
  assert.notEqual(createWindField(p).wind(0, 1200, p.t0).u, createWindField(q).wind(0, 1200, p.t0).u);
});

test('Pilotballon: Schätzung trifft den wahren Wind innerhalb der angegebenen Unsicherheit', () => {
  const p = profileFor('2021-10-17', [13], { turbulence: { enabled: false } }), f = createWindField(p);
  const truth = flyPibal(f, { t0: p.t0 });
  let inside = 0, n = 0;
  for (let s = 1; s <= 30; s++) for (const e of inferWinds(observe(truth, { seed: s }))) {
    if (e.h < 150 || e.h > 1050) continue;
    let mean = 0, c = 0; for (let z = e.h - e.resolution / 2; z <= e.h + e.resolution / 2; z += 10) { mean += f.sample(0, z, p.t0).mean.along; c++; }
    n++; if (Math.abs(e.u - mean / c) <= 2 * e.sigmaU + 0.15) inside++;
  }
  assert(inside / n > 0.85, `Überdeckung ${inside / n}`);
});

test('Bodenbeobachtungen: Herkunft und Rohwerte bleiben erhalten', () => {
  const isd = readIsd();
  assert.equal(isd.kind, 'measured'); assert(isd.obs.length > 600);
  const o = isd.obs.find((r) => r.utc === '2023-10-07T12:52:00Z');
  assert.equal(o.raw.WND, '310,5,N,0015,5'); assert.equal(o.wind_dir_from_deg, 310); near(o.wind_speed_ms, 1.5, 1e-9); near(o.temp_K, 283.15, 1e-9);
});

test('Vergleich mit der bestehenden Standardatmosphäre (../column.js): gleiche Gaskonstante, gleiche Dichte', () => {
  const require = createRequire(import.meta.url);
  require('../../column.js');
  const a = globalThis.Column.air(1632);
  near(th.RD, globalThis.Column.R, 1e-12); near(th.density(a.p, a.T, 0), a.rho, 1e-9);
});
