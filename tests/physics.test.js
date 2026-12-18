// Physik-Plausibilitätstests. Start: node tests/physics.test.js  (kein npm nötig)
const path = require('path');
const assert = require('assert');
for (const f of ['state', 'physics/constants', 'physics/atmosphere', 'physics/balloon']) {
  require(path.join(__dirname, '..', 'src', f + '.js'));
}
const HB = globalThis.HB;
const { step, computeDerived } = HB.physics.balloon;
const DT = 1 / 60;
const run = (s, seconds) => { for (let i = 0; i < seconds / DT; i++) { step(s, DT); s.events.length = 0; } };
let failed = 0;
function test(name, fn) {
  try { fn(); console.log('✓', name); } catch (e) { failed++; console.log('✗', name, '\n  ', e.message); }
}

test('Luftdichte am Boden ≈ 1,225 kg/m³ bei 15 °C', () => {
  const s = HB.state.createState(); computeDerived(s);
  assert.ok(Math.abs(s.derived.rhoOut - 1.225) < 0.01, s.derived.rhoOut);
});

test('Dichte nimmt mit der Höhe ab', () => {
  const A = HB.physics.atmosphere;
  const r0 = A.density(A.pressure(288.15, 0), A.outsideTemp(288.15, 0));
  const r2 = A.density(A.pressure(288.15, 2000), A.outsideTemp(288.15, 2000));
  assert.ok(r2 < r0 * 0.85, `${r2} vs ${r0}`);
});

test('Schwebetemperatur am Boden liegt realistisch zwischen 60 und 110 °C', () => {
  const s = HB.state.createState(); computeDerived(s);
  const c = s.derived.equilibriumTemp - 273.15;
  assert.ok(c > 60 && c < 110, c);
});

test('Kalter Ballon bleibt am Boden', () => {
  const s = HB.state.createState(); run(s, 60);
  assert.strictEqual(s.balloon.altitude, 0);
});

test('Dauerhaft heizen → hebt innerhalb von 2 Minuten ab', () => {
  const s = HB.state.createState(); s.controls.burner = true; run(s, 120);
  assert.ok(s.balloon.altitude > 10, s.balloon.altitude);
});

test('Ohne Heizen sinkt ein schwebender Ballon wieder', () => {
  const s = HB.state.createState({ balloon: { altitude: 500, innerTemp: 273.15 + 76 } }); run(s, 400);
  assert.ok(s.balloon.altitude < 500, s.balloon.altitude);
});

test('Ventil kühlt schneller als geschlossene Hülle', () => {
  const a = HB.state.createState({ balloon: { altitude: 300, innerTemp: 360 } });
  const b = HB.state.createState({ balloon: { altitude: 300, innerTemp: 360 } });
  b.controls.vent = true; run(a, 20); run(b, 20);
  assert.ok(b.balloon.innerTemp < a.balloon.innerTemp - 3);
});

test('Wärmer draußen → höhere Schwebetemperatur nötig', () => {
  const cold = HB.state.createState({ params: { groundTemp: 278 } }); computeDerived(cold);
  const hot = HB.state.createState({ params: { groundTemp: 305 } }); computeDerived(hot);
  assert.ok(hot.derived.equilibriumTemp > cold.derived.equilibriumTemp + 20);
});

test('Wind treibt den Ballon in der Luft, nicht am Boden', () => {
  const s = HB.state.createState({ params: { windSpeed: 5 } }); run(s, 10);
  assert.strictEqual(s.balloon.x, 0);
  const t = HB.state.createState({ params: { windSpeed: 5 }, balloon: { altitude: 300, innerTemp: 349 } }); run(t, 60);
  assert.ok(t.balloon.x > 100, t.balloon.x);
});

test('Zufällige Eingaben über 20 Minuten: keine NaN, Temperatur in Grenzen', () => {
  const s = HB.state.createState({ params: { windSpeed: 4 } });
  for (let i = 0; i < 1200 / DT; i++) {
    if (i % 300 === 0) { s.controls.burner = Math.random() < 0.6; s.controls.vent = Math.random() < 0.2; }
    step(s, DT); s.events.length = 0;
    const b = s.balloon;
    assert.ok([b.altitude, b.vy, b.vx, b.innerTemp].every(Number.isFinite), 'NaN bei t=' + s.time);
    assert.ok(b.altitude >= 0 && b.innerTemp <= HB.physics.constants.MAX_INNER_TEMP + 1e-6);
  }
});

require('./validation.test.js').registerValidationTests(test);

if (failed) { console.log(`\n${failed} Test(s) fehlgeschlagen`); process.exit(1); }
console.log('\nAlle Tests bestanden.');
