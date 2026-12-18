// Prototyp A – Welt zeichnen: Himmel, Gelände, Hindernisse, Ballon, Ragdoll, Partikel. Schlichte Formen.
(function (A) {
  'use strict';
  const S = () => A.sim;
  const COL = {
    sky0: '#8fc8f0', sky1: '#e4f3fb', ground: '#7fb55a', ground2: '#5f9a43', water: '#3f8fd0', waterHi: '#8cc6ef',
    tree: '#3f7d3a', trunk: '#6b4a2b', house: '#e6d2b5', roof: '#b9503c', stone: '#9c9c9c', dark: '#3a3a3a',
    goal: '#f2d14b', flag: '#e2422f', rope: '#4a3a2a', basket: '#a8743c', cold: [61, 123, 217], hot: [224, 69, 43],
  };

  function envColor(run) {
    const b = run.state.balloon, d = run.state.derived;
    const t = Math.max(0, Math.min(1, (b.innerTemp - d.outsideTemp) / (393 - d.outsideTemp)));
    const c = COL.cold.map((v, i) => Math.round(v + (COL.hot[i] - v) * t));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }

  /** Kamera: Weltpunkt (cx, cy) erscheint bei (ox, oy) auf dem Schirm, z = px pro m */
  function apply(ctx, cam) { ctx.translate(cam.ox, cam.oy); ctx.scale(cam.z, -cam.z); ctx.translate(-cam.cx, -cam.cy); }
  function toScreen(cam, x, y) { return [cam.ox + (x - cam.cx) * cam.z, cam.oy - (y - cam.cy) * cam.z]; }

  function sky(ctx, w, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, COL.sky0); g.addColorStop(1, COL.sky1);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }

  function backdrop(ctx, cam, w, h, level) {
    // ferne Hügel mit Parallaxe
    const layers = [[0.15, '#b9d8c8', 90, 3], [0.4, '#9cc79f', 40, 7]];
    for (const [par, col, amp, seed] of layers) {
      ctx.fillStyle = col; ctx.beginPath();
      const base = cam.oy + cam.cy * cam.z * 0.3 + 20;
      ctx.moveTo(0, h);
      for (let sx = 0; sx <= w + 20; sx += 20) {
        const wx = (sx - cam.ox) / cam.z + cam.cx * par;
        const y = base - amp * (0.6 + 0.4 * Math.sin(wx * 0.013 + seed) * Math.sin(wx * 0.031 + seed * 2));
        ctx.lineTo(sx, y);
      }
      ctx.lineTo(w, h); ctx.fill();
    }
  }

  function world(ctx, cam, w, h, run, game) {
    const L = run.level, sim = S();
    const x0 = cam.cx - cam.ox / cam.z - 5, x1 = cam.cx + (w - cam.ox) / cam.z + 5;
    ctx.save(); apply(ctx, cam);
    // Zielfeld
    const gy = sim.groundAt(L, (L.goal.from + L.goal.to) / 2);
    ctx.fillStyle = COL.goal; ctx.fillRect(L.goal.from, gy - 1.2, L.goal.to - L.goal.from, 1.4);
    for (const fx of [L.goal.from, L.goal.to]) {
      const fy = sim.groundAt(L, fx);
      ctx.strokeStyle = COL.dark; ctx.lineWidth = 0.25; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy + 7); ctx.stroke();
      const wave = Math.sin(game.clock * 6 + fx) * 0.4;
      ctx.fillStyle = COL.flag; ctx.beginPath(); ctx.moveTo(fx, fy + 7); ctx.lineTo(fx + 3.5, fy + 6.2 + wave); ctx.lineTo(fx, fy + 5.2); ctx.fill();
    }
    // Gelände
    ctx.fillStyle = COL.ground; ctx.beginPath(); ctx.moveTo(x0, -50);
    for (let x = x0; x <= x1; x += 2) ctx.lineTo(x, sim.groundAt(L, x));
    ctx.lineTo(x1, -50); ctx.fill();
    ctx.strokeStyle = COL.ground2; ctx.lineWidth = 0.6; ctx.beginPath();
    for (let x = x0; x <= x1; x += 2) ctx.lineTo(x, sim.groundAt(L, x));
    ctx.stroke();
    // Wasser
    for (const wt of L.water || []) {
      ctx.fillStyle = COL.water; ctx.fillRect(wt.from, wt.level - 6, wt.to - wt.from, 6 + 0.2);
      ctx.strokeStyle = COL.waterHi; ctx.lineWidth = 0.3;
      for (let x = wt.from + 2; x < wt.to - 2; x += 6) { const o = Math.sin(game.clock * 2 + x) * 0.3; ctx.beginPath(); ctx.moveTo(x, wt.level - 0.4 + o); ctx.lineTo(x + 2.5, wt.level - 0.4 + o); ctx.stroke(); }
    }
    for (const o of L.obstacles) obstacle(ctx, o, L, game);
    ctx.restore();
  }

  function obstacle(ctx, o, L, game) {
    const sim = S();
    const b = o.onTerrain ? sim.groundAt(L, o.x) : 0;
    if (o.type === 'tree') {
      ctx.fillStyle = COL.trunk; ctx.fillRect(o.x - 0.5, b, 1, o.h * 0.35);
      ctx.fillStyle = COL.tree; ctx.beginPath(); ctx.ellipse(o.x, b + o.h * 0.62, o.h * 0.28, o.h * 0.38, 0, 0, Math.PI * 2); ctx.fill();
    } else if (o.type === 'house') {
      ctx.fillStyle = COL.house; ctx.fillRect(o.x - o.w / 2, b, o.w, o.h);
      ctx.fillStyle = COL.roof; ctx.beginPath(); ctx.moveTo(o.x - o.w / 2 - 1, b + o.h); ctx.lineTo(o.x, b + o.h + o.w * 0.3); ctx.lineTo(o.x + o.w / 2 + 1, b + o.h); ctx.fill();
      ctx.fillStyle = '#5a7fa8'; for (let i = -1; i <= 1; i += 2) ctx.fillRect(o.x + i * o.w * 0.22 - 1, b + o.h * 0.45, 2, 2);
    } else if (o.type === 'chimney' || o.type === 'tower') {
      ctx.fillStyle = '#a5523c'; ctx.fillRect(o.x - o.w / 2, b, o.w, o.h);
      ctx.fillStyle = '#7d3c2c'; ctx.fillRect(o.x - o.w / 2 - 0.5, b + o.h - 1.5, o.w + 1, 1.5);
      // Rauch
      ctx.fillStyle = 'rgba(120,120,120,0.35)';
      for (let i = 0; i < 4; i++) { const t = (game.clock * 0.4 + i / 4) % 1; ctx.beginPath(); ctx.arc(o.x + t * 10, b + o.h + 2 + t * 12, 1.5 + t * 3, 0, 7); ctx.fill(); }
    } else if (o.type === 'church') {
      ctx.fillStyle = COL.house; ctx.fillRect(o.x - o.w / 2, b, o.w, o.h);
      ctx.fillStyle = '#d8c3a3'; ctx.fillRect(o.x - 2.2, b + o.h, 4.4, o.spire - 8 - o.h);
      ctx.fillStyle = '#4d6b7a'; ctx.beginPath(); ctx.moveTo(o.x - 2.6, b + o.spire - 8); ctx.lineTo(o.x, b + o.spire); ctx.lineTo(o.x + 2.6, b + o.spire - 8); ctx.fill();
      ctx.fillStyle = COL.roof; ctx.beginPath(); ctx.moveTo(o.x - o.w / 2 - 1, b + o.h); ctx.lineTo(o.x - o.w / 2 + 3, b + o.h + 5); ctx.lineTo(o.x + o.w / 2 - 3, b + o.h + 5); ctx.lineTo(o.x + o.w / 2 + 1, b + o.h); ctx.fill();
    } else if (o.type === 'powerline') {
      ctx.strokeStyle = COL.dark; ctx.lineWidth = 0.5;
      for (const px of [o.x1, o.x2]) { ctx.beginPath(); ctx.moveTo(px - 1.5, 0); ctx.lineTo(px, o.h + 2); ctx.lineTo(px + 1.5, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(px - 2, o.h); ctx.lineTo(px + 2, o.h); ctx.stroke(); }
      ctx.lineWidth = 0.2; ctx.beginPath();
      for (let i = 0; i <= 20; i++) { const t = i / 20; ctx.lineTo(o.x1 + (o.x2 - o.x1) * t, o.h - o.sag * 4 * t * (1 - t)); }
      ctx.stroke();
    } else if (o.type === 'bridge') {
      ctx.fillStyle = COL.stone; ctx.fillRect(o.x1, o.deck, o.x2 - o.x1, o.thick);
      ctx.fillStyle = 'rgba(110,110,110,0.45)'; // Pfeiler stehen hinter der Flugbahn
      for (let x = o.x1; x <= o.x2; x += (o.x2 - o.x1) / 3) ctx.fillRect(x - 2, 0, 4, o.deck);
      ctx.fillStyle = '#6d6d6d'; ctx.fillRect(o.x1, o.deck + o.thick, o.x2 - o.x1, 0.6);
    }
  }

  /** Ballon im Flug (Weltkoordinaten, Korbboden bei (x, y)) */
  function balloon(ctx, x, y, sc, run, game) {
    const color = envColor(run);
    const people = 1 + run.lo.guests;
    const cy = y + 0.8 + 16.5 * sc, R = 8.6 * sc, mouthY = y + 0.8 + 3.2 * sc, mouthR = 1.6 * sc;
    // Seile
    ctx.strokeStyle = COL.rope; ctx.lineWidth = 0.12;
    ctx.beginPath(); ctx.moveTo(x - 0.75, y + 1.1); ctx.lineTo(x - mouthR, mouthY); ctx.moveTo(x + 0.75, y + 1.1); ctx.lineTo(x + mouthR, mouthY); ctx.stroke();
    // Flamme
    if (run.burning) {
      const f = 1.6 + Math.random() * 1.6;
      ctx.fillStyle = '#ffb020'; ctx.beginPath(); ctx.moveTo(x - 0.45, y + 1.5); ctx.quadraticCurveTo(x, y + 1.5 + f * 1.4, x + 0.45, y + 1.5); ctx.fill();
      ctx.fillStyle = '#fff1a8'; ctx.beginPath(); ctx.moveTo(x - 0.2, y + 1.5); ctx.quadraticCurveTo(x, y + 1.5 + f * 0.8, x + 0.2, y + 1.5); ctx.fill();
    }
    // Hülle
    envelopePath(ctx, x, cy, R, mouthY, mouthR);
    ctx.fillStyle = color; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let i = -2; i <= 2; i += 2) ctx.fillRect(x + i * R * 0.3 - R * 0.11, mouthY, R * 0.22, R * 3);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x + R * 0.35, mouthY, R, R * 3);
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.15; envelopePath(ctx, x, cy, R, mouthY, mouthR); ctx.stroke();
    // Überhitzung: Glühen
    if (run.overheat > 0) { ctx.fillStyle = `rgba(255,60,0,${Math.min(0.5, run.overheat / A.sim.OVERHEAT_LIMIT) * (0.6 + 0.4 * Math.sin(game.clock * 20))})`; envelopePath(ctx, x, cy, R, mouthY, mouthR); ctx.fill(); }
    // Menschen (Köpfe über dem Rand)
    for (let i = 0; i < people; i++) {
      const hx = x - 0.55 + (i + 0.5) * (1.1 / people);
      ctx.fillStyle = ['#2a6fdb', '#e3a21a', '#3a9b5c', '#b04ab0', '#d23b3b'][i % 5]; ctx.fillRect(hx - 0.14, y + 1.0, 0.28, 0.45);
      ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(hx, y + 1.62, 0.16, 0, 7); ctx.fill();
    }
    // Korb
    ctx.fillStyle = COL.basket; ctx.fillRect(x - 0.75, y, 1.5, 1.1);
    ctx.strokeStyle = '#7a5226'; ctx.lineWidth = 0.08; ctx.strokeRect(x - 0.75, y, 1.5, 1.1);
    // Sandsäcke
    ctx.fillStyle = '#c9b07a';
    for (let i = 0; i < run.sand; i++) { const side = i % 2 ? 1 : -1; ctx.beginPath(); ctx.ellipse(x + side * 0.88, y + 0.75 - Math.floor(i / 2) * 0.32, 0.16, 0.14, 0, 0, 7); ctx.fill(); }
  }

  function envelopePath(ctx, x, cy, R, mouthY, mouthR) {
    ctx.beginPath();
    ctx.moveTo(x - mouthR, mouthY);
    ctx.bezierCurveTo(x - R * 0.55, mouthY + R * 0.35, x - R, cy - R * 0.45, x - R, cy);
    ctx.arc(x, cy, R, Math.PI, 0, true);
    ctx.bezierCurveTo(x + R, cy - R * 0.45, x + R * 0.55, mouthY + R * 0.35, x + mouthR, mouthY);
    ctx.closePath();
  }

  function ragdoll(ctx, rd) {
    // Seile
    ctx.strokeStyle = COL.rope; ctx.lineWidth = 0.1;
    for (const s of rd.ropes) if (rd.sticks.includes(s)) { ctx.beginPath(); ctx.moveTo(s.a.x, s.a.y); ctx.lineTo(s.b.x, s.b.y); ctx.stroke(); }
    // Hülle als Stoffbahn (gerissene Kanten bleiben offen)
    const ring = rd.ring, N = ring.length;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    {
      ctx.fillStyle = rd.envColor; ctx.globalAlpha = rd.torn ? 0.55 : 0.92;
      ctx.beginPath(); ring.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // Stoffbahnen: dicke Striche je Hautsegment, gerissene Stellen bleiben offen
    ctx.strokeStyle = rd.envColor; ctx.lineWidth = rd.torn ? 0.9 : 0.4;
    for (const s of rd.sticks) if (s.kind === 'skin') { ctx.beginPath(); ctx.moveTo(s.a.x, s.a.y); ctx.lineTo(s.b.x, s.b.y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.12;
    for (const s of rd.sticks) if (s.kind === 'skin') { ctx.beginPath(); ctx.moveTo(s.a.x, s.a.y); ctx.lineTo(s.b.x, s.b.y); ctx.stroke(); }
    // Korb
    const k = rd.basket;
    ctx.fillStyle = COL.basket; ctx.beginPath(); k.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a5226'; ctx.lineWidth = 0.08; ctx.stroke();
    // Sandsäcke
    ctx.fillStyle = '#c9b07a'; for (const p of rd.bags) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    // Menschen
    for (const m of rd.people) {
      ctx.strokeStyle = m.color; ctx.lineWidth = 0.17; ctx.lineCap = 'round';
      const line = (a, b) => { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
      line(m.neck, m.hip); line(m.neck, m.hl); line(m.neck, m.hr);
      ctx.strokeStyle = '#33405a'; line(m.hip, m.fl); line(m.hip, m.fr);
      ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(m.head.x, m.head.y, 0.16, 0, 7); ctx.fill();
      if (m.hat) { ctx.fillStyle = '#222'; const ang = Math.atan2(m.head.y - m.neck.y, m.head.x - m.neck.x); ctx.save(); ctx.translate(m.head.x, m.head.y); ctx.rotate(ang - Math.PI / 2); ctx.fillRect(-0.18, 0.1, 0.36, 0.06); ctx.fillRect(-0.11, 0.1, 0.22, 0.2); ctx.restore(); }
    }
  }

  function particles(ctx, list) {
    for (const p of list) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** Windstriche: zeigen, wie schnell und wohin die Luft auf welcher Höhe zieht */
  function windStreaks(ctx, streaks, run) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 0.18; ctx.lineCap = 'round';
    for (const s of streaks) {
      const u = HB.physics.atmosphere.windAt(0, s.y, run.level.wind);
      ctx.globalAlpha = Math.min(1, s.life) * 0.8;
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - u * 0.9, s.y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function prediction(ctx, pred) {
    if (!pred || pred.pts.length < 2) return;
    ctx.strokeStyle = 'rgba(30,30,60,0.55)'; ctx.lineWidth = 0.35; ctx.setLineDash([1.2, 1.2]);
    ctx.beginPath(); pred.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y + 0.5) : ctx.moveTo(p.x, p.y + 0.5))); ctx.stroke();
    ctx.setLineDash([]);
    for (const p of pred.pts) if (Math.abs(p.t % 10) < 0.2 && p.t > 0) { ctx.fillStyle = 'rgba(30,30,60,0.6)'; ctx.beginPath(); ctx.arc(p.x, p.y + 0.5, 0.5, 0, 7); ctx.fill(); }
    if (pred.hitAt) {
      const { x, y } = pred.hitAt; ctx.strokeStyle = '#e2422f'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(x - 2, y - 2 + 12); ctx.lineTo(x + 2, y + 2 + 12); ctx.moveTo(x - 2, y + 2 + 12); ctx.lineTo(x + 2, y - 2 + 12); ctx.stroke();
    }
  }

  A.render = { COL, envColor, apply, toScreen, sky, backdrop, world, balloon, ragdoll, particles, windStreaks, prediction };
})(globalThis.HBA = globalThis.HBA || {});
