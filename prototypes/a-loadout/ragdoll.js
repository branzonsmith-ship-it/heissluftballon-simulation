// Prototyp A – Slapstick-Absturz: Position-Based-Dynamics-Ragdoll in Metern (y nach oben).
// Hülle = Ring mit Innendruck und Restauftrieb (fällt in sich zusammen), Korb = starres Viereck,
// Seile reißen bei Überdehnung, Menschen = Strichmännchen aus 7 Punkten, Sandsäcke = Punkte.
(function (A) {
  'use strict';
  const G = 9.81;

  function create(run, res) {
    const S = A.sim, sc = run.scale, b = run.state.balloon, L = run.level;
    const rd = { pts: [], sticks: [], ring: [], people: [], bags: [], basket: [], ropes: [], level: L,
      pressure: 1, lift: 0.85, tearAt: -1, t: 0, envColor: res.envColor || '#d0563a', fire: res.key === 'overheat', splash: res.key === 'water' };
    const x0 = b.x, y0 = b.altitude + 0.12; // knapp über dem Boden beginnen, sonst katapultiert die Bodenkorrektur
    // Aufprall-Geschwindigkeit, im Spiel-Zeitraffer sichtbar übertrieben
    const vx = (res.vx || 0) * 1.6, vy = (res.vy || 0) * 1.6;
    const P = (x, y, r, o) => { const p = Object.assign({ x, y, px: x, py: y, vx, vy, r, inv: 1, grav: 1, fric: 0.6, contact: false }, o); rd.pts.push(p); return p; };
    const stick = (a, c, stiff, brk, kind) => { const s = { a, b: c, len: Math.hypot(a.x - c.x, a.y - c.y), stiff, brk: brk || 0, kind }; rd.sticks.push(s); return s; };

    // Korb
    const w = 1.5, h = 1.1;
    const k = [P(x0 - w / 2, y0, 0.05), P(x0 + w / 2, y0, 0.05), P(x0 + w / 2, y0 + h, 0.05), P(x0 - w / 2, y0 + h, 0.05)];
    k.forEach((p) => { p.inv = 0.05; p.fric = 0.8; }); // schwer: der Stoff hängt am Korb, nicht umgekehrt
    rd.basket = k;
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) stick(k[i], k[j], 1);

    // Hülle: Tropfenform, offener Mund unten
    const N = 22, cy = y0 + 0.8 + 16.5 * sc, R = 8.6 * sc, mouthY = y0 + 0.8 + 3.2 * sc, mouthR = 1.6 * sc;
    for (let i = 0; i < N; i++) {
      const a = -Math.PI / 2 + (i / N) * Math.PI * 2; // beginnt unten
      let px = x0 + Math.cos(a) * R, py = cy + Math.sin(a) * R;
      if (Math.sin(a) < -0.2) { // unteres Drittel zum Mund hin verjüngen
        const t = (-Math.sin(a) - 0.2) / 0.8;
        px = x0 + Math.cos(a) * R * (1 - t * (1 - mouthR / R));
        py = cy + Math.sin(a) * R * (1 - t) + (mouthY - cy) * t;
      }
      const p = P(px, py, 0.35, { inv: 3, fric: 0.3, env: true, liftW: 0.75 + 0.5 * (Math.sin(a) + 1) / 2 }); // oben sitzt die heißeste Luft
      rd.ring.push(p);
    }
    for (let i = 0; i < N; i++) stick(rd.ring[i], rd.ring[(i + 1) % N], 0.9, 1.7, 'skin');
    for (let i = 0; i < N; i++) stick(rd.ring[i], rd.ring[(i + 2) % N], 0.06, 1.5, 'bend'); // etwas Formsteifigkeit
    rd.area0 = area(rd.ring);
    // Seile vom Korbrand zum Mund (die zwei untersten Ringpunkte sind die Mundränder)
    const mL = rd.ring[N - 1], mR = rd.ring[1];
    rd.ropes.push(stick(k[3], mL, 0.6, 1.35, 'rope'), stick(k[2], mR, 0.6, 1.35, 'rope'));
    rd.ropes.push(stick(k[3], rd.ring[N - 2], 0.4, 1.3, 'rope'), stick(k[2], rd.ring[2], 0.4, 1.3, 'rope'));

    // Menschen
    const n = 1 + run.lo.guests;
    for (let i = 0; i < n; i++) {
      const fx = x0 - 0.5 + (i + 0.5) * (1.0 / n);
      const fling = 2.5 + Math.random() * 3;
      const dir = (i % 2 ? 1 : -1) * (0.6 + Math.random());
      const o = { vx: vx + dir * fling, vy: vy + fling * 1.2 + Math.random() * 2, fric: 0.5 };
      const foot = y0 + 0.15;
      const head = P(fx, foot + 1.65, 0.13, o), neck = P(fx, foot + 1.45, 0.06, o), hip = P(fx, foot + 0.9, 0.07, o);
      const hl = P(fx - 0.25, foot + 1.0, 0.05, o), hr = P(fx + 0.25, foot + 1.0, 0.05, o);
      const fl = P(fx - 0.15, foot, 0.06, o), fr = P(fx + 0.15, foot, 0.06, o);
      [head, neck, hip, hl, hr, fl, fr].forEach((p) => { p.inv = 2; });
      stick(head, neck, 1); stick(neck, hip, 1); stick(neck, hl, 0.9); stick(neck, hr, 0.9); stick(hip, fl, 0.9); stick(hip, fr, 0.9);
      stick(head, hip, 0.05); // ein Hauch Körperspannung
      rd.people.push({ head, neck, hip, hl, hr, fl, fr, color: ['#2a6fdb', '#e3a21a', '#3a9b5c', '#b04ab0', '#d23b3b'][i % 5], hat: i === 0 });
    }
    // Sandsäcke
    for (let i = 0; i < run.sand; i++) {
      const side = i % 2 ? 1 : -1;
      const p = P(x0 + side * 0.85, y0 + 0.4 + Math.floor(i / 2) * 0.35, 0.22, { vx: vx + side * 1.5, vy: vy + 1, inv: 0.6, fric: 0.9 });
      rd.bags.push(p);
    }

    // Absturzart
    if (res.part === 'envelope' || res.key === 'overheat') tear(rd, res.cx, res.cy);
    else rd.lift = 0.85;
    if (res.key === 'hard') { rd.lift = 0.6; k.forEach((p) => { p.vx += 2.5; }); }
    if (res.kind === 'landed') { // Rumpel-Landung: Korb kippt, Leute purzeln
      rd.lift = res.key === 'soft' ? 0.97 : 0.8; rd.gentle = true;
      k[2].vx += res.key === 'soft' ? 0 : 2.5; k[3].vx += res.key === 'soft' ? 0 : 2.5;
      rd.people.forEach((pp, i) => Object.values(pp).forEach((p) => { if (p && p.x != null) { p.vx = (i % 2 ? 1.5 : -1.5) + (res.key === 'soft' ? 0 : 1.5); p.vy = 3 + i * 0.4; } }));
    }
    return rd;
  }

  function tear(rd, cx, cy) {
    // Reißt die Haut nahe der Kontaktstelle (oder oben)
    let best = 0, bd = Infinity;
    rd.ring.forEach((p, i) => { const d = cx == null ? -p.y : Math.hypot(p.x - cx, p.y - cy); if (d < bd) { bd = d; best = i; } });
    const N = rd.ring.length;
    for (const j of [best, (best + N / 2) | 0]) {
      const a = rd.ring[j], c = rd.ring[(j + 1) % N];
      rd.sticks = rd.sticks.filter((s) => !(s.kind === 'skin' && ((s.a === a && s.b === c) || (s.a === c && s.b === a))));
      if (cx != null) break;
    }
    rd.tearAt = best; rd.torn = true; rd.lift = 0.6;
    rd.sticks = rd.sticks.filter((s) => s.kind !== 'bend');
  }

  function area(ring) {
    let s = 0;
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; s += a.x * b.y - b.x * a.y; }
    return s / 2;
  }

  function step(rd, dt) {
    const sub = 3, h = dt / sub;
    for (let s = 0; s < sub; s++) substep(rd, h);
    rd.t += dt;
  }

  function substep(rd, dt) {
    const S = A.sim, L = rd.level;
    // Druck und Auftrieb lassen nach (gerissen: schnell)
    rd.pressure = Math.max(0, rd.pressure - dt * (rd.torn ? 2.5 : rd.gentle ? 0.25 : 0.6));
    rd.lift = Math.max(0, rd.lift - dt * (rd.torn ? 0.6 : rd.gentle ? 0.15 : 0.25));
    for (const p of rd.pts) {
      p.px = p.x; p.py = p.y;
      const g = p.env ? G * (1 - Math.min(1.05, rd.lift * p.liftW)) * 0.6 : G; // Stoff: Restauftrieb hält ihn erst noch oben
      p.vy -= g * dt;
      const drag = p.env ? 0.6 : 0.02;
      p.vx *= 1 - drag * dt; p.vy *= 1 - drag * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let it = 0; it < 6; it++) {
      for (const st of rd.sticks) {
        const a = st.a, b = st.b;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
        if (st.brk && d > st.len * st.brk) { st.broken = true; continue; }
        if (st.kind === 'rope') { // Seile ziehen nur den Stoff zum Korb – der schwere Korb gibt nicht nach
          if (d < st.len) continue;
          const k = ((d - st.len) / d) * st.stiff;
          b.x -= dx * k; b.y -= dy * k; continue;
        }
        const w = a.inv + b.inv; if (!w) continue;
        const k = ((d - st.len) / d / w) * st.stiff;
        a.x += dx * k * a.inv; a.y += dy * k * a.inv;
        b.x -= dx * k * b.inv; b.y -= dy * k * b.inv;
      }
      rd.sticks = rd.sticks.filter((s) => !s.broken);
      // Innendruck der Hülle: Fläche auf Sollwert drücken
      if (rd.pressure > 0.02 && !rd.torn) {
        const ring = rd.ring, N = ring.length;
        const target = rd.area0 * (0.15 + 0.85 * rd.pressure);
        let per = 0; for (let i = 0; i < N; i++) { const a = ring[i], b = ring[(i + 1) % N]; per += Math.hypot(b.x - a.x, b.y - a.y); }
        const push = ((target - area(ring)) / per) * 0.3;
        for (let i = 0; i < N; i++) {
          const a = ring[i], b = ring[(i + 1) % N];
          const ex = b.x - a.x, ey = b.y - a.y, l = Math.hypot(ex, ey) || 1;
          const nx = ey / l, ny = -ex / l; // Außennormale (Ring gegen den Uhrzeigersinn)
          a.x += nx * push; a.y += ny * push; b.x += nx * push; b.y += ny * push;
        }
      }
      collide(rd, L, S);
    }
    for (const p of rd.pts) {
      p.vx = (p.x - p.px) / dt; p.vy = (p.y - p.py) / dt;
      if (p.contact) { p.vx *= 1 - p.fric * 0.5; if (p.vy < 0) p.vy *= -0.15; }
    }
  }

  function collide(rd, L, S) {
    const { rects } = S.shapes(L);
    for (const p of rd.pts) {
      p.contact = false;
      const g = S.supportAt(L, p.x) + p.r;
      if (p.y < g) { p.y = g; if (p.py < g) p.py = g; p.contact = true; /* kein Katapult aus dem Boden */ if (rd.splash && S.onWater(L, p.x)) p.y = g - p.r * 0.6; }
      for (const R of rects) {
        if (p.x < R.x0 - p.r || p.x > R.x1 + p.r || p.y < R.y0 - p.r || p.y > R.y1 + p.r) continue;
        const dl = p.x - (R.x0 - p.r), dr = R.x1 + p.r - p.x, db = p.y - (R.y0 - p.r), dt = R.y1 + p.r - p.y;
        const m = Math.min(dl, dr, db, dt);
        if (m === dt) p.y = R.y1 + p.r; else if (m === db) p.y = R.y0 - p.r; else if (m === dl) p.x = R.x0 - p.r; else p.x = R.x1 + p.r;
        p.contact = true;
      }
    }
  }

  /** Schwerpunkt für die Kamera */
  function focus(rd) {
    const k = rd.basket;
    return { x: (k[0].x + k[1].x + k[2].x + k[3].x) / 4, y: (k[0].y + k[2].y) / 2 };
  }

  A.ragdoll = { create, step, focus, area };
})(globalThis.HBA = globalThis.HBA || {});
