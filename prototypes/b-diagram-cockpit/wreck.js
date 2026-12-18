// Prototyp B – Absturz als Verlet-Ragdoll: Hülle (Ring, fällt in sich zusammen), Korb (starrer Kasten),
// Seile (reißen), Passagiere (Strichmännchen). Weltkoordinaten in m, y nach oben. Kein DOM.
(function (HB) {
  'use strict';
  const P = HB.courses.play;
  const GRAV = 13;          // m/s², etwas mehr als echt: wirkt knackiger
  const H0 = 1 / 180;       // s, Start-Schrittweite (Verlet speichert Geschwindigkeit als Weg pro Schritt)

  function create(run, at) {
    const s = run.state, b = s.balloon, k = run.scale, L = run.level;
    const pts = [], cons = [];
    const v0x = b.vx, v0y = b.vy;
    const add = (x, y, o) => { const p = Object.assign({ x, y, px: x - v0x * H0, py: y - v0y * H0, drag: 0, grav: 1, r: 0.2, kind: 'x' }, o || {}); pts.push(p); return pts.length - 1; };
    const link = (a, c, stiff, o) => { const dx = pts[a].x - pts[c].x, dy = pts[a].y - pts[c].y; cons.push(Object.assign({ a, b: c, len: Math.hypot(dx, dy), stiff, rest: Math.hypot(dx, dy) }, o || {})); };

    // Hülle: Ring um die Kuppel plus Mittelpunkt (Speichen verkürzen sich = Luft entweicht)
    const N = 18, cx = b.x, cy = b.altitude + 14 * k, R = 9 * k;
    const ring = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 - Math.PI / 2;
      const squash = Math.sin(a) < 0 ? 1.25 : 1; // unten spitzer (Tropfenform)
      ring.push(add(cx + Math.cos(a) * R * (Math.sin(a) < 0 ? 0.7 : 1), cy + Math.sin(a) * R * squash, { drag: 0.012, grav: 0.6, kind: 'env', r: 0.6 }));
    }
    const hub = add(cx, cy, { drag: 0.012, grav: 0.5, kind: 'hub' });
    for (let i = 0; i < N; i++) {
      link(ring[i], ring[(i + 1) % N], 0.9, { kind: 'env', breakAt: run.over.key === 'fire' ? 1.05 : 2.6 });
      link(ring[i], hub, 0.04, { kind: 'spoke', deflate: true });
    }
    // Korb
    const w = 0.85, h = 1.1, by = b.altitude;
    const c0 = add(b.x - w, by, { kind: 'basket' }), c1 = add(b.x + w, by, { kind: 'basket' });
    const c2 = add(b.x + w, by + h, { kind: 'basket' }), c3 = add(b.x - w, by + h, { kind: 'basket' });
    [[c0, c1], [c1, c2], [c2, c3], [c3, c0], [c0, c2], [c1, c3]].forEach(([a, c]) => link(a, c, 1, { kind: 'basket' }));
    // Seile von den oberen Korbecken zu den unteren Hüllenpunkten
    const bottom = ring.slice().sort((i, j) => pts[i].y - pts[j].y);
    const lowL = bottom.slice(0, 4).sort((i, j) => pts[i].x - pts[j].x);
    link(c3, lowL[0], 0.6, { kind: 'rope', breakAt: 1.35, slack: true });
    link(c3, lowL[1], 0.6, { kind: 'rope', breakAt: 1.35, slack: true });
    link(c2, lowL[2], 0.6, { kind: 'rope', breakAt: 1.35, slack: true });
    link(c2, lowL[3], 0.6, { kind: 'rope', breakAt: 1.35, slack: true });

    // Passagiere
    const people = [];
    const n = run.setup.passengers;
    for (let i = 0; i < n; i++) {
      const px = b.x - 0.5 + (n > 1 ? i / (n - 1) : 0.5) * 1.0, py = by + 0.3;
      const flingX = (Math.random() - 0.5) * 7, flingY = 4 + Math.random() * 5;
      const o = (kind) => ({ kind, r: kind === 'head' ? 0.4 : 0.2, px: undefined });
      const Z = 1.8; // Comic-Maßstab: Leute größer als echt, damit man sie fliegen sieht
      const head = add(px, py + 1.7 * Z, o('head')), neck = add(px, py + 1.4 * Z, o('body')), hip = add(px, py + 0.8 * Z, o('body'));
      const hl = add(px - 0.35 * Z, py + 1.0 * Z, o('limb')), hr = add(px + 0.35 * Z, py + 1.0 * Z, o('limb'));
      const fl = add(px - 0.2 * Z, py, o('limb')), fr = add(px + 0.2 * Z, py, o('limb'));
      for (const id of [head, neck, hip, hl, hr, fl, fr]) { const p = pts[id]; p.px = p.x - (v0x + flingX) * H0; p.py = p.y - (v0y + flingY) * H0; }
      [[head, neck, 1], [neck, hip, 1], [neck, hl, 0.8], [neck, hr, 0.8], [hip, fl, 0.8], [hip, fr, 0.8], [head, hip, 0.25], [hl, hip, 0.05], [hr, hip, 0.05]]
        .forEach(([a, c, st]) => link(a, c, st, { kind: 'bone' }));
      people.push({ head, neck, hip, hl, hr, fl, fr, color: ['#d1495b', '#00798c', '#edae49', '#66a182'][i % 4], shout: ['Aaah!', 'Huiii!', 'Mama!', 'Nicht schon wieder!', 'Hoppla!'][(Math.random() * 5) | 0] });
    }

    // Stoß: weg vom Trefferpunkt, Ballon dreht sich
    const hx = at ? at.x : b.x, hy = at ? at.y : b.altitude - 1;
    const mx = b.x, my = b.altitude + 10 * k;
    let nx = mx - hx, ny = my - hy; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    const kick = run.over.key === 'hard' ? 2 : 5;
    for (const p of pts) {
      if (p.kind === 'head' || p.kind === 'body' || p.kind === 'limb') continue;
      const spin = (p.y - my) * 0.15;
      p.px -= (nx * kick + spin) * H0; p.py -= (ny * kick * 0.6) * H0;
    }
    if (run.over.key === 'hard') { // Korb wird zusammengestaucht
      pts[c2].y -= 0.4; pts[c3].y -= 0.4;
    }
    return { pts, cons, people, ring, hub, basket: [c0, c1, c2, c3], level: L, t: 0, hPrev: H0, fire: run.over.key === 'fire', wet: run.over.key === 'water', puffs: [], impacts: [] };
  }

  function collideRect(p, R, w) {
    if (p.x < R.x0 - p.r || p.x > R.x1 + p.r || p.y < R.y0 - p.r || p.y > R.y1 + p.r) return;
    const dl = p.x - (R.x0 - p.r), dr = R.x1 + p.r - p.x, dd = p.y - (R.y0 - p.r), du = R.y1 + p.r - p.y;
    const m = Math.min(dl, dr, dd, du);
    const vx = p.x - p.px, vy = p.y - p.py;
    if (m === du) { p.y = R.y1 + p.r; p.py = p.y + vy * 0.3; p.px = p.x - vx * 0.7; }
    else if (m === dd) { p.y = R.y0 - p.r; p.py = p.y + vy * 0.3; }
    else if (m === dl) { p.x = R.x0 - p.r; p.px = p.x + vx * 0.4; }
    else { p.x = R.x1 + p.r; p.px = p.x + vx * 0.4; }
    if (Math.hypot(vx, vy) / w.hPrev > 3) w.impacts.push({ x: p.x, y: p.y, v: Math.hypot(vx, vy) / w.hPrev });
  }

  function step(w, dt) {
    const SUB = 3, h = Math.max(1e-4, dt / SUB);
    w.t += dt;
    const { rects } = P.shapes(w.level);
    for (let s = 0; s < SUB; s++) {
      const ratio = h / w.hPrev; w.hPrev = h;
      for (const p of w.pts) {
        const damp = Math.pow(1 - p.drag, h * 60) * ratio; // Luftwiderstand pro Zeit, Schrittweite darf wechseln
        const vx = (p.x - p.px) * damp, vy = (p.y - p.py) * damp;
        p.px = p.x; p.py = p.y;
        // Hülle flattert im Wind
        const flutter = p.kind === 'env' ? Math.sin(w.t * 7 + p.x) * 0.6 * h * h : 0;
        p.x += vx + flutter; p.y += vy - GRAV * p.grav * h * h;
      }
      // Arme und Beine rudern
      if (w.t < 2.5) for (const m of w.people) for (const id of [m.hl, m.hr, m.fl, m.fr]) {
        const p = w.pts[id]; p.x += (Math.random() - 0.5) * 40 * h * h; p.y += (Math.random() - 0.3) * 40 * h * h;
      }
      // Luft entweicht: Speichen werden kürzer
      for (const c of w.cons) if (c.deflate) c.len = c.rest * Math.max(0.25, 1 - w.t * (w.fire ? 0.6 : 0.3));
      for (let it = 0; it < 5; it++) {
        for (let i = w.cons.length - 1; i >= 0; i--) {
          const c = w.cons[i], a = w.pts[c.a], b = w.pts[c.b];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
          if (c.breakAt && d > c.rest * c.breakAt && w.t > 0.15) { w.cons.splice(i, 1); w.impacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: 4, snap: true }); continue; }
          if (c.slack && d < c.len) continue;
          const diff = ((d - c.len) / d) * 0.5 * c.stiff;
          a.x += dx * diff; a.y += dy * diff; b.x -= dx * diff; b.y -= dy * diff;
        }
      }
      for (const p of w.pts) {
        for (const R of rects) collideRect(p, R, w);
        let g = P.groundAt(w.level, p.x);
        const water = (w.level.water || []).find((q) => p.x >= q.from && p.x <= q.to);
        if (water && p.y < water.level + 0.3) { // schwimmt
          p.py = p.y - (p.y - p.py) * 0.8; p.y += (water.level + 0.1 - p.y) * 0.05; p.px = p.x - (p.x - p.px) * 0.9;
          if (Math.random() < 0.01) w.puffs.push({ x: p.x, y: water.level, t: 0, kind: 'splash' });
          continue;
        }
        if (p.y < g + p.r) {
          const vy = p.y - p.py, vx = p.x - p.px;
          p.y = g + p.r; p.py = p.y + vy * 0.35; p.px = p.x - vx * 0.75;
          if (-vy / h > 3) w.impacts.push({ x: p.x, y: g, v: -vy / h });
        }
      }
    }
    if (w.fire && w.t < 3 && Math.random() < 0.35) {
      const p = w.pts[w.ring[(Math.random() * w.ring.length) | 0]];
      w.puffs.push({ x: p.x, y: p.y, t: 0, kind: 'fire' });
    }
    for (const q of w.puffs) q.t += dt;
    w.puffs = w.puffs.filter((q) => q.t < 1.2);
  }

  // Ausschnitt, der Wrack und alle Passagiere zeigt
  function bounds(w) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const ids = w.basket.concat(w.ring, w.people.map((m) => m.hip));
    for (const i of ids) { const p = w.pts[i]; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, bottom: y0 };
  }

  HB.cockpitWreck = { create, step, bounds };
})(globalThis.HB = globalThis.HB || {});
