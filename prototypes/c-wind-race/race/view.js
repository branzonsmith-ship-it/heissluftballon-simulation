// Prototyp C – Zeichnung: Welt (oben, schlicht) und Cockpit-Diagramme (unten, groß). Liest nur.
// Bewusst schlichter Platzhalter-Look; alle Farben in PAL, damit ein neuer Stil nur hier ansetzt.
(function (HB) {
  'use strict';
  const PAL = {
    sky0: '#bfe3f5', sky1: '#eef8fc', ground: '#8fbf6a', groundDark: '#6d9c4e', hill: '#7fb05c', water: '#4f9fd1',
    house: '#d9b48f', roof: '#b0533b', tower: '#9aa7b4', towerWin: '#e8eef3', tree: '#4f8a3a', trunk: '#6b4a2b',
    wire: '#222', pole: '#5a4a3a', ink: '#1e2a33', inkSoft: 'rgba(30,42,51,0.55)',
    right: '#e0752d', left: '#2d7fe0', calm: '#9aa', warm: '#e0402d', cool: '#2d6fe0',
    envelope: ['#e74c3c', '#f1c40f'], basket: '#8a5a2b', flame: '#ffb02e',
    zone: 'rgba(255,255,255,0.55)', zoneNext: '#ffd400', zoneDone: 'rgba(120,120,120,0.35)',
    panel: '#fbfaf6', panelEdge: '#d8d3c4', grid: 'rgba(30,42,51,0.12)', ghost: 'rgba(80,80,160,0.35)',
  };
  const STOP_LABEL = { pickup: 'Abholen', drop: 'Abwerfen', deliver: 'Absetzen', finish: 'Ziel' };

  let W = 0, H = 0, dpr = 1;
  const cam = { x: 0, y: 0, k: 2, init: false };
  const trace = []; // Fahrtenschreiber: {t, alt, vy}
  let lastTrace = -1;

  function resize(cv) {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }

  function reset() { cam.init = false; trace.length = 0; lastTrace = -1; }

  function draw(ctx, run, ui) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const worldH = Math.round(H * 0.58);
    drawWorld(ctx, run, ui, 0, 0, W, worldH);
    drawCockpit(ctx, run, ui, 0, worldH, W, H - worldH);
  }

  // ================= Welt =================
  function drawWorld(ctx, run, ui, x0, y0, w, h) {
    const def = run.def, b = run.state.balloon;
    const viewTop = def.viewTop || 200;
    const k = h / viewTop;
    // Kamera: folgt dem Ballon, schaut in Fahrtrichtung voraus
    let fx = b.x, fy = b.altitude;
    if (run.crash) { const P = run.crash.pts; fx = (P[0].x + P[1].x + P[2].x) / 3; fy = Math.min(P[1].y, P[2].y); }
    const tx = fx + (run.crash ? 0 : Math.max(-60, Math.min(60, b.vx * 8)));
    const ty = Math.max(0, fy + 40 - viewTop * 0.85);
    if (!cam.init) { cam.x = tx; cam.y = ty; cam.init = true; }
    cam.x += (tx - cam.x) * 0.08; cam.y += (ty - cam.y) * 0.08; cam.k = k;
    let shake = 0;
    if (run.crash) shake = run.crash.shake * 10;
    shake += (ui.shake || 0) * 6;
    const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    const X = (wx) => x0 + w / 2 + (wx - cam.x) * k + sx;
    const Y = (wy) => y0 + h - 18 - (wy - cam.y) * k + sy;

    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
    const g = ctx.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, PAL.sky0); g.addColorStop(1, PAL.sky1);
    ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h);

    drawWindWisps(ctx, run, X, Y, w, k, ui.t);
    drawTerrain(ctx, def, X, Y, w, h, y0);
    drawStops(ctx, run, X, Y, ui.t);
    drawObstacles(ctx, def, X, Y, k);

    // Geist der Bestzeit
    if (ui.ghost && ui.ghost.length) {
      const i = Math.min(ui.ghost.length / 2 - 1, Math.floor(run.frame / 2));
      if (i >= 0) drawBalloon(ctx, run, X(ui.ghost[i * 2]), Y(ui.ghost[i * 2 + 1]), k, { ghost: true });
    }
    for (const p of run.falling) drawParcel(ctx, X(p.x), Y(p.y + 0.4), k, p.rot, p.landed && !p.good ? 0.5 : 1);
    if (run.phase === 'crash') drawCrash(ctx, run, X, Y, k);
    else drawBalloon(ctx, run, X(b.x), Y(b.altitude), k, { burner: run.state.controls.burner, vent: run.state.controls.vent });
    drawFx(ctx, run, X, Y, k, ui.t);
    drawHud(ctx, run, ui, x0, y0, w, h);
    ctx.restore();
  }

  function drawWindWisps(ctx, run, X, Y, w, k, t) {
    // Feine Schlieren, die mit dem Wind ziehen – zarter Hinweis, die Diagramme unten sind deutlicher
    const def = run.def;
    ctx.lineWidth = 1.5;
    for (const L of def.wind) {
      const top = L.to == null ? L.from + 300 : L.to;
      const span = Math.abs(L.speed) * (def.timeScale || 4);
      for (let i = 0; i < 26; i++) {
        const hy = L.from + ((i * 37.7) % 1) * 0 + ((i * 0.618) % 1) * (top - L.from);
        const base = (i * 97) % 900;
        let wx = cam.x - 450 + ((base + t * span * Math.sign(L.speed || 0)) % 900 + 900) % 900;
        const len = 6 + Math.abs(L.speed) * 2.2;
        ctx.strokeStyle = L.speed > 0.3 ? 'rgba(224,117,45,0.22)' : L.speed < -0.3 ? 'rgba(45,127,224,0.22)' : 'rgba(120,130,140,0.15)';
        ctx.beginPath(); ctx.moveTo(X(wx), Y(hy)); ctx.lineTo(X(wx + len * Math.sign(L.speed || 1)), Y(hy)); ctx.stroke();
      }
    }
  }

  function drawTerrain(ctx, def, X, Y, w, h, y0) {
    const play = HB.courses.play;
    const xs = cam.x - w / cam.k, xe = cam.x + w / cam.k;
    ctx.fillStyle = PAL.ground;
    ctx.beginPath(); ctx.moveTo(X(xs), y0 + h + 50);
    for (let x = xs; x <= xe; x += 4) ctx.lineTo(X(x), Y(play.groundAt(def, x)));
    ctx.lineTo(X(xe), y0 + h + 50); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PAL.groundDark; ctx.lineWidth = 2; ctx.stroke();
    for (const wt of def.water || []) {
      ctx.fillStyle = PAL.water;
      ctx.fillRect(X(wt.from), Y(wt.level), (wt.to - wt.from) * cam.k, Y(-6) - Y(wt.level));
    }
  }

  function drawObstacles(ctx, def, X, Y, k) {
    const play = HB.courses.play;
    for (const o of def.obstacles) {
      const base = o.onTerrain ? play.groundAt(def, o.x) : 0;
      if (o.type === 'tree') {
        ctx.fillStyle = PAL.trunk; ctx.fillRect(X(o.x - 0.6), Y(base + o.h * 0.4), 1.2 * k, o.h * 0.4 * k);
        ctx.fillStyle = PAL.tree; ctx.beginPath(); ctx.ellipse(X(o.x), Y(base + o.h * 0.62), o.h * 0.3 * k, o.h * 0.38 * k, 0, 0, 7); ctx.fill();
      } else if (o.type === 'house') {
        ctx.fillStyle = PAL.house; ctx.fillRect(X(o.x - o.w / 2), Y(o.h), o.w * k, o.h * k);
        ctx.fillStyle = PAL.roof; ctx.beginPath();
        ctx.moveTo(X(o.x - o.w / 2 - 1), Y(o.h)); ctx.lineTo(X(o.x), Y(o.h + o.w * 0.35)); ctx.lineTo(X(o.x + o.w / 2 + 1), Y(o.h)); ctx.fill();
      } else if (o.type === 'chimney') {
        ctx.fillStyle = '#8b6b5a'; ctx.fillRect(X(o.x - o.w / 2), Y(o.h), o.w * k, o.h * k);
      } else if (o.type === 'church') {
        ctx.fillStyle = '#e8e0d0'; ctx.fillRect(X(o.x - o.w / 2), Y(o.h), o.w * k, o.h * k);
        ctx.fillRect(X(o.x - 2), Y(o.spire - 8), 4 * k, (o.spire - 8 - o.h) * k);
        ctx.fillStyle = PAL.roof; ctx.beginPath(); ctx.moveTo(X(o.x - 2.5), Y(o.spire - 8)); ctx.lineTo(X(o.x), Y(o.spire)); ctx.lineTo(X(o.x + 2.5), Y(o.spire - 8)); ctx.fill();
      } else if (o.type === 'tower' || o.type === 'terrace') {
        ctx.fillStyle = PAL.tower; ctx.fillRect(X(o.x - o.w / 2), Y(o.h), o.w * k, o.h * k);
        ctx.fillStyle = PAL.towerWin;
        for (let yy = 3; yy < o.h - 2; yy += 4) for (let xx = -o.w / 2 + 2; xx < o.w / 2 - 1; xx += 4) ctx.fillRect(X(o.x + xx), Y(yy + 2), 1.6 * k, 1.8 * k);
        ctx.fillStyle = '#555'; ctx.fillRect(X(o.x - o.w / 2), Y(o.h), o.w * k, 0.8 * k);
      } else if (o.type === 'powerline') {
        ctx.strokeStyle = PAL.pole; ctx.lineWidth = Math.max(2, 1.2 * k);
        for (const px of [o.x1, o.x2]) { ctx.beginPath(); ctx.moveTo(X(px), Y(0)); ctx.lineTo(X(px), Y(o.h + 2)); ctx.stroke(); ctx.beginPath(); ctx.moveTo(X(px - 3), Y(o.h)); ctx.lineTo(X(px + 3), Y(o.h)); ctx.stroke(); }
        ctx.strokeStyle = PAL.wire; ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i <= 30; i++) { const t = i / 30; const x = o.x1 + (o.x2 - o.x1) * t; const y = o.h - o.sag * 4 * t * (1 - t); i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); }
        ctx.stroke();
        // Warnkugeln
        ctx.fillStyle = '#ff5a1f';
        for (const t of [0.33, 0.66]) { const x = o.x1 + (o.x2 - o.x1) * t; ctx.beginPath(); ctx.arc(X(x), Y(o.h - o.sag * 4 * t * (1 - t)), Math.max(2, 0.8 * k), 0, 7); ctx.fill(); }
      } else if (o.type === 'crane') {
        ctx.strokeStyle = '#e0a000'; ctx.lineWidth = Math.max(2, 1.4 * k);
        ctx.beginPath(); ctx.moveTo(X(o.x), Y(0)); ctx.lineTo(X(o.x), Y(o.h + 4)); ctx.moveTo(X(o.x - o.back), Y(o.h + 1)); ctx.lineTo(X(o.x + o.reach), Y(o.h + 1)); ctx.stroke();
        const hx = o.x + o.reach * 0.75; ctx.strokeStyle = PAL.wire; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(X(hx), Y(o.h)); ctx.lineTo(X(hx), Y(o.h - o.hook)); ctx.stroke();
      } else if (o.type === 'viaduct') {
        ctx.fillStyle = '#a59c8c'; ctx.fillRect(X(o.x1 - o.pierW / 2), Y(o.deck + o.thickness), (o.x2 - o.x1 + o.pierW) * k, o.thickness * k);
      }
    }
  }

  function drawStops(ctx, run, X, Y, t) {
    const def = run.def, sim = HB.race.sim;
    def.stops.forEach((s, i) => {
      const done = i < run.stopIdx, next = i === run.stopIdx;
      const g = sim.supportUnder(def, s.x, 999);
      const col = done ? PAL.zoneDone : next ? PAL.zoneNext : PAL.zone;
      ctx.fillStyle = col;
      const pulse = next ? 1 + 0.25 * Math.sin(t * 6) : 1;
      ctx.fillRect(X(s.x - s.w / 2), Y(g) - 3 * pulse, s.w * cam.k, 6 * pulse);
      // Fähnchen mit Nummer und Zeichen
      const fx = X(s.x), fy = Y(g);
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 34); ctx.stroke();
      ctx.fillStyle = done ? '#aaa' : next ? PAL.zoneNext : '#fff';
      ctx.beginPath(); ctx.moveTo(fx, fy - 34); ctx.lineTo(fx + 26, fy - 28); ctx.lineTo(fx, fy - 22); ctx.fill(); ctx.stroke();
      ctx.fillStyle = PAL.ink; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(String(i + 1), fx + 4, fy - 25);
      if (s.type === 'finish') { // Zielflagge
        for (let a = 0; a < 3; a++) for (let c = 0; c < 2; c++) if ((a + c) % 2) { ctx.fillStyle = PAL.ink; ctx.fillRect(fx + 12 + a * 4, fy - 33 + c * 4, 4, 4); }
      }
      ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = done ? '#888' : PAL.ink;
      ctx.fillText(`${STOP_LABEL[s.type]}: ${s.label || ''}`, fx + 4, fy - 40);
      if (s.type === 'pickup' && !done) {
        if (s.kind === 'parcel') { for (let n = 0; n < (s.count || 1); n++) drawParcel(ctx, fx - 10 - n * 8, fy - 4, cam.k, 0, 1); }
        else drawPerson(ctx, fx - 10, fy, 1, t);
      }
    });
  }

  function drawPerson(ctx, x, y, s, t) {
    const wave = Math.sin(t * 8) * 4;
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y - 16 * s, 3.5 * s, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - 12 * s); ctx.lineTo(x, y - 5 * s); ctx.lineTo(x - 3, y); ctx.moveTo(x, y - 5 * s); ctx.lineTo(x + 3, y);
    ctx.moveTo(x, y - 10 * s); ctx.lineTo(x + 6, y - 16 - wave); ctx.stroke();
  }

  function drawParcel(ctx, x, y, k, rot, alpha) {
    const s = Math.max(5, 0.9 * k);
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.fillStyle = '#c8924f'; ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.strokeStyle = '#7a5026'; ctx.lineWidth = 1; ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.beginPath(); ctx.moveTo(0, -s / 2); ctx.lineTo(0, s / 2); ctx.stroke();
    ctx.restore();
  }

  function drawBalloon(ctx, run, bx, by, k, o) {
    const hull = run.hull, R = hull[0].r * k, cy = by - hull[0].dy * k;
    ctx.save();
    if (o.ghost) ctx.globalAlpha = 0.28;
    // Hülle: Tropfen mit Bahnen
    ctx.beginPath();
    ctx.moveTo(bx - hull[1].r * k * 0.55, by - 4.2 * k);
    ctx.bezierCurveTo(bx - R * 1.25, cy + R * 0.2, bx - R * 1.05, cy - R * 1.1, bx, cy - R);
    ctx.bezierCurveTo(bx + R * 1.05, cy - R * 1.1, bx + R * 1.25, cy + R * 0.2, bx + hull[1].r * k * 0.55, by - 4.2 * k);
    ctx.closePath();
    ctx.fillStyle = o.ghost ? '#6a6ad0' : PAL.envelope[0]; ctx.fill();
    if (!o.ghost) {
      ctx.save(); ctx.clip();
      ctx.fillStyle = PAL.envelope[1];
      for (let i = -2; i <= 2; i += 2) ctx.fillRect(bx + (i - 0.5) * R * 0.28, cy - R * 1.2, R * 0.28, R * 3);
      ctx.restore();
      if (o.vent) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(bx, cy - R * 0.92, R * 0.22, 0, 7); ctx.fill(); }
    }
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1; ctx.stroke();
    // Seile und Korb
    ctx.beginPath(); ctx.moveTo(bx - hull[1].r * k * 0.55, by - 4.2 * k); ctx.lineTo(bx - 0.7 * k, by - 1.4 * k);
    ctx.moveTo(bx + hull[1].r * k * 0.55, by - 4.2 * k); ctx.lineTo(bx + 0.7 * k, by - 1.4 * k); ctx.stroke();
    if (o.burner) {
      ctx.fillStyle = PAL.flame;
      const f = (2.5 + Math.random() * 1.8) * k;
      ctx.beginPath(); ctx.moveTo(bx - 0.5 * k, by - 2 * k); ctx.lineTo(bx, by - 2 * k - f); ctx.lineTo(bx + 0.5 * k, by - 2 * k); ctx.fill();
    }
    ctx.fillStyle = o.ghost ? '#6a6ad0' : PAL.basket;
    ctx.fillRect(bx - 0.75 * k, by - 1.4 * k, 1.5 * k, 1.4 * k);
    if (!o.ghost) {
      const people = 1 + run.aboard.length;
      ctx.fillStyle = '#f2c9a0';
      for (let i = 0; i < people; i++) { ctx.beginPath(); ctx.arc(bx + (i - (people - 1) / 2) * Math.max(3, 0.5 * k), by - 1.7 * k, Math.max(2, 0.28 * k), 0, 7); ctx.fill(); }
      for (let i = 0; i < run.parcels; i++) drawParcel(ctx, bx + 0.75 * k + 3 + i * Math.max(5, 0.9 * k), by - 0.4 * k, k, 0, 1);
    }
    ctx.restore();
  }

  function drawCrash(ctx, run, X, Y, k) {
    const C = run.crash, P = C.pts;
    const E = P[0];
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1;
    for (const c of C.cons) { if (!c.rope || !c.k) continue; ctx.beginPath(); ctx.moveTo(X(P[c.a].x), Y(P[c.a].y)); ctx.lineTo(X(P[c.b].x), Y(P[c.b].y)); ctx.stroke(); }
    // Hülle: zusammengesackt, gequetscht
    const squash = 1 - 0.5 * Math.min(1, C.t / 2.2);
    ctx.fillStyle = PAL.envelope[0];
    ctx.beginPath(); ctx.ellipse(X(E.x), Y(E.y), E.r * k * (1.25 - squash * 0.25), E.r * k * squash, Math.sin(C.t * 3) * 0.2 * squash, 0, 7); ctx.fill();
    ctx.fillStyle = PAL.envelope[1];
    ctx.beginPath(); ctx.ellipse(X(E.x), Y(E.y), E.r * k * 0.3, E.r * k * squash, 0, 0, 7); ctx.fill();
    // Korb
    ctx.strokeStyle = PAL.basket; ctx.lineWidth = Math.max(6, 1.4 * k); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(X(P[1].x), Y(P[1].y)); ctx.lineTo(X(P[2].x), Y(P[2].y)); ctx.stroke(); ctx.lineCap = 'butt';
    // Leute als Strichmännchen
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3;
    for (let i = 3; i < P.length; i++) {
      const p = P[i];
      if (p.kind === 'head') {
        const f = P[i + 1];
        ctx.beginPath(); ctx.moveTo(X(p.x), Y(p.y)); ctx.lineTo(X(f.x), Y(f.y)); ctx.stroke();
        const ax = (p.x + f.x) / 2, ay = (p.y + f.y) / 2, flail = Math.sin(C.t * 18 + i) * 0.8;
        ctx.beginPath(); ctx.moveTo(X(ax - 0.8), Y(ay + flail)); ctx.lineTo(X(ax + 0.8), Y(ay - flail)); ctx.stroke();
        const lx = Math.sin(C.t * 15 + i * 2) * 0.5; // strampelnde Beine
        ctx.beginPath(); ctx.moveTo(X(f.x), Y(f.y)); ctx.lineTo(X(f.x - 0.4 + lx), Y(f.y - 0.6)); ctx.moveTo(X(f.x), Y(f.y)); ctx.lineTo(X(f.x + 0.4 - lx), Y(f.y - 0.6)); ctx.stroke();
        ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), Math.max(5, 0.45 * k), 0, 7); ctx.fill(); ctx.stroke();
      } else if (p.kind === 'parcel') drawParcel(ctx, X(p.x), Y(p.y), k, p.rot, 1);
      else if (p.kind === 'sand') { ctx.save(); ctx.translate(X(p.x), Y(p.y)); ctx.rotate(p.rot); ctx.fillStyle = '#d8c08a'; ctx.beginPath(); ctx.ellipse(0, 0, Math.max(5, 0.5 * k), Math.max(4, 0.35 * k), 0, 0, 7); ctx.fill(); ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); ctx.lineWidth = 3; }
      else if (p.kind === 'shard') { ctx.save(); ctx.translate(X(p.x), Y(p.y)); ctx.rotate(p.rot); ctx.fillStyle = PAL.basket; ctx.fillRect(-Math.max(4, 0.5 * k), -1.5, Math.max(8, k), 3); ctx.restore(); }
    }
    for (const s of C.sparks) { ctx.fillStyle = `rgba(255,${180 + Math.random() * 75 | 0},60,${Math.min(1, s.life * 2)})`; ctx.fillRect(X(s.x) - 1.5, Y(s.y) - 1.5, 3, 3); }
  }

  function drawFx(ctx, run, X, Y, k, t) {
    const now = run.time;
    for (const f of run.fx) {
      const age = run.phase === 'fly' || run.phase === 'done' ? now - f.t : (f.age = (f.age || 0) + 1 / 60);
      if (age > 1.6) continue;
      const a = 1 - age / 1.6;
      if (f.kind === 'bonk' || f.kind === 'hop') {
        ctx.strokeStyle = `rgba(255,200,0,${a})`; ctx.lineWidth = 3;
        for (let i = 0; i < 8; i++) { const an = i * 0.785, r1 = 6 + age * 60, r2 = r1 + 8; ctx.beginPath(); ctx.moveTo(X(f.x) + Math.cos(an) * r1, Y(f.y) + Math.sin(an) * r1); ctx.lineTo(X(f.x) + Math.cos(an) * r2, Y(f.y) + Math.sin(an) * r2); ctx.stroke(); }
      } else if (f.kind === 'dust' || f.kind === 'splat') {
        ctx.fillStyle = f.kind === 'splat' ? `rgba(160,110,60,${a})` : `rgba(160,140,110,${a * 0.6})`;
        for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.arc(X(f.x) + i * (5 + age * 30), Y(f.y) - age * 12 - Math.abs(i) * 2, 3 + age * 8, 0, 7); ctx.fill(); }
      } else if (f.kind === 'confetti') {
        for (let i = 0; i < 24; i++) {
          const an = (i / 24) * Math.PI * 2, sp = 50 + (i * 37 % 40);
          const px = X(f.x) + Math.cos(an) * sp * age, py = Y(f.y) - Math.sin(an) * sp * age + 90 * age * age;
          ctx.fillStyle = ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6'][i % 5]; ctx.globalAlpha = a; ctx.fillRect(px, py, 5, 3); ctx.globalAlpha = 1;
        }
      }
    }
    // Sprüche am Ballon
    const b = run.state.balloon;
    let n = 0;
    for (let i = run.toasts.length - 1; i >= 0 && n < 3; i--) {
      const tt = run.toasts[i], age = run.time - tt.t;
      if (age > 1.8 || age < 0) continue;
      n++;
      ctx.font = `bold ${tt.kind === 'bonk' ? 22 : 16}px system-ui, sans-serif`; ctx.textAlign = 'center';
      ctx.fillStyle = tt.kind === 'bonk' ? '#ff8c00' : tt.kind === 'warn' ? '#c0392b' : tt.kind === 'good' ? '#1e8449' : PAL.ink;
      ctx.globalAlpha = Math.min(1, (1.8 - age) * 2);
      ctx.fillText(tt.text, X(b.x), Y(b.altitude + 34) - age * 26 - n * 4);
      ctx.globalAlpha = 1;
    }
  }

  function fmtT(t) { return t.toFixed(1).replace('.', ','); }

  function drawHud(ctx, run, ui, x0, y0, w, h) {
    const def = run.def, sim = HB.race.sim, b = run.state.balloon;
    ctx.textAlign = 'left'; ctx.fillStyle = PAL.ink;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`${ui.levelNo}. ${def.title}`, x0 + 14, y0 + 24);
    ctx.font = 'bold 34px ui-monospace, Menlo, monospace';
    ctx.fillText(fmtT(run.time) + ' s', x0 + 14, y0 + 60);
    ctx.font = '12px system-ui, sans-serif';
    const m = def.medals;
    ctx.fillText(`Gold ${fmtT(m[0])} · Silber ${fmtT(m[1])} · Bronze ${fmtT(m[2])}`, x0 + 14, y0 + 78);
    if (ui.best) ctx.fillText(`Bestzeit ${fmtT(ui.best.time)} s${ui.best.medal ? ' (' + ui.best.medal + ')' : ''} – Geist fliegt mit`, x0 + 14, y0 + 94);
    if (ui.split) { ctx.font = 'bold 16px system-ui'; ctx.fillStyle = ui.split.d <= 0 ? '#1e8449' : '#c0392b'; ctx.fillText(`${ui.split.d <= 0 ? '−' : '+'}${fmtT(Math.abs(ui.split.d))} s zum Geist`, x0 + 14, y0 + 114); }

    // Nächster Halt
    const s = sim.currentStop(run);
    if (s && run.phase === 'fly') {
      const d = s.x - b.x;
      const what = s.type === 'drop' ? (run.parcels ? 'Paket abwerfen (F) oder landen' : 'Landen') : s.type === 'pickup' ? (s.kind === 'parcel' ? 'Landen, Pakete laden' : `Landen, ${s.who} steigt ein`) : s.type === 'deliver' ? 'Landen, Fahrgast steigt aus' : 'Im Ziel landen';
      ctx.textAlign = 'center'; ctx.font = 'bold 17px system-ui, sans-serif'; ctx.fillStyle = PAL.ink;
      ctx.fillText(`Halt ${run.stopIdx + 1}/${def.stops.length}: ${what}`, x0 + w / 2, y0 + 26);
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(`${s.label} – ${Math.abs(d).toFixed(0)} m ${d >= 0 ? '→' : '←'}`, x0 + w / 2, y0 + 46);
      if (run.serviceT > 0) {
        ctx.fillStyle = '#1e8449'; ctx.fillRect(x0 + w / 2 - 60, y0 + 54, 120 * run.serviceT / sim.SERVICE_TIME, 6);
      }
      // Pfeil am Rand, wenn das Ziel außerhalb liegt
      const sxp = w / 2 + d * cam.k;
      if (sxp < 0 || sxp > w) {
        ctx.fillStyle = PAL.zoneNext; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.5;
        const ex = sxp < 0 ? x0 + 16 : x0 + w - 16, ey = y0 + h * 0.6, dir = sxp < 0 ? -1 : 1;
        ctx.beginPath(); ctx.moveTo(ex + dir * 10, ey); ctx.lineTo(ex - dir * 8, ey - 12); ctx.lineTo(ex - dir * 8, ey + 12); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    if (!run.started && run.phase === 'fly') {
      ctx.textAlign = 'center'; ctx.font = 'bold 22px system-ui, sans-serif'; ctx.fillStyle = PAL.ink;
      ctx.fillText(def.intro, x0 + w / 2, y0 + h * 0.36);
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText('Leertaste/↑ = Brenner · ↓ = Ventil · F = Paket abwerfen · R = Neustart · Esc = Vorraum', x0 + w / 2, y0 + h * 0.36 + 28);
      ctx.fillText('Die Uhr läuft ab dem ersten Brennerstoß.', x0 + w / 2, y0 + h * 0.36 + 50);
    }
    // Rechts oben: Ladung
    ctx.textAlign = 'right'; ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = PAL.ink;
    const cargo = run.parcels * sim.PARCEL_MASS + run.aboard.length * 80;
    ctx.fillText(`Hülle ${run.env.label} · Ladung ${cargo} kg · Pakete ${run.parcels} · Fahrgäste ${run.aboard.length}`, x0 + w - 14, y0 + 22);
  }

  // ================= Cockpit =================
  function drawCockpit(ctx, run, ui, x0, y0, w, h) {
    ctx.fillStyle = '#e9e5da'; ctx.fillRect(x0, y0, w, h);
    const pad = 8;
    const cols = [0.2, 0.17, 0.25, 0.38];
    let x = x0 + pad;
    const ph = h - pad * 2;
    const widths = cols.map((c) => c * (w - pad * (cols.length + 1)));
    panel(ctx, x, y0 + pad, widths[0], ph, 'I. Windschichten – Höhe wählen = Richtung wählen', (r) => windPanel(ctx, run, r)); x += widths[0] + pad;
    panel(ctx, x, y0 + pad, widths[1], ph, 'II. Wärme in der Hülle', (r) => heatPanel(ctx, run, r, ui)); x += widths[1] + pad;
    panel(ctx, x, y0 + pad, widths[2], ph, 'III. Fahrtenschreiber – Höhe über Zeit', (r) => baroPanel(ctx, run, r)); x += widths[2] + pad;
    panel(ctx, x, y0 + pad, widths[3], ph, 'IV. Streckenkarte – Wind, Halte, Hindernisse', (r) => mapPanel(ctx, run, r, ui));
  }

  function panel(ctx, x, y, w, h, title, fn) {
    ctx.fillStyle = PAL.panel; ctx.strokeStyle = PAL.panelEdge; ctx.lineWidth = 1;
    ctx.fillRect(x, y, w, h); ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.fillStyle = PAL.ink; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(title, x + 8, y + 16, w - 16);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y + 22, w, h - 22); ctx.clip();
    fn({ x: x + 8, y: y + 26, w: w - 16, h: h - 34 });
    ctx.restore();
  }

  function maxAlt(def) {
    const tops = def.wind.map((L) => (L.to == null ? L.from + 60 : L.to));
    return Math.max(120, ...tops);
  }

  function windPanel(ctx, run, r) {
    const def = run.def, b = run.state.balloon, A = HB.physics.atmosphere;
    const top = maxAlt(def);
    const vmax = Math.max(6, ...def.wind.map((L) => Math.abs(L.speed))) + 1;
    const cx = r.x + r.w / 2;
    const Y = (a) => r.y + r.h - (a / top) * r.h;
    const Xv = (v) => cx + (v / vmax) * (r.w / 2 - 44);
    // Raster
    ctx.strokeStyle = PAL.grid; ctx.lineWidth = 1; ctx.font = '10px system-ui'; ctx.fillStyle = PAL.inkSoft; ctx.textAlign = 'left';
    for (let a = 0; a <= top; a += 50) { ctx.beginPath(); ctx.moveTo(r.x, Y(a)); ctx.lineTo(r.x + r.w, Y(a)); ctx.stroke(); ctx.fillText(a + ' m', r.x, Y(a) - 2); }
    ctx.beginPath(); ctx.moveTo(cx, r.y); ctx.lineTo(cx, r.y + r.h); ctx.stroke();
    // Schichten als Balken mit Pfeil
    for (const L of def.wind) {
      const y1 = Y(L.to == null ? top : L.to), y0 = Y(L.from);
      const col = L.speed > 0.3 ? PAL.right : L.speed < -0.3 ? PAL.left : PAL.calm;
      ctx.fillStyle = col; ctx.globalAlpha = 0.22;
      ctx.fillRect(Math.min(cx, Xv(L.speed)), y1 + 1, Math.abs(Xv(L.speed) - cx), y0 - y1 - 2);
      ctx.globalAlpha = 1;
      const ym = (y0 + y1) / 2;
      arrow(ctx, cx, ym, Xv(L.speed), ym, col, 3);
      ctx.fillStyle = col; ctx.font = 'bold 12px system-ui'; ctx.textAlign = L.speed >= 0 ? 'left' : 'right';
      ctx.fillText(`${Math.abs(L.speed).toString().replace('.', ',')} m/s`, Xv(L.speed) + (L.speed >= 0 ? 6 : -6), ym + 4);
    }
    // Profil (weiche Übergänge, so wie die Physik rechnet)
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let a = 0; a <= top; a += 2) { const v = A.windAt(0, a, def.wind); a ? ctx.lineTo(Xv(v), Y(a)) : ctx.moveTo(Xv(v), Y(a)); }
    ctx.stroke();
    // Ballon: Höhe und Steig-/Sinkpfeil
    const ya = Y(Math.min(top, b.altitude));
    ctx.strokeStyle = PAL.ink; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(r.x, ya); ctx.lineTo(r.x + r.w, ya); ctx.stroke(); ctx.setLineDash([]);
    const bx = Xv(b.vx);
    ctx.fillStyle = PAL.envelope[0]; ctx.beginPath(); ctx.arc(bx, ya, 7, 0, 7); ctx.fill(); ctx.strokeStyle = PAL.ink; ctx.stroke();
    if (Math.abs(b.vy) > 0.05) arrow(ctx, bx, ya, bx, ya - b.vy * 14, b.vy > 0 ? PAL.warm : PAL.cool, 3);
    ctx.fillStyle = PAL.ink; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'left';
    ctx.fillText(`${b.altitude.toFixed(0)} m · ${b.vy >= 0 ? '+' : '−'}${Math.abs(b.vy).toFixed(1).replace('.', ',')} m/s`, r.x + 2, r.y + 10);
    ctx.textAlign = 'center'; ctx.font = '10px system-ui'; ctx.fillStyle = PAL.inkSoft;
    ctx.fillText('← nach links   Wind   nach rechts →', cx, r.y + r.h + 6);
  }

  function heatPanel(ctx, run, r, ui) {
    const s = run.state, b = s.balloon, d = s.derived;
    const C = (k) => k - 273.15;
    const eq = C(d.equilibriumTemp), tin = C(b.innerTemp), tout = C(d.outsideTemp);
    const lo = Math.floor((Math.min(eq, tin) - 14) / 5) * 5, hi = Math.ceil((Math.max(eq, tin) + 14) / 5) * 5;
    const tx = r.x + r.w * 0.42, tw = Math.min(30, r.w * 0.16);
    const Y = (t) => r.y + r.h - 18 - ((t - lo) / (hi - lo)) * (r.h - 30);
    // Felder: über Schwebepunkt = steigt, darunter = sinkt
    ctx.fillStyle = 'rgba(224,64,45,0.12)'; ctx.fillRect(tx - tw, Y(hi), tw * 2, Y(eq) - Y(hi));
    ctx.fillStyle = 'rgba(45,111,224,0.12)'; ctx.fillRect(tx - tw, Y(eq), tw * 2, Y(lo) - Y(eq));
    ctx.fillStyle = PAL.warm; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'left';
    ctx.fillText('steigt', tx + tw + 4, Y(hi) + 12); ctx.fillStyle = PAL.cool; ctx.fillText('sinkt', tx + tw + 4, Y(lo) - 4);
    // Säule
    ctx.fillStyle = '#fff'; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.5;
    ctx.fillRect(tx - tw / 4, Y(hi), tw / 2, Y(lo) - Y(hi)); ctx.strokeRect(tx - tw / 4, Y(hi), tw / 2, Y(lo) - Y(hi));
    const over = tin > eq;
    ctx.fillStyle = over ? PAL.warm : PAL.cool;
    ctx.fillRect(tx - tw / 4 + 2, Y(tin), tw / 2 - 4, Y(lo) - Y(tin));
    ctx.beginPath(); ctx.arc(tx, Y(lo) + 8, tw / 3, 0, 7); ctx.fill(); ctx.stroke();
    // Schwebe-Marke
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(tx - tw, Y(eq)); ctx.lineTo(tx + tw, Y(eq)); ctx.stroke();
    ctx.fillStyle = PAL.ink; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'right';
    ctx.fillText('Schweben', tx - tw - 3, Y(eq) + 4);
    ctx.fillText(`${eq.toFixed(0)} °C`, tx - tw - 3, Y(eq) + 16);
    // Innen-Temperatur und Trend
    ctx.textAlign = 'left'; ctx.font = 'bold 14px system-ui';
    ctx.fillText(`${tin.toFixed(1).replace('.', ',')} °C`, tx + tw + 4, Y(tin) + 5);
    const trend = ui.heatTrend || 0; // K/s echt
    if (Math.abs(trend) > 0.05) arrow(ctx, tx + tw + 64, Y(tin), tx + tw + 64, Y(tin) - trend * 6, trend > 0 ? PAL.warm : PAL.cool, 3);
    // Skala
    ctx.font = '10px system-ui'; ctx.fillStyle = PAL.inkSoft; ctx.textAlign = 'right';
    for (let t = lo; t <= hi; t += 10) ctx.fillText(t + '°', tx - tw / 4 - 3, Y(t) + 3);
    // Knöpfe
    ctx.textAlign = 'left'; ctx.font = 'bold 12px system-ui';
    lamp(ctx, r.x, r.y + 4, 'Brenner', s.controls.burner, PAL.flame);
    lamp(ctx, r.x, r.y + 22, 'Ventil', s.controls.vent, '#7fb7ff');
    ctx.fillStyle = PAL.inkSoft; ctx.font = '10px system-ui';
    ctx.fillText(`außen ${tout.toFixed(0)} °C · Last ${d.mass.toFixed(0)} kg`, r.x, r.y + r.h + 6);
  }

  function lamp(ctx, x, y, label, on, col) {
    ctx.fillStyle = on ? col : '#ddd'; ctx.beginPath(); ctx.arc(x + 6, y + 6, 6, 0, 7); ctx.fill();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = PAL.ink; ctx.fillText(label, x + 16, y + 10);
  }

  function baroPanel(ctx, run, r) {
    const def = run.def, b = run.state.balloon;
    if (run.phase === 'fly' && run.frame !== lastTrace) { trace.push({ t: run.time, alt: b.altitude, vy: b.vy }); lastTrace = run.frame; if (trace.length > 60 * 16) trace.shift(); }
    const top = maxAlt(def), span = 14;
    const now = run.time;
    const X = (t) => r.x + r.w - 40 - ((now - t) / span) * (r.w - 50);
    const Y = (a) => r.y + r.h - (a / top) * r.h;
    // Windschichten als Bänder
    for (const L of def.wind) {
      const col = L.speed > 0.3 ? PAL.right : L.speed < -0.3 ? PAL.left : PAL.calm;
      ctx.fillStyle = col; ctx.globalAlpha = 0.1;
      ctx.fillRect(r.x, Y(L.to == null ? top : L.to), r.w, Y(L.from) - Y(L.to == null ? top : L.to));
      ctx.globalAlpha = 1;
      ctx.fillStyle = col; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'right';
      ctx.fillText(L.speed > 0.3 ? '→' : L.speed < -0.3 ? '←' : '·', r.x + r.w - 2, (Y(L.from) + Y(L.to == null ? top : L.to)) / 2 + 5);
    }
    ctx.strokeStyle = PAL.grid; ctx.lineWidth = 1;
    for (let t = Math.ceil(now - span); t <= now; t += 2) { ctx.beginPath(); ctx.moveTo(X(t), r.y); ctx.lineTo(X(t), r.y + r.h); ctx.stroke(); }
    // Spur
    ctx.lineWidth = 2.5;
    for (let i = 1; i < trace.length; i++) {
      const p = trace[i - 1], q = trace[i];
      if (now - q.t > span) continue;
      ctx.strokeStyle = q.vy > 0.25 ? PAL.warm : q.vy < -0.25 ? PAL.cool : PAL.ink;
      ctx.beginPath(); ctx.moveTo(X(p.t), Y(p.alt)); ctx.lineTo(X(q.t), Y(q.alt)); ctx.stroke();
    }
    // Brenner-Marken unten
    ctx.fillStyle = PAL.ink; ctx.beginPath(); ctx.arc(X(now), Y(b.altitude), 5, 0, 7); ctx.fill();
    ctx.font = '10px system-ui'; ctx.fillStyle = PAL.inkSoft; ctx.textAlign = 'left';
    ctx.fillText('rot = steigt, blau = sinkt · die Hülle reagiert verzögert', r.x, r.y + r.h + 6);
  }

  function mapPanel(ctx, run, r, ui) {
    const def = run.def, b = run.state.balloon, play = HB.courses.play, sim = HB.race.sim;
    const top = maxAlt(def);
    const [xa, xb] = def.bounds;
    const X = (x) => r.x + ((x - xa) / (xb - xa)) * r.w;
    const Y = (a) => r.y + r.h - (a / top) * r.h;
    // Windbänder mit Pfeilen
    for (const L of def.wind) {
      const col = L.speed > 0.3 ? PAL.right : L.speed < -0.3 ? PAL.left : PAL.calm;
      const yt = Y(L.to == null ? top : L.to), yb = Y(L.from);
      ctx.fillStyle = col; ctx.globalAlpha = 0.12; ctx.fillRect(r.x, yt, r.w, yb - yt); ctx.globalAlpha = 1;
      const n = Math.max(2, Math.round(r.w / 90));
      for (let i = 0; i < n; i++) {
        const ax = r.x + (i + 0.5) * (r.w / n), ay = (yt + yb) / 2, len = Math.min(30, 4 + Math.abs(L.speed) * 3) * Math.sign(L.speed || 0);
        if (len) arrow(ctx, ax - len / 2, ay, ax + len / 2, ay, col, 2);
      }
    }
    // Gelände und Hindernisse
    ctx.fillStyle = PAL.ground; ctx.beginPath(); ctx.moveTo(X(xa), Y(0) + 4);
    for (let x = xa; x <= xb; x += 5) ctx.lineTo(X(x), Y(Math.max(0, play.groundAt(def, x))));
    ctx.lineTo(X(xb), Y(0) + 4); ctx.fill();
    for (const wt of def.water || []) { ctx.fillStyle = PAL.water; ctx.fillRect(X(wt.from), Y(0) - 2, X(wt.to) - X(wt.from), 4); }
    const { rects, segs } = sim.shapes(def);
    ctx.fillStyle = '#6b6b6b';
    for (const R of rects) ctx.fillRect(X(R.x0), Y(R.y1), Math.max(1, X(R.x1) - X(R.x0)), Y(R.y0) - Y(R.y1));
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 1.5;
    for (const S of segs) { ctx.beginPath(); ctx.moveTo(X(S.ax), Y(S.ay)); ctx.lineTo(X(S.bx), Y(S.by)); ctx.stroke(); }
    // Halte
    def.stops.forEach((s, i) => {
      const g = sim.supportUnder(def, s.x, 999);
      const done = i < run.stopIdx, next = i === run.stopIdx;
      ctx.fillStyle = done ? '#aaa' : next ? '#e6b800' : '#fff'; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1;
      ctx.fillRect(X(s.x - s.w / 2), Y(g) - 3, Math.max(4, X(s.x + s.w / 2) - X(s.x - s.w / 2)), 6);
      ctx.beginPath(); ctx.arc(X(s.x), Y(g) - 14, 8, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = PAL.ink; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), X(s.x), Y(g) - 10.5);
    });
    // Geist, Pakete, Ballon
    if (ui.ghost && ui.ghost.length) {
      const i = Math.min(ui.ghost.length / 2 - 1, Math.floor(run.frame / 2));
      if (i >= 0) { ctx.fillStyle = PAL.ghost; ctx.beginPath(); ctx.arc(X(ui.ghost[i * 2]), Y(ui.ghost[i * 2 + 1] + 15), 6, 0, 7); ctx.fill(); }
    }
    for (const p of run.falling) { ctx.fillStyle = '#c8924f'; ctx.fillRect(X(p.x) - 2, Y(p.y) - 2, 4, 4); }
    ctx.fillStyle = PAL.envelope[0]; ctx.strokeStyle = PAL.ink;
    ctx.beginPath(); ctx.arc(X(b.x), Y(b.altitude + 15), 6, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(b.x), Y(b.altitude + 9)); ctx.lineTo(X(b.x), Y(b.altitude)); ctx.stroke();
    // Spur dieses Laufs
    ctx.strokeStyle = 'rgba(231,76,60,0.5)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < run.ghost.length; i += 20) { const px = X(run.ghost[i]), py = Y(run.ghost[i + 1]); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
  }

  function arrow(ctx, x1, y1, x2, y2, col, lw) {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    if (len < 2) return;
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw || 2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    const ux = dx / len, uy = dy / len, hs = 4 + (lw || 2) * 1.5;
    ctx.beginPath(); ctx.moveTo(x2 + ux * 2, y2 + uy * 2); ctx.lineTo(x2 - ux * hs - uy * hs * 0.6, y2 - uy * hs + ux * hs * 0.6); ctx.lineTo(x2 - ux * hs + uy * hs * 0.6, y2 - uy * hs - ux * hs * 0.6); ctx.closePath(); ctx.fill();
  }

  HB.race = HB.race || {};
  HB.race.view = { draw, resize, reset, PAL, windPanelPreview: windPanel, maxAlt };
})(globalThis.HB = globalThis.HB || {});
