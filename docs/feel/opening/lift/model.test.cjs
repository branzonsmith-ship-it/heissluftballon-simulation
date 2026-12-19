const assert = require('node:assert/strict');
for (const file of ['state', 'physics/constants', 'physics/atmosphere', 'physics/balloon'])
  require('../../../../src/' + file + '.js');
for (const file of ['wind', 'tuning', 'level'])
  require('../../../../prototypes/d-albuquerque/game/' + file + '.js');
require('./model.js');

const { run } = globalThis.LiftStudy;
const [heavy, middle, light] = [3, 2, 1].map(bags => run({ bags }));
assert.deepEqual(heavy, run());
assert.deepEqual([heavy.mass, middle.mass, light.mass], [545, 530, 515]);
assert.deepEqual([heavy, middle, light].map(s => +s.peak.toFixed(2)), [0, 2.18, 28.90]);
assert.deepEqual([heavy, middle, light].map(s => +s.hover.toFixed(1)), [59.6, 57.9, 56.3]);
assert.equal(heavy.airborne, false);
assert.equal(heavy.landing, null);
assert.equal(heavy.samples.length, 601);
assert.equal(heavy.samples.at(-1).t, 60);
assert.ok(Math.abs(heavy.samples[0].ground - 5.2223) < 1e-4);
for (const s of [middle, light]) {
  const first = s.samples[0];
  assert.equal(first.celsius, 59);
  assert.equal(first.ground, 0);
  assert.equal(first.lift, heavy.samples[0].lift);
  assert.equal(first.vy, 0);
  assert.ok(s.samples[1].vy > 0);
  assert.equal(s.airborne, true);
}
assert.ok(light.samples[1].vy > middle.samples[1].vy);
assert.equal(middle.samples.at(-1).h, 0);
assert.equal(middle.landing, 40.55);
assert.equal(middle.samples.at(-1).t, middle.landing);
assert.equal(+light.samples[300].h.toFixed(2), 13.76);
assert.ok(light.samples.at(-1).vy > 0);
assert.equal(light.landing, null);
assert.equal(light.samples.at(-1).t, 60);

const pulse = run({ burn: 1.5 });
assert.ok(pulse.airborne);
assert.equal(pulse.samples[1].vy, 0);
assert.ok(pulse.samples[1].ground < heavy.samples[0].ground);
assert.ok(pulse.samples[16].celsius < pulse.samples[15].celsius);
assert.ok(pulse.samples[16].vy > pulse.samples[15].vy);
assert.ok(run({burn: 0.001}).samples[1].celsius > heavy.samples[1].celsius);
assert.ok(run({burn: 0.001}).samples[1].celsius < run({burn: 0.01}).samples[1].celsius);
for (const s of [light, middle, heavy, pulse]) {
  s.samples.slice(0, -1).forEach(({ t }, i) => assert.equal(t, i / 10));
  assert.ok(s.samples.every(p => p.h >= 0 && p.ground >= 0 && (p.h === 0 || p.ground === 0)));
}

// Einen Sack in Bewegung entfernen. Die Kraft ändert sich vor der Geschwindigkeit.
const state = HB.state.createState({ balloon: { altitude: 2, vy: -0.5, innerTemp: 332.15 } });
const physics = HB.physics.balloon;
const force = physics.computeDerived(state, 0).forces.netY;
state.params.emptyMass -= HB.abq.level.sandbagKg;
const change = physics.computeDerived(state, 0).forces.netY - force;
assert.ok(Math.abs(change - 15 * HB.physics.constants.G) < 1e-8);
assert.equal(state.balloon.vy, -0.5);

assert.equal(run({ celsius: 8 }).samples[0].lift, 0);
assert.equal(run({ celsius: 120, burn: 60 }).samples.at(-1).celsius, 120);
for (const params of [{ bags: 0 }, { bags: 4 }, { bags: 1.5 }, { burn: -1 }, { burn: 61 },
  { burn: Infinity }, { celsius: NaN }, { celsius: 7 }, { celsius: 121 }, { celsius: '59' }])
  assert.throws(() => run(params), RangeError);
console.log('Auftrieb, Abkühlung, Waage, Trägheit, Aufsetzen und Eingabegrenzen geprüft.');
