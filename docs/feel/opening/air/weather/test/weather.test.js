// node --test docs/feel/opening/air/weather/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as th from '../lib/thermo.js';
import { createColumn } from '../lib/column.js';
import { rotateGridWind } from '../lib/hrrr.js';
import { createWindField } from '../lib/windfield.js';
import { flyPibal, inferWinds, observe } from '../lib/pibal.js';
import { profileFor, listHrrr, readIsd, readIgra } from '../lib/load.js';
import { parseHeader, parseLevel, columnFromIgra } from '../lib/igra.js';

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

test('IGRA: Kopf- und Datenzeile nach Formatbeschreibung, Rohwerte bleiben erhalten', () => {
  const raw = readIgra();
  assert.equal(raw.kind, 'measured'); assert.match(raw.station.list_record, /^USM00072365  35\.0378 -106\.6219 1619\.0/);
  const s = raw.soundings.find((x) => x.header.startsWith('#USM00072365 2023 10 06 12'));
  const h = parseHeader(s.header);
  assert.deepEqual([h.id, h.year, h.month, h.day, h.hour, h.release.hour, h.release.minute, h.numLevels], ['USM00072365', 2023, 10, 6, 12, 11, 2, 196]);
  near(h.lat, 35.0378, 1e-9); near(h.lon, -106.6219, 1e-9); assert.equal(s.levels.length, 196);
  const l = parseLevel('21     0  84406B 1619   135B  480   108   348    26 ');
  assert.equal(l.surface, true); assert.equal(l.p, 84406); assert.equal(l.pFlag, 'B'); assert.equal(l.gph, 1619); assert.equal(l.zFlag, '');
  near(l.T, 286.65, 1e-9); near(l.rh, 48, 1e-9); near(l.dewpointDepression, 10.8, 1e-9); assert.equal(l.windDir, 348); near(l.windSpeed, 2.6, 1e-9); assert.equal(l.etime, 0);
  assert.equal(parseLevel('20   105  80915  1975B  156B  410   132   355    33 ').etime, 65); // 1 min 05 s
  const miss = parseLevel('20 -9999  82900 -9999 -9999 -9999 -9999   215    26 '); // echte Zeile vom 2022-10-01: nur Druck und Wind
  assert.equal(miss.p, 82900); assert.equal(miss.gph, null); assert.equal(miss.T, null); assert.equal(miss.rh, null); assert.equal(miss.etime, null); assert.equal(miss.windDir, 215); near(miss.windSpeed, 2.6, 1e-9);
});

test('IGRA: Säule ist gemessen, hydrostatisch stimmig, Morgenaufstieg unter Stunde 11 wird gefunden', () => {
  const raw = readIgra();
  assert(raw.soundings.length >= 79);
  const odd = raw.soundings.find((x) => x.header.startsWith('#USM00072365 2021 10 04 11'));
  assert(odd, 'Aufstieg vom 2021-10-04 trägt die nominelle Stunde 11');
  let worst = 0, gts = 0, windOnly = 0;
  for (const s of raw.soundings) {
    const rec = columnFromIgra(s, { stationElevation: 1619 }), col = createColumn(rec);
    assert.equal(rec.kind, 'radiosonde'); near(rec.site.elevation_gpm, 1619, 1e-9); near(rec.levels[0].h, 1619, 1e-9);
    const a = col.sampleGeopotential(rec.levels[0].h);
    if (a.kind.T === 'missing') { windOnly++; continue; } // 2023-10-08 meldet unter 700 hPa nur Wind
    assert.equal(a.kind.T, 'measured'); assert.equal(a.kind.rho, 'modelled');
    assert(['measured', 'missing'].includes(a.kind.u), a.kind.u); // manche Bodenmeldung trägt keinen Wind
    assert(['modelled', 'missing'].includes(a.kind.q), a.kind.q);
    assert.equal(col.sampleGeopotential(rec.levels[0].h + 20).kind.T, 'interpolated');
    assert(rec.levels.filter((l) => l.h < 3200 && l.u != null).length >= 5, 'Wind in den untersten 1,5 km');
    if (rec.modelledHeights > 0) gts++;
    for (const d of rec.heightCheck) if (rec.modelledHeights > 0) worst = Math.max(worst, Math.abs(d)); // berechnete gegen gemeldete Höhe an Hauptdruckflächen
  }
  assert(windOnly <= 1, `${windOnly} Aufstiege ohne Bodentemperatur`); assert(gts >= 20, `${gts} Aufstiege mit berechneten Höhen`); assert(worst < 40, `größte Höhenabweichung ${worst} m`);
});
