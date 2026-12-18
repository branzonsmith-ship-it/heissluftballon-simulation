// Parcours-Szene: Seitenansicht mit Parallaxe, Hindernissen aus den Parcours-Daten und dem Cockpit.
// Maßstäblich: Der Ballon ist so groß, wie er für die Kollision zählt. Liest state, schreibt nie hinein.
(function (HB) {
  'use strict';
  const T = HB.render.theme;
  const E = HB.render.engraving;
  const P = () => HB.render.parts;
  const ink = () => T.color('--ink', '#2b2118');
  const paperC = () => T.color('--paper', '#efe5cf');
  const warm = () => T.color('--warm', '#b4482c');
  const cold = () => T.color('--cold', '#2f4f73');

  const PX = 3.6;            // px pro m
  const COCKPIT_H = 190;     // px, Instrumentenleiste unten

  function createCourseScene(canvas) {
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, bg = null;
    const cam = { x: 0, alt: 0, init: false };
    const inner = P().particles(10, 1), outer = P().particles(10, 2);
    let clock = 0;
    const juice = HB.render.createJuice();

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bg = E.paper(w, h, dpr);
    }

    function draw(state, dt) {
      if (canvas.clientWidth !== w || canvas.clientHeight !== h || !bg) resize();
      clock += dt;
      juice.update(state, dt);
      const b = state.balloon, def = state.course.def;
      const viewH = h - COCKPIT_H;
      if (!cam.init || state.time === 0) { cam.x = b.x; cam.alt = b.altitude; cam.init = true; }
      cam.x += (b.x - cam.x) * Math.min(1, dt * 2.5);
      cam.alt += (b.altitude - cam.alt) * Math.min(1, dt * 2.5);
      // Ballonmitte bei 40 % von oben; solange er tief fliegt, bleibt der Boden sichtbar
      const bottomAlt = Math.max(-10, cam.alt + 13 - 0.6 * viewH / PX);
      const toX = (x) => w * 0.36 + (x - cam.x) * PX;
      const toY = (alt) => viewH - (alt - bottomAlt) * PX;

      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, viewH); ctx.clip();
      const sh = juice.offset(state);
      ctx.translate(sh.x, sh.y);
      ctx.drawImage(bg, -20, -20, w + 40, h + 40);
      P().sky(ctx, w, Math.min(viewH, toY(0)), cam.alt);
      windClouds(ctx, w, def, toX, toY, state.time, cam);
      for (const layer of def.backdrop || []) backdrop(ctx, w, viewH, toY, cam, layer);
      terrain(ctx, w, viewH, def, toX, toY, cam);
      for (const o of def.obstacles) obstacle(ctx, o, def, toX, toY, state, clock);
      goal(ctx, def, toX, toY);

      const bx = toX(b.x), by = toY(b.altitude);
      const pose = juice.crashPose(state);
      ctx.save();
      if (pose) {
        // Absturz: um den Korb kippen, Hülle sackt zusammen, alles fällt
        ctx.translate(bx, by + pose.drop * PX); ctx.rotate(pose.angle); ctx.scale(1, pose.squash); ctx.translate(-bx, -by);
      }
      P().balloon(ctx, bx, by, state, inner, outer, dt, clock, false, toY(0), HB.courses.play.HEIGHT * PX);
      ctx.restore();
      juice.drawWorld(ctx, toX, toY, PX);
      ctx.restore();
      juice.drawDanger(ctx, w, viewH, state);
      juice.drawHud(ctx, w, state);

      HB.render.cockpit.draw(ctx, 0, viewH, w, COCKPIT_H, state, dt);
    }
    return { draw };
  }

  // Wolken treiben mit dem Wind ihrer Schicht – so sieht man, wohin welche Höhe weht
  function windClouds(ctx, w, def, toX, toY, time, cam) {
    const span = 900;
    def.wind.forEach((L, i) => {
      const mid = L.to == null ? L.from + 60 : (L.from + L.to) / 2;
      const y = toY(mid + 6);
      if (y < -60 || y > ctx.canvas.clientHeight) return;
      for (let k = 0; k < 4; k++) {
        const wx = cam.x - span / 2 + ((((k * 233 + i * 97 + L.speed * time - cam.x) % span) + span) % span);
        ctx.save(); ctx.globalAlpha = 0.85;
        P().cloud(ctx, toX(wx), y, 18 + (k % 3) * 6, i * 10 + k);
        ctx.restore();
      }
    });
  }

  function backdrop(ctx, w, viewH, toY, cam, L) {
    const r = E.rng(L.seed || 1);
    // Ferne Ebenen bewegen sich auch senkrecht weniger: Basis zwischen festem Horizont und echtem Boden
    const base = viewH * 0.9 + (toY(0) - viewH * 0.9) * L.parallax - 4;
    const shift = cam.x * PX * L.parallax;
    ctx.save();
    const path = new Path2D();
    path.moveTo(0, base);
    if (L.kind === 'skyline') {
      // Gebäudeumrisse: später aus echten Daten (L.heights in m), sonst zufällig aus seed
      const heights = L.heights || Array.from({ length: 60 }, () => 6 + r() * L.height);
      const bw = 14;
      const total = heights.length * bw;
      for (let x = -((shift % total) + total) % total - bw; x < w + bw; x += bw) {
        const idx = Math.floor(((x + shift) / bw) % heights.length + heights.length) % heights.length;
        const hh = heights[idx] * PX * 0.35;
        path.lineTo(x, base - hh); path.lineTo(x + bw, base - hh);
        if (idx % 9 === 0) { path.lineTo(x + bw / 2, base - hh - 26); path.lineTo(x + bw, base - hh); } // Turm
      }
    } else {
      const amp = L.height * PX * (L.kind === 'mountains' ? 0.3 : 0.35);
      for (let x = 0; x <= w + 8; x += 8) {
        const wx = (x + shift) / 40;
        const y = base - amp * (0.55 + 0.3 * Math.sin(wx * 0.5 + L.seed) + 0.15 * Math.sin(wx * 1.7 + L.seed * 2) +
          (L.kind === 'mountains' ? 0.25 * Math.abs(Math.sin(wx * 0.9)) : 0));
        path.lineTo(x, y);
      }
    }
    path.lineTo(w, base + 2); path.lineTo(0, base + 2); path.closePath();
    ctx.fillStyle = paperC(); ctx.fill(path);
    ctx.clip(path);
    ctx.globalAlpha = 0.15 + L.parallax * 0.45;
    E.hatch(ctx, { x: 0, y: base - 300, w, h: 310 }, L.kind === 'skyline' ? Math.PI / 2 : -0.4, L.kind === 'skyline' ? 3 : 4, 0.6, ink());
    ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.3 + L.parallax * 0.6; ctx.strokeStyle = ink(); ctx.lineWidth = 0.8; ctx.stroke(path); ctx.restore();
  }

  function terrain(ctx, w, viewH, def, toX, toY, cam) {
    const play = HB.courses.play;
    const x0 = cam.x - (w * 0.36) / PX - 10, x1 = x0 + w / PX + 20;
    const path = new Path2D();
    path.moveTo(toX(x0), viewH + 10);
    for (let x = x0; x <= x1; x += 2) path.lineTo(toX(x), toY(play.groundAt(def, x)));
    path.lineTo(toX(x1), viewH + 10); path.closePath();
    ctx.save();
    ctx.fillStyle = paperC(); ctx.fill(path);
    ctx.clip(path);
    E.hatch(ctx, { x: 0, y: toY(80), w, h: viewH }, -0.5, 4, 0.6, ink(), 0.6);
    ctx.restore();
    ctx.save(); ctx.strokeStyle = ink(); ctx.lineWidth = 1.5; ctx.stroke(path); ctx.restore();
    // Wasser
    for (const wtr of def.water || []) {
      const xa = toX(wtr.from), xb = toX(wtr.to), y = toY(wtr.level);
      ctx.save();
      ctx.fillStyle = T.color('--cold-wash', '#8aa0b8'); ctx.globalAlpha = 0.45;
      ctx.fillRect(xa, y, xb - xa, toY(-6) - y);
      ctx.globalAlpha = 1; ctx.strokeStyle = cold(); ctx.lineWidth = 0.8;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        for (let x = xa; x < xb; x += 6) ctx.lineTo(x, y + 3 + k * 6 + Math.sin(x * 0.2 + k) * 1.2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function obstacle(ctx, o, def, toX, toY, state, clock) {
    const play = HB.courses.play;
    const x = toX(o.x || o.x1);
    if (x < -400 || x > ctx.canvas.clientWidth + 400) return;
    ctx.save();
    ctx.strokeStyle = ink(); ctx.fillStyle = paperC(); ctx.lineWidth = 1.1;
    const base = o.onTerrain ? play.groundAt(def, o.x) : 0;
    if (o.type === 'tree') {
      P().tree(ctx, x, toY(base), o.h * PX * 0.95, o.x);
    } else if (o.type === 'house') {
      const l = toX(o.x - o.w / 2), r = toX(o.x + o.w / 2), top = toY(o.h), gy = toY(0), roof = toY(o.h + o.w * 0.35);
      ctx.fillRect(l, top, r - l, gy - top); ctx.strokeRect(l, top, r - l, gy - top);
      ctx.beginPath(); ctx.moveTo(l - 3, top); ctx.lineTo((l + r) / 2, roof); ctx.lineTo(r + 3, top); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.clip(); E.hatch(ctx, { x: l - 3, y: roof, w: r - l + 6, h: top - roof }, 1.1, 2.4, 0.5, ink()); ctx.restore();
      for (let k = 0; k < 2; k++) { const wx = l + (r - l) * (0.25 + k * 0.4); ctx.strokeRect(wx, top + (gy - top) * 0.3, 7, 9); }
    } else if (o.type === 'chimney') {
      const l = toX(o.x - o.w / 2), r = toX(o.x + o.w / 2), top = toY(o.h), gy = toY(0);
      ctx.fillRect(l, top, r - l, gy - top);
      ctx.save(); ctx.beginPath(); ctx.rect(l, top, r - l, gy - top); ctx.clip();
      for (let y = top; y < gy; y += 5) { ctx.beginPath(); ctx.moveTo(l, y); ctx.lineTo(r, y); ctx.stroke(); }
      ctx.restore();
      ctx.strokeRect(l, top, r - l, gy - top);
      // Rauch zieht mit dem Bodenwind
      const wind = HB.physics.atmosphere.windAt(0, o.h, def.wind);
      ctx.strokeStyle = T.color('--ink-soft', '#5a4a38'); ctx.lineWidth = 0.8;
      for (let k = 0; k < 4; k++) {
        const t = (clock * 0.4 + k * 0.25) % 1;
        const sx = (l + r) / 2 + wind * t * 40, sy = top - t * 40;
        ctx.globalAlpha = 1 - t;
        ctx.beginPath(); ctx.arc(sx, sy, 3 + t * 9, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (o.type === 'church') {
      const l = toX(o.x - o.w / 2), r = toX(o.x + o.w / 2), top = toY(o.h), gy = toY(0), sp = toY(o.spire);
      ctx.fillRect(l, top, r - l, gy - top); ctx.strokeRect(l, top, r - l, gy - top);
      const tl = toX(o.x - 3), tr = toX(o.x + 3), ttop = toY(o.h + 10);
      ctx.fillRect(tl, ttop, tr - tl, top - ttop); ctx.strokeRect(tl, ttop, tr - tl, top - ttop);
      ctx.beginPath(); ctx.moveTo(tl - 2, ttop); ctx.lineTo((tl + tr) / 2, sp); ctx.lineTo(tr + 2, ttop); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.clip(); E.hatch(ctx, { x: tl - 4, y: sp, w: tr - tl + 8, h: ttop - sp }, 1.3, 2, 0.5, ink()); ctx.restore();
      ctx.beginPath(); ctx.moveTo((tl + tr) / 2, sp); ctx.lineTo((tl + tr) / 2, sp - 12); ctx.moveTo((tl + tr) / 2 - 4, sp - 8); ctx.lineTo((tl + tr) / 2 + 4, sp - 8); ctx.stroke();
      ctx.beginPath(); ctx.arc((l + r) / 2 - 18, top + 22, 7, Math.PI, 0); ctx.lineTo((l + r) / 2 - 11, top + 40); ctx.lineTo((l + r) / 2 - 25, top + 40); ctx.closePath(); ctx.stroke();
    } else if (o.type === 'powerline') {
      for (const px of [o.x1, o.x2]) {
        const X = toX(px);
        ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X, toY(0)); ctx.lineTo(X, toY(o.h + 2)); ctx.stroke();
        ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(X - 9, toY(o.h)); ctx.lineTo(X + 9, toY(o.h)); ctx.stroke();
      }
      ctx.lineWidth = 1;
      for (const off of [0, 1.5, 3]) {
        ctx.beginPath();
        for (let t = 0; t <= 1.001; t += 0.05) ctx.lineTo(toX(o.x1 + (o.x2 - o.x1) * t), toY(o.h - off - o.sag * 4 * t * (1 - t)));
        ctx.stroke();
      }
      E.label(ctx, 'Hochspannung', toX((o.x1 + o.x2) / 2), toY(o.h + 6), { italic: true, size: 12 });
    } else if (o.type === 'tower') {
      const l = toX(o.x - o.w / 2), r = toX(o.x + o.w / 2), top = toY(o.h), gy = toY(0);
      ctx.fillRect(l, top, r - l, gy - top); ctx.strokeRect(l, top, r - l, gy - top);
      for (let y = top + 8; y < gy - 8; y += 12) for (let wx = l + 5; wx < r - 7; wx += 10) ctx.strokeRect(wx, y, 5, 6);
    } else if (o.type === 'crane') {
      const X = toX(o.x), top = toY(o.h), gy = toY(0), jib = toY(o.h + 2.5);
      ctx.lineWidth = 1;
      ctx.strokeRect(X - 4, top, 8, gy - top);
      for (let y = top; y < gy - 8; y += 8) { ctx.beginPath(); ctx.moveTo(X - 4, y); ctx.lineTo(X + 4, y + 8); ctx.stroke(); }
      ctx.strokeRect(toX(o.x - o.back), jib, toX(o.x + o.reach) - toX(o.x - o.back), top - jib);
      ctx.beginPath(); ctx.moveTo(X, toY(o.h + 4)); ctx.lineTo(toX(o.x - o.back), jib); ctx.moveTo(X, toY(o.h + 4)); ctx.lineTo(toX(o.x + o.reach), jib); ctx.stroke();
      ctx.fillStyle = ink(); ctx.fillRect(toX(o.x - o.back), jib, 10, top - jib + 6);
      const hx = toX(o.x + o.reach * 0.75), hy = toY(o.h - o.hook);
      ctx.beginPath(); ctx.moveTo(hx, top); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.beginPath(); ctx.arc(hx, hy + 4, 4, -Math.PI / 2, Math.PI); ctx.stroke();
    } else if (o.type === 'viaduct') {
      const deckTop = toY(o.deck + o.thickness), deckBot = toY(o.deck);
      const l = toX(o.x1 - o.pierW / 2), r = toX(o.x2 + o.pierW / 2);
      ctx.fillRect(l, deckTop, r - l, deckBot - deckTop); ctx.strokeRect(l, deckTop, r - l, deckBot - deckTop);
      ctx.save(); ctx.beginPath(); ctx.rect(l, deckTop, r - l, deckBot - deckTop); ctx.clip();
      for (let x2 = l; x2 < r; x2 += 10) { ctx.beginPath(); ctx.moveTo(x2, deckTop); ctx.lineTo(x2, deckBot); ctx.stroke(); }
      ctx.restore();
      // Pfeiler neben der Flugbahn: blass, man fliegt davor vorbei
      if (o.piersBehind) ctx.globalAlpha = 0.35;
      for (const px of o.piers) {
        const pl = toX(px - o.pierW / 2), pr = toX(px + o.pierW / 2);
        ctx.fillRect(pl, deckBot, pr - pl, toY(-6) - deckBot); ctx.strokeRect(pl, deckBot, pr - pl, toY(-6) - deckBot);
        ctx.save(); ctx.beginPath(); ctx.rect(pl, deckBot, pr - pl, toY(-6) - deckBot); ctx.clip();
        E.hatch(ctx, { x: pl, y: deckBot, w: pr - pl, h: toY(-6) - deckBot }, 0, 4, 0.5, ink());
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      // Bögen zwischen den Pfeilern
      for (let k = 0; k < o.piers.length - 1; k++) {
        const a = toX(o.piers[k] + o.pierW / 2), c = toX(o.piers[k + 1] - o.pierW / 2);
        ctx.beginPath(); ctx.moveTo(a, deckBot); ctx.quadraticCurveTo((a + c) / 2, deckBot + 30, c, deckBot); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function goal(ctx, def, toX, toY) {
    const a = toX(def.goal.from), b = toX(def.goal.to), y = toY(0);
    ctx.save();
    ctx.strokeStyle = warm(); ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(a, y - 2); ctx.lineTo(b, y - 2); ctx.stroke();
    ctx.setLineDash([]);
    for (const X of [a, b]) {
      ctx.strokeStyle = ink(); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(X, y); ctx.lineTo(X, y - 30); ctx.stroke();
      ctx.fillStyle = warm(); ctx.beginPath(); ctx.moveTo(X, y - 30); ctx.lineTo(X + 14, y - 25); ctx.lineTo(X, y - 20); ctx.fill();
    }
    ctx.restore();
    E.label(ctx, 'Ziel', (a + b) / 2, y - 40, { size: 18, italic: true, color: warm() });
  }

  function crashMark(ctx, x, y) {
    ctx.save();
    ctx.strokeStyle = warm(); ctx.lineWidth = 3;
    const r = 26, cy = y - HB.courses.play.HEIGHT * PX * 0.6;
    ctx.beginPath(); ctx.moveTo(x - r, cy - r); ctx.lineTo(x + r, cy + r); ctx.moveTo(x + r, cy - r); ctx.lineTo(x - r, cy + r); ctx.stroke();
    ctx.restore();
  }

  HB.render.createCourseScene = createCourseScene;
  HB.render.COURSE_PX = PX;
})(globalThis.HB = globalThis.HB || {});
