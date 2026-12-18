// Prototyp A – das Cockpit: große Diagramme, die man im Flug lesen muss (Bildschirmkoordinaten).
// I Wärme (immer an Bord), II Waage, III Windprofil + Hindernisse voraus (+ Prognose). Nicht gekaufte
// Instrumente erscheinen grau mit Hinweis auf den Hangar.
(function (A) {
  'use strict';
  const F = (px, w) => `${w || 600} ${px}px system-ui, -apple-system, Segoe UI, sans-serif`;
  const c2 = (K) => K - 273.15;
  const fmt = (v, d = 0) => v.toFixed(d).replace('.', ',');

  function box(ctx, x, y, w, h, title, off) {
    ctx.fillStyle = off ? 'rgba(235,235,235,0.9)' : 'rgba(255,255,255,0.94)';
    roundRect(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = off ? '#999' : '#222'; ctx.font = F(13, 700); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(title, x + 12, y + 9);
    if (off) {
      ctx.font = F(13, 500); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('nicht an Bord – im Hangar mitnehmen', x + w / 2, y + h / 2 + 6);
    }
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function draw(ctx, x, y, w, h, run, game) {
    ctx.fillStyle = '#20262e'; ctx.fillRect(x, y, w, h);
    const pad = 10, gap = 10;
    const gaugeH = 64;
    const avail = h - pad * 2 - gap * 3 - gaugeH;
    const hT = avail * 0.34, hW = avail * 0.28, hP = avail - hT - hW;
    let yy = y + pad;
    thermo(ctx, x + pad, yy, w - pad * 2, hT, run, game); yy += hT + gap;
    if (run.lo.instruments.waage) scale(ctx, x + pad, yy, w - pad * 2, hW, run); else box(ctx, x + pad, yy, w - pad * 2, hW, 'II  Waage', true);
    yy += hW + gap;
    if (run.lo.instruments.wind) profile(ctx, x + pad, yy, w - pad * 2, hP, run, game); else box(ctx, x + pad, yy, w - pad * 2, hP, 'III  Wind nach Höhe', true);
    yy += hP + gap;
    gauges(ctx, x + pad, yy, w - pad * 2, gaugeH, run, game);
  }

  // I. Wärme: Innentemperatur gegen Schwebetemperatur – die wichtigste Größe
  function thermo(ctx, x, y, w, h, run, game) {
    box(ctx, x, y, w, h, 'I  Wärme in der Hülle');
    const b = run.state.balloon, d = run.state.derived;
    const tIn = c2(b.innerTemp), tEq = isFinite(d.equilibriumTemp) ? c2(d.equilibriumTemp) : 999, tOut = c2(d.outsideTemp);
    const lo = -10, hi = 130;
    const bx = x + 16, bw = w - 32, by = y + h * 0.42, bh = Math.min(34, h * 0.22);
    const X = (t) => bx + ((Math.max(lo, Math.min(hi, t)) - lo) / (hi - lo)) * bw;
    // Skala
    ctx.fillStyle = '#eef2f6'; roundRect(ctx, bx, by, bw, bh, 6); ctx.fill();
    ctx.fillStyle = 'rgba(226,66,47,0.22)'; ctx.fillRect(X(120), by, X(130) - X(120), bh);
    // Füllung
    const grd = ctx.createLinearGradient(bx, 0, bx + bw, 0); grd.addColorStop(0, '#3d7bd9'); grd.addColorStop(1, '#e0452b');
    ctx.fillStyle = grd; roundRect(ctx, bx, by + 4, Math.max(8, X(tIn) - bx), bh - 8, 4); ctx.fill();
    // Außen
    ctx.strokeStyle = '#3d7bd9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(tOut), by - 4); ctx.lineTo(X(tOut), by + bh + 4); ctx.stroke();
    // Schwebe-Marke
    const ex = X(tEq);
    ctx.fillStyle = '#111'; ctx.fillRect(ex - 2, by - 10, 4, bh + 20);
    ctx.beginPath(); ctx.moveTo(ex - 7, by - 16); ctx.lineTo(ex + 7, by - 16); ctx.lineTo(ex, by - 8); ctx.fill();
    ctx.font = F(12, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText(tEq > 130 ? 'Schweben: unmöglich!' : `schweben bei ${fmt(tEq)} °C`, Math.min(x + w - 70, Math.max(x + 70, ex)), by - 17);
    // Werte
    ctx.textBaseline = 'top'; ctx.font = F(Math.min(26, h * 0.16), 800); ctx.textAlign = 'left';
    const diff = tIn - tEq;
    const col = diff > 0.5 ? '#c0392b' : diff < -0.5 ? '#2c6fbf' : '#222';
    ctx.fillStyle = col; ctx.fillText(`${fmt(tIn)} °C`, bx, by + bh + 8);
    ctx.font = F(13, 600); ctx.fillStyle = '#444';
    const verdict = diff > 0.5 ? `${fmt(diff)} °C über Schweben → steigt` : diff < -0.5 ? `${fmt(-diff)} °C unter Schweben → sinkt` : 'genau im Gleichgewicht';
    ctx.textAlign = 'right'; ctx.fillText(verdict, bx + bw, by + bh + 12);
    ctx.textAlign = 'left'; ctx.fillStyle = '#3d7bd9'; ctx.font = F(11, 600); ctx.fillText(`außen ${fmt(tOut)} °C`, X(tOut) + 4, by + bh + 2 - 14 - bh);
    ctx.fillStyle = '#c0392b'; ctx.textAlign = 'right'; ctx.fillText('120 °C: Stoff reißt', bx + bw, y + 10);
    // Überhitzungs-Warnung
    if (run.overheat > 0) {
      const f = run.overheat / A.sim.OVERHEAT_LIMIT;
      ctx.fillStyle = `rgba(226,66,47,${0.25 + 0.25 * Math.sin(game.clock * 18)})`; roundRect(ctx, x, y, w, h, 10); ctx.fill();
      ctx.fillStyle = '#b00'; ctx.fillRect(bx, y + h - 8, bw * f, 4);
    }
  }

  // II. Waage: Tragkraft der Hülle gegen alles, was dranhängt
  function scale(ctx, x, y, w, h, run) {
    box(ctx, x, y, w, h, 'II  Waage');
    const d = run.state.derived, parts = A.sim.massParts(run.lo, run.fuel, run.sand);
    const lift = d.liftKg, mass = d.mass, net = lift - mass;
    const cx = x + w / 2, cy = y + h * 0.42, arm = w * 0.34;
    const ang = Math.max(-0.35, Math.min(0.35, -net / 120));
    // Ständer
    ctx.fillStyle = '#555'; ctx.beginPath(); ctx.moveTo(cx - 10, y + h - 10); ctx.lineTo(cx + 10, y + h - 10); ctx.lineTo(cx, cy); ctx.fill();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
    ctx.strokeStyle = '#333'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-arm, 0); ctx.lineTo(arm, 0); ctx.stroke();
    ctx.restore();
    const lx = cx - Math.cos(ang) * arm, ly = cy - Math.sin(ang) * arm, rx = cx + Math.cos(ang) * arm, ry = cy + Math.sin(ang) * arm;
    const unit = (h * 0.42) / Math.max(1000, lift, mass);
    // links: Tragkraft (zieht nach OBEN – darum als Ballon-Säule nach oben gezeichnet)
    const lh = Math.max(2, lift * unit);
    ctx.fillStyle = '#7db6ea'; ctx.fillRect(lx - 22, ly - lh, 44, lh);
    ctx.fillStyle = '#123'; ctx.font = F(12, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText(`hebt ${fmt(lift)} kg`, lx, ly - lh - 2);
    // rechts: Gewicht gestapelt, hängt nach unten
    const stack = [['Leute', parts.people, '#e3a21a'], ['Hülle', parts.envelope, '#d0563a'], ['Brenner+Gas', parts.burner + parts.fuel, '#888'], ['Sand', parts.sand, '#c9b07a'], ['Instr.', parts.instruments, '#5b8']];
    let yy = ry;
    for (const [, kg, col] of stack) { const hh = kg * unit; ctx.fillStyle = col; ctx.fillRect(rx - 22, yy, 44, hh); yy += hh; }
    ctx.fillStyle = '#123'; ctx.textBaseline = 'top'; ctx.fillText(`wiegt ${fmt(mass)} kg`, rx, Math.min(yy + 2, y + h - 16));
    // Urteil
    ctx.font = F(15, 800); ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    ctx.fillStyle = net > 2 ? '#c0392b' : net < -2 ? '#2c6fbf' : '#222';
    ctx.fillText(net > 2 ? `${fmt(net)} kg zu leicht` : net < -2 ? `${fmt(-net)} kg zu schwer` : 'ausgeglichen', x + 12, y + 28);
  }

  // III. Wind nach Höhe, Hindernisse voraus, eigene Höhe, Prognose
  function profile(ctx, x, y, w, h, run, game) {
    box(ctx, x, y, w, h, 'III  Wind nach Höhe · Hindernisse voraus');
    const L = run.level, b = run.state.balloon, sim = A.sim;
    const top = Math.max(120, Math.ceil((Math.max(b.altitude + 40, ...L.wind.map((l) => l.from + 40))) / 20) * 20);
    const px = x + 46, pw = w - 58, py = y + 30, ph = h - 40;
    const Y = (alt) => py + ph - (alt / top) * ph;
    // Achse
    ctx.strokeStyle = '#ccc'; ctx.lineWidth = 1; ctx.font = F(10, 500); ctx.fillStyle = '#888'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let a = 0; a <= top; a += 20) { ctx.beginPath(); ctx.moveTo(px, Y(a)); ctx.lineTo(px + pw, Y(a)); ctx.stroke(); ctx.fillText(`${a} m`, px - 4, Y(a)); }
    // Hindernisse voraus (nächste 200 m), als Balken über ihren Höhenbereich, je näher desto dunkler
    const { rects, segs } = sim.shapes(L);
    const all = rects.concat(segs.map((S) => ({ x0: Math.min(S.ax, S.bx), x1: Math.max(S.ax, S.bx), y0: Math.min(S.ay, S.by) - 0.5, y1: Math.max(S.ay, S.by) + 0.5, name: S.name })));
    const zoneX = px, zoneW = pw * 0.42;
    ctx.textAlign = 'left';
    for (const R of all) {
      const dist = R.x0 - b.x;
      if (R.x1 < b.x - 5 || dist > 200) continue;
      const a = 1 - Math.max(0, dist) / 200;
      ctx.fillStyle = `rgba(90,60,40,${0.15 + 0.6 * a})`;
      const bxR = zoneX + (Math.max(0, dist) / 200) * zoneW;
      ctx.fillRect(bxR, Y(R.y1), Math.max(4, ((R.x1 - Math.max(R.x0, b.x)) / 200) * zoneW), Math.max(2, Y(R.y0) - Y(R.y1)));
    }
    // Gelände voraus
    ctx.fillStyle = 'rgba(95,154,67,0.55)'; ctx.beginPath(); ctx.moveTo(zoneX, py + ph);
    for (let i = 0; i <= 20; i++) { const gx = b.x + i * 10; ctx.lineTo(zoneX + (i / 20) * zoneW, Y(sim.groundAt(L, gx))); }
    ctx.lineTo(zoneX + zoneW, py + ph); ctx.fill();
    ctx.fillStyle = '#888'; ctx.font = F(10, 500); ctx.textBaseline = 'top'; ctx.fillText('jetzt → 200 m voraus', zoneX + 2, py + ph + 1);
    // Windpfeile rechts
    const wx = px + pw * 0.72;
    ctx.strokeStyle = '#ddd'; ctx.beginPath(); ctx.moveTo(wx, py); ctx.lineTo(wx, py + ph); ctx.stroke();
    for (let a = 5; a < top; a += 10) {
      const u = HB.physics.atmosphere.windAt(0, a, L.wind);
      const len = (u / 9) * (pw * 0.26);
      ctx.strokeStyle = u >= 0 ? '#2e9b57' : '#d2452f'; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(wx, Y(a)); ctx.lineTo(wx + len, Y(a)); ctx.stroke();
      const s = Math.sign(len) || 1; ctx.beginPath(); ctx.moveTo(wx + len + s * 6, Y(a)); ctx.lineTo(wx + len, Y(a) - 4); ctx.lineTo(wx + len, Y(a) + 4); ctx.fill();
    }
    ctx.fillStyle = '#888'; ctx.textAlign = 'center'; ctx.fillText('Wind', wx, py + ph + 1);
    // eigene Höhe: Band über Korb bis Hüllenspitze
    const sc = run.scale, hTop = b.altitude + 0.8 + 25.1 * sc;
    ctx.fillStyle = 'rgba(224,69,43,0.18)'; ctx.fillRect(px, Y(hTop), pw, Y(b.altitude) - Y(hTop));
    ctx.strokeStyle = '#e0452b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, Y(b.altitude)); ctx.lineTo(px + pw, Y(b.altitude)); ctx.stroke();
    ctx.fillStyle = '#e0452b'; ctx.font = F(12, 800); ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText(`Korb ${fmt(b.altitude)} m`, px + 2, Y(b.altitude) - 2);
    // Prognose: Höhe in 10, 20, 30 s
    if (game.pred && run.lo.instruments.prognose) {
      ctx.strokeStyle = 'rgba(30,30,60,0.7)'; ctx.setLineDash([4, 3]); ctx.lineWidth = 2; ctx.beginPath();
      game.pred.pts.forEach((p, i) => { const xx = zoneX + Math.min(1, Math.max(0, (p.x - b.x) / 200)) * zoneW; i ? ctx.lineTo(xx, Y(p.y)) : ctx.moveTo(xx, Y(p.y)); });
      ctx.stroke(); ctx.setLineDash([]);
    }
  }

  function gauges(ctx, x, y, w, h, run, game) {
    ctx.fillStyle = 'rgba(255,255,255,0.94)'; roundRect(ctx, x, y, w, h, 10); ctx.fill();
    const b = run.state.balloon, cols = 4, cw = w / cols;
    const items = [
      ['Steigen', `${b.vy >= 0 ? '+' : '−'}${fmt(Math.abs(b.vy), 1)} m/s`, b.vy > 0.2 ? '#c0392b' : b.vy < -0.2 ? '#2c6fbf' : '#222'],
      ['Gas', `${fmt(run.fuel, 1)} kg`, run.fuel < 0.6 ? '#c0392b' : '#222'],
      ['Sand [S]', `${run.sand} × ${A.sim.SAND_KG} kg`, '#222'],
      ['Zeit', `${fmt(run.time, 1)} s`, run.time > run.level.par ? '#c0392b' : '#222'],
    ];
    items.forEach(([lab, val, col], i) => {
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = '#777'; ctx.font = F(11, 600); ctx.fillText(lab, x + cw * (i + 0.5), y + 9);
      ctx.fillStyle = col; ctx.font = F(Math.min(19, cw / 6), 800); ctx.fillText(val, x + cw * (i + 0.5), y + 28);
    });
    // Gasbalken
    ctx.fillStyle = '#eee'; ctx.fillRect(x + cw + 14, y + h - 10, cw - 28, 4);
    ctx.fillStyle = run.fuel < 0.6 ? '#c0392b' : '#e3a21a'; ctx.fillRect(x + cw + 14, y + h - 10, (cw - 28) * (run.fuel / Math.max(0.01, run.fuelMax)), 4);
    ctx.fillStyle = '#777'; ctx.font = F(10, 500); ctx.fillText(`Par ${run.level.par} s`, x + cw * 3.5, y + h - 14);
  }

  A.cockpit = { draw, roundRect, F };
})(globalThis.HBA = globalThis.HBA || {});
