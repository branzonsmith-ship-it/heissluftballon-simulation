import test from 'node:test';
import assert from 'node:assert/strict';
import { createWindField, alongAxis, sampleKeys, noise3, validateProfile } from '../index.js';
import { loadProfile, PROFILE_IDS } from '../profiles.js';
import { buildOpenMeteoUrl, convertOpenMeteo, importProfile } from '../importer.js';
import { makeFixture } from './fixture-open-meteo.js';

const H = 3600;

test('alle Profile sind gültig und liefern endliche Werte', async () => {
  for (const id of PROFILE_IDS) {
    const p = await loadProfile(id);
    assert.deepEqual(validateProfile(p), [], id);
    const f = createWindField(p);
    for (let x = -2000; x <= 2000; x += 250) for (let h = 0; h <= 900; h += 45) for (const t of [5, 9, 13, 18]) {
      const { u, w } = f.wind(x, h, t * H);
      assert.ok(Number.isFinite(u) && Number.isFinite(w), `${id} ${x} ${h} ${t}`);
      assert.ok(Math.abs(u) < 25 && Math.abs(w) < 8, `${id}: unplausibel ${u} ${w}`);
    }
  }
});

test('deterministisch: gleicher Seed gleich, anderer Seed anders', async () => {
  const p = await loadProfile('albuquerque');
  const a = createWindField(p), b = createWindField(structuredClone(p)), c = createWindField({ ...p, seed: p.seed + 1 });
  let differs = false;
  for (let i = 0; i < 50; i++) {
    const args = [i * 37 - 900, (i * 53) % 600, 7 * H + i * 11];
    assert.deepEqual(a.wind(...args), b.wind(...args));
    if (a.wind(...args).u !== c.wind(...args).u) differs = true;
  }
  assert.ok(differs);
});

test('Albuquerque: die Box – morgens unten nach Süden (−x), oben nach Norden (+x)', async () => {
  const f = createWindField(await loadProfile('albuquerque'));
  const avg = (h) => { let s = 0; for (let x = -800; x <= 400; x += 100) s += f.wind(x, h, 7 * H).u; return s / 13; };
  assert.ok(avg(50) < -3, `unten ${avg(50)}`);
  assert.ok(Math.abs(avg(138)) < 1.2, `Mitte ${avg(138)}`);
  assert.ok(avg(300) > 4, `oben ${avg(300)}`);
  const L = f.layers(7 * H);
  assert.equal(L.length, 3);
  assert.ok(L[0].speed < 0 && L[2].speed > 0);
  assert.equal(L[2].to, null);
});

test('Albuquerque: mittags ist die Box weg und es gibt Thermik', async () => {
  const f = createWindField(await loadProfile('albuquerque'));
  assert.ok(f.layers(13 * H)[0].speed > 0);
  assert.ok(f.wind(520, 300, 13 * H).w > 1.5);
  assert.ok(Math.abs(f.wind(520, 300, 7 * H).w) < 0.5);
});

test('Küste: Seewind kommt erst nachmittags und reicht nur ein Stück ins Land', async () => {
  const f = createWindField(await loadProfile('coast'));
  assert.ok(Math.abs(f.wind(-500, 150, 9 * H).u) < 1.5, 'morgens fast still');
  assert.ok(f.wind(-500, 150, 16 * H).u > 5, 'nachmittags auflandig');
  assert.ok(f.wind(3000, 500, 16 * H).u < f.wind(-500, 150, 16 * H).u - 4, 'weit im Land kein Seewind');
  assert.ok(f.wind(0, 600, 16 * H).u < -2, 'oben Rückstrom');
  assert.ok(f.wind(1500, f.terrainAt(1500) + 150, 16 * H).w > 1, 'Hebung an der Front');
});

test('Kappadokien: Kaltluft fließt von beiden Hängen ins Tal', async () => {
  const f = createWindField(await loadProfile('cappadocia'));
  const left = f.wind(-900, f.terrainAt(-900) + 30, 6 * H), right = f.wind(700, f.terrainAt(700) + 30, 6 * H);
  assert.ok(left.u > 1.5, `links talwärts ${left.u}`);
  assert.ok(right.u < -1.5, `rechts talwärts ${right.u}`);
  assert.ok(left.w < 0 && right.w < 0, 'sinkt');
  const noon = f.wind(-900, f.terrainAt(-900) + 30, 14 * H);
  assert.ok(noon.u < 0, 'nachmittags hangaufwärts');
});

test('Hilfsfunktionen', () => {
  assert.ok(Math.abs(alongAxis(5, 270, 90) - 5) < 1e-9);  // Westwind, +x = Osten
  assert.ok(Math.abs(alongAxis(5, 0, 0) + 5) < 1e-9);     // Nordwind, +x = Norden
  assert.equal(sampleKeys([{ t: 6, v: 0 }, { t: 12, v: 6 }], 9, 'v', -1), 3);
  assert.equal(sampleKeys([{ t: 22, v: 0 }, { t: 2, v: 4 }], 0, 'v', -1), 2); // über Mitternacht
  for (let i = 0; i < 100; i++) { const n = noise3(i * 0.37, i * 0.11, i * 0.9, 3); assert.ok(n >= -1 && n <= 1); }
  assert.throws(() => createWindField({ layers: [] }));
});

test('Importer: URL', () => {
  const u = new URL(buildOpenMeteoUrl({ lat: 35.2, lon: -106.6, date: '2025-10-05' }));
  assert.equal(u.searchParams.get('start_date'), '2025-10-05');
  assert.match(u.searchParams.get('hourly'), /wind_speed_850hPa/);
  assert.match(u.searchParams.get('hourly'), /geopotential_height_850hPa/);
  assert.equal(u.searchParams.get('wind_speed_unit'), 'ms');
  assert.throws(() => buildOpenMeteoUrl({ lat: 1, lon: 2, date: '5.10.2025' }));
});

test('Importer: Antwort → Profil mit Box', () => {
  const p = convertOpenMeteo(makeFixture(), { axisDeg: 0, id: 'abq-real' });
  assert.deepEqual(validateProfile(p), []);
  assert.ok(p.layers.length >= 2 && p.layers.length <= 6, `Schichten: ${p.layers.length}`);
  assert.equal(p.layers.at(-1).to, null);
  const f = createWindField(p);
  assert.ok(f.wind(0, 40, 7 * H).u < -2, 'unten nach Süden');
  assert.ok(f.wind(0, 900, 7 * H).u > 3, 'oben nach Norden');
  assert.ok(f.wind(0, 40, 14 * H).u > 0, 'nachmittags gedreht');
  assert.ok(!p.layers.some((l) => l.id === 'z-1400'), 'Druckflächen unter dem Boden fallen weg');
});

test('Importer: ohne Netz greift der Fallback', async () => {
  const fallback = await loadProfile('albuquerque');
  const offline = await importProfile({ lat: 35.2, lon: -106.6, date: '2025-10-05', fallback, fetchImpl: async () => { throw new Error('offline'); } });
  assert.equal(offline.fallback, true);
  assert.equal(offline.id, 'albuquerque');
  const online = await importProfile({ lat: 35.2, lon: -106.6, date: '2025-10-05', fallback, axisDeg: 0, fetchImpl: async () => ({ ok: true, json: async () => makeFixture() }) });
  assert.equal(online.source, 'open-meteo');
  await assert.rejects(importProfile({ lat: 1, lon: 2, date: '2025-10-05', fetchImpl: async () => ({ ok: false, status: 500 }) }));
});
