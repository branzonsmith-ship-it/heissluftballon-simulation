// Prototyp C – Absturz-Physik (Happy-Wheels-Prinzip: Scheitern soll komisch sein).
// Kleine Positions-basierte Physik: Hülle, Korb, Seile, Leute und Pakete fliegen auseinander,
// prallen von Dächern und Boden ab; an der Stromleitung bleibt der Korb hängen und pendelt.
(function (HB) {
  'use strict';
  const play = HB.courses.play;
  const GRAV = 9.81 * 1.6; // übertrieben, damit es knallt

  function pt(x, y, vx, vy, r, kind, extra) {
    return Object.assign({ x, y, px: x, py: y, vx, vy, r, kind, inv: 1 }, extra || {});
  }

  function create(run, hit) {
    const b = run.state.balloon, hull = run.hull;
    const nx = hit.nx || 0, ny = hit.ny == null ? 1 : hit.ny;
    const power = hit.soft ? 2 : 4.5 + (hit.speed || 2) * 1.6;
    const r0 = hull[0].r;
    const ex = b.x, ey = b.altitude + hull[0].dy;
    const bvx = b.vx, bvy = b.vy;
    const kx = nx * power, ky = ny * power;
    const pts = [];
    const E = pt(ex, ey, bvx + kx * 0.3, bvy + ky * 0.3 + 2, r0, 'envelope');
    const B1 = pt(b.x - 0.75, b.altitude + 0.2, bvx + kx - 2, bvy + ky + 3, 0.4, 'basket');
    const B2 = pt(b.x + 0.75, b.altitude + 0.2, bvx + kx + 2, bvy + ky + 4, 0.4, 'basket');
    pts.push(E, B1, B2);
    const cons = [
      { a: 1, b: 2, len: 1.5, k: 1 },
      { a: 0, b: 1, len: hull[0].dy - 0.5, k: 0.35, rope: true, max: true },
      { a: 0, b: 2, len: hull[0].dy - 0.5, k: 0.35, rope: true, max: true },
    ];
    // Leute: Pilot + Fahrgäste werden herausgeschleudert
    const people = 1 + run.aboard.length;
    for (let i = 0; i < people; i++) {
      const a = -Math.PI / 2 + (i - (people - 1) / 2) * 0.7 + (Math.random() - 0.5) * 0.6;
      const sp = power * (1.1 + Math.random() * 0.6) + 4;
      const vx = bvx + kx * 0.8 + Math.cos(a + Math.PI) * sp * 0.6, vy = bvy + Math.abs(Math.sin(a)) * sp + ky * 0.5;
      const head = pt(b.x + (i - 0.5) * 0.4, b.altitude + 1.9, vx + (Math.random() - 0.5) * 3, vy + 1.5, 0.3, 'head', { who: i });
      const feet = pt(b.x + (i - 0.5) * 0.4, b.altitude + 0.4, vx, vy, 0.25, 'feet', { who: i });
      pts.push(head, feet);
      cons.push({ a: pts.length - 2, b: pts.length - 1, len: 2.2, k: 1 });
    }
    for (let i = 0; i < run.parcels; i++) {
      pts.push(pt(b.x, b.altitude + 0.6, bvx + kx * 0.7 + (Math.random() - 0.5) * 8, bvy + ky * 0.7 + 3 + Math.random() * 6, 0.35, 'parcel', { rot: 0, vr: (Math.random() - 0.5) * 20 }));
    }
    // Sandsäcke und Korbsplitter
    for (let i = 0; i < 2; i++) pts.push(pt(b.x + (i ? 0.8 : -0.8), b.altitude + 0.5, bvx + kx * 0.6 + (i ? 3 : -3), bvy + ky * 0.6 + 4 + Math.random() * 4, 0.3, 'sand', { rot: 0, vr: (Math.random() - 0.5) * 14 }));
    if ((hit.speed || 0) > 3) for (let i = 0; i < 5; i++) pts.push(pt(b.x, b.altitude + 0.4, bvx + kx * 0.5 + (Math.random() - 0.5) * 12, bvy + ky * 0.5 + Math.random() * 9, 0.15, 'shard', { rot: Math.random() * 6, vr: (Math.random() - 0.5) * 30 }));
    let pin = null;
    if (hit.snag) {
      // Leitung: das nähere Korbende bleibt am Draht hängen
      const target = Math.hypot(B1.x - hit.snag.x, B1.y - hit.snag.y) < Math.hypot(B2.x - hit.snag.x, B2.y - hit.snag.y) ? 1 : 2;
      pin = { idx: target, x: hit.snag.x, y: hit.snag.y, len: Math.min(4, Math.max(1.5, Math.hypot(pts[target].x - hit.snag.x, pts[target].y - hit.snag.y))) };
      if (hit.snag.y > b.altitude + 3) pin.idx = 0; // Hülle im Draht
      pin.len = pin.idx === 0 ? 1 : pin.len;
    }
    const sparks = [];
    if (pin) for (let i = 0; i < 40; i++) sparks.push(spark(pin.x, pin.y));
    // Bei harten Treffern reißt ein Seil: die Hülle trudelt allein davon
    const snapRope = !hit.snag && (hit.speed || 0) > 2.5 ? (Math.random() < 0.5 ? 1 : 2) : 0;
    return { pts, cons, pin, sparks, t: 0, r0, bounces: 0, sound: [], shake: 1, key: run.crashKey, snagT: 0, snapRope, ropeGone: false };
  }

  function spark(x, y) {
    const a = Math.random() * Math.PI * 2, s = 4 + Math.random() * 14;
    return { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 4, life: 0.4 + Math.random() * 0.6 };
  }

  function step(run, realDt) {
    const C = run.crash, def = run.def;
    // Zeitlupe in der ersten halben Sekunde
    const slow = C.t < 0.45 ? 0.3 : 1;
    C.t += realDt;
    C.shake *= 0.9;
    const sub = 4, dt = (realDt * slow * 1.6) / sub;
    const { rects } = HB.race.sim.shapes(def);
    const E = C.pts[0];
    E.r = C.r0 * (1 - 0.55 * Math.min(1, C.t / 2.2));
    for (let s = 0; s < sub; s++) {
      for (const p of C.pts) {
        let ay = -GRAV;
        if (p.kind === 'envelope') {
          ay = C.t < 1.4 ? GRAV * 0.3 : -GRAV * 0.3; // Hülle schwebt erst, dann sackt sie
          p.vx += (HB.physics.atmosphere.windAt(0, p.y, def.wind) - p.vx) * dt * 1.2; // und der Wind nimmt sie mit
        }
        const drag = p.kind === 'envelope' ? 1.6 : 0.05;
        p.vx -= p.vx * drag * dt; p.vy -= p.vy * drag * dt;
        p.vy += ay * dt;
        p.px = p.x; p.py = p.y;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.vr) p.rot += p.vr * dt;
      }
      for (let it = 0; it < 3; it++) {
        for (const c of C.cons) {
          const A = C.pts[c.a], B = C.pts[c.b];
          const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-6;
          if (c.max && d < c.len) continue; // Seile nur auf Zug
          const diff = ((d - c.len) / d) * 0.5 * c.k;
          const wa = A.kind === 'envelope' ? 0.25 : 1, wb = B.kind === 'envelope' ? 0.25 : 1;
          const ws = wa + wb;
          A.x += dx * diff * (2 * wa / ws); A.y += dy * diff * (2 * wa / ws);
          B.x -= dx * diff * (2 * wb / ws); B.y -= dy * diff * (2 * wb / ws);
        }
        if (C.pin) {
          const p = C.pts[C.pin.idx];
          const dx = p.x - C.pin.x, dy = p.y - C.pin.y, d = Math.hypot(dx, dy) || 1e-6;
          if (d > C.pin.len) { p.x = C.pin.x + (dx / d) * C.pin.len; p.y = C.pin.y + (dy / d) * C.pin.len; }
        }
      }
      for (const p of C.pts) {
        p.vx = (p.x - p.px) / dt; p.vy = (p.y - p.py) / dt;
        collideWorld(run, C, p, rects);
      }
      for (const k of C.sparks) { k.vy -= GRAV * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.life -= dt; }
    }
    if (C.snapRope && !C.ropeGone && C.t > 0.25) { C.cons[C.snapRope].k = 0; C.ropeGone = true; C.sound.push('snap'); }
    if (C.pin) {
      C.snagT += realDt;
      if (C.snagT > 0.15 && Math.random() < 0.25) for (let i = 0; i < 4; i++) C.sparks.push(spark(C.pin.x, C.pin.y));
      if (C.snagT > 2.6 && C.pin.idx !== 0) { C.pin = null; C.sound.push('snap'); } // Draht reißt, Korb fällt
    }
    C.sparks = C.sparks.filter((k) => k.life > 0);
  }

  function collideWorld(run, C, p, rects) {
    const def = run.def;
    const g = play.supportAt(def, p.x);
    const bottom = p.kind === 'envelope' ? p.r * 0.6 : p.r;
    const e = p.kind === 'envelope' ? 0.25 : 0.55;
    if (p.y - bottom < g) {
      p.y = g + bottom;
      if (p.vy < -3) { C.bounces++; if (C.bounces < 30) C.sound.push(p.kind === 'parcel' ? 'thud' : 'bonk'); C.shake = Math.max(C.shake, Math.min(1, -p.vy / 20)); }
      if (p.vy < 0) p.vy = -p.vy * e;
      p.vx *= 0.82;
      if (p.vr) p.vr *= 0.7;
    }
    for (const R of rects) {
      const r = p.kind === 'envelope' ? p.r * 0.6 : p.r;
      if (p.x < R.x0 - r || p.x > R.x1 + r || p.y < R.y0 - r || p.y > R.y1 + r) continue;
      // auf kürzestem Weg hinausschieben
      const opts = [[p.x - (R.x0 - r), -1, 0], [(R.x1 + r) - p.x, 1, 0], [(R.y1 + r) - p.y, 0, 1], [p.y - (R.y0 - r), 0, -1]].sort((a, z) => a[0] - z[0]);
      const [d, nx, ny] = opts[0];
      p.x += nx * d; p.y += ny * d;
      const vn = p.vx * nx + p.vy * ny;
      if (vn < 0) {
        p.vx -= (1 + e) * vn * nx; p.vy -= (1 + e) * vn * ny;
        if (ny > 0) p.vx *= 0.9;
        if (-vn > 3) { C.bounces++; if (C.bounces < 30) C.sound.push('bonk'); C.shake = Math.max(C.shake, Math.min(1, -vn / 20)); }
      }
    }
  }

  HB.race = HB.race || {};
  HB.race.crash = { create, step };
})(globalThis.HB = globalThis.HB || {});
