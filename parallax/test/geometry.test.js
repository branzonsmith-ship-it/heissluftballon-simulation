import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../geometry.js';

const view = { w: 1280, h: 720, anchorY: 0.74, farScale: 0.55 };

test('Projektion: Spielebene folgt der Kamera 1:1, der Horizont steht still', () => {
  const a = G.project(100, 0, 0, { x: 0, h: 0, zoom: 1 }, view), b = G.project(100, 0, 0, { x: 50, h: 0, zoom: 1 }, view);
  assert.equal(a.x - b.x, 50);
  const f0 = G.project(100, 0, 1, { x: 0, h: 0, zoom: 1 }, view), f1 = G.project(100, 0, 1, { x: 500, h: 300, zoom: 1 }, view);
  assert.deepEqual(f0, f1);
  const m0 = G.project(0, 0, 0.5, { x: 0, h: 0, zoom: 1 }, view), m1 = G.project(0, 0, 0.5, { x: 100, h: 0, zoom: 1 }, view);
  assert.ok(m0.x - m1.x > 0 && m0.x - m1.x < 100, 'mittlere Tiefe bewegt sich langsamer');
});

test('Projektion und Rückprojektion heben sich auf', () => {
  const cam = { x: 320, h: 140, zoom: 1.3 };
  for (const d of [0, 0.3, 0.8, -0.2]) {
    const s = G.project(77, 210, d, cam, view), w = G.unproject(s.x, s.y, d, cam, view);
    assert.ok(Math.abs(w.x - 77) < 1e-9 && Math.abs(w.h - 210) < 1e-9);
  }
});

test('Tiefe: fern kleiner und dunstiger', () => {
  assert.ok(G.depthScale(1) < G.depthScale(0.5) && G.depthScale(0.5) < G.depthScale(0));
  assert.ok(G.depthScale(-0.3) > 1);
  assert.ok(G.hazeAmount(0.9) > G.hazeAmount(0.3));
  assert.equal(G.hazeAmount(0), 0);
  assert.equal(G.mix('#000000', '#ffffff', 0.5), '#808080');
});

test('Formen sind deterministisch, geschlossen und kachelbar', () => {
  for (const style of ['rolling', 'jagged', 'mesa', 'cones', 'cliff']) {
    const a = G.ridgePoints({ style, seed: 5 }), b = G.ridgePoints({ style, seed: 5 }), c = G.ridgePoints({ style, seed: 6 });
    assert.deepEqual(a, b);
    assert.notDeepEqual(a, c);
    assert.equal(a[1][1], a[a.length - 2][1], `${style}: Ränder gleich hoch`);
    assert.ok(a.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)));
  }
  assert.throws(() => G.shapePoints({ kind: 'nope' }));
});

test('Schnittkante bleibt nah an der Vorlage – die Trefferform ist die Vorlage selbst', () => {
  const box = G.rectPoints({ w: 200, h: 100 });
  const cut = G.roughen(box, { facet: 14, amp: 1.5, seed: 3 });
  assert.ok(cut.length > box.length, 'zusätzliche Schnitte');
  for (const [x, y] of cut) {
    const dx = Math.max(0, Math.abs(x) - 100), dy = Math.max(0, -y, y - 100);
    assert.ok(Math.hypot(dx, dy) <= 1.6, 'nie mehr als amp außerhalb');
  }
  assert.ok(G.pointInPolygon(0, 50, box) && !G.pointInPolygon(0, 150, box));
  assert.deepEqual(G.roughen(box, { facet: 14, amp: 1.5, seed: 3 }), cut);
});

test('Nebelband: dicht in der Mitte, null darüber', () => {
  const fog = { base: 40, top: 200, density: 0.9, soft: 20 };
  assert.equal(G.fogDensityAt(fog, 120), 0.9);
  assert.equal(G.fogDensityAt(fog, 260), 0);
  assert.equal(G.fogDensityAt(fog, 20), 0);
  assert.ok(G.fogDensityAt(fog, 190) > 0 && G.fogDensityAt(fog, 190) < 0.9);
  assert.equal(G.fogDensityAt({ base: 0, top: 200, density: 0.9 }, 0), 0.9);
});
