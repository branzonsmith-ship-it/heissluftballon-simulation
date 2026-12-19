import test from 'node:test';
import assert from 'node:assert/strict';
import { createWindField } from '../../../../wind/index.js';
import { loadProfile } from '../../../../wind/profiles.js';
import '../../../../prototypes/d-albuquerque/game/wind.js';
import '../../../../prototypes/d-albuquerque/game/tuning.js';
import './model.js';

const profile = await loadProfile('albuquerque');
const study = WindStudy.create(createWindField, profile);
const { at, stop, probe } = study;
const tune = HB.abq.tune;
const close = (x, y, error = 1e-6) => assert.ok(Math.abs(x - y) < error, `${x} ≠ ${y}`);

test('Bei der Bremsung kehrt nur der scheinbare Wind um', () => {
  assert.equal(stop, 6);
  assert.equal(at(0).x, 72);
  assert.ok(at(0).relative > 0);
  assert.ok(Math.abs(at(4.992).relative) < 0.01);
  assert.equal(at(stop).relative, at(stop).wind);
  assert.equal(at(stop).wind, probe(0).wind);
  assert.equal(at(stop + 1).x, 0);
  let changes = 0;
  for (let i = 1; i <= 700; i++) {
    const t = i / 100, a = at(t - .01), b = at(t);
    assert.ok(b.wind < 0 && b.x <= a.x && b.speed >= a.speed && b.speed <= 0);
    if (b.relative * a.relative < 0) changes++;
    close((at(t + .0001).x - at(t - .0001).x) / .0002, b.speed);
  }
  assert.equal(changes, 1);
});

test('Die Spur folgt dem örtlichen Modellwind in beiden Richtungen', () => {
  const field = createWindField(profile);
  const rate = tune.clock.rate;
  const dt = .0001;
  for (const t of [.5, 1.5, 1.94, 2.4, 3.2, 4.2, 5]) {
    const { x, h, wind } = probe(t);
    const a = probe(t - dt), b = probe(t + dt);
    const time = tune.wind.hour * 3600 + rate * t;
    const flow = field.wind(x, h, time);
    close(wind, flow.u);
    close((b.x - a.x) / (2 * dt * rate), flow.u, .001);
    close((b.h - a.h) / (2 * dt * rate), flow.w + tune.start.probeSpeed, .001);
    close(at(stop + t).wind, field.wind(0, tune.world.pilotBase, time).u);
  }
  assert.ok(probe(1.9).wind < 0 && probe(2).wind > 0);
  assert.ok(probe(4.2).x < 0 && probe(4.3).x > 0);
});

test('Wiederholungen, Rücklauf und Seitenwechsel bleiben reproduzierbar', () => {
  const fresh = WindStudy.create(createWindField, profile);
  const first = fresh.probe(1.03);
  const end = fresh.probe(50);
  assert.deepEqual(end, fresh.probe(60));
  assert.deepEqual(first, fresh.probe(1.03));
  assert.deepEqual(first, probe(1.03));
  assert.deepEqual(probe(-1), probe(0));
  assert.throws(() => at(NaN), TypeError);
  const right = WindStudy.create(createWindField, { layers: [{from: 0, speed: 4}] });
  assert.ok(right.at(stop).relative > 0 && right.probe(5).x > 0);
});
