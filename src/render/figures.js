// Nebenfiguren wie auf einer Lehrtafel: gerahmt, mit "Fig."-Unterschrift.
(function (HB) {
  'use strict';
  const T = HB.render.theme;
  const E = HB.render.engraving;
  const ink = () => T.color('--ink', '#2b2118');
  const paperC = () => T.color('--paper', '#efe5cf');
  const num = (v, d) => v.toFixed(d).replace('.', ',');

  function frame(ctx, x, y, w, h, caption) {
    ctx.save();
    ctx.fillStyle = paperC(); ctx.globalAlpha = 0.94; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1;
    ctx.strokeStyle = ink(); ctx.lineWidth = 1.4; ctx.strokeRect(x, y, w, h);
    ctx.lineWidth = 0.6; ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
    ctx.restore();
    E.label(ctx, caption, x + w / 2, y + h - 16, { size: 13, italic: true });
  }

  // Fig.: Luft-Waage – je ein Kubikmeter Außen- und Innenluft
  const lensParts = [0, 1].map((k) => Array.from({ length: 70 }, (_, i) => ({ x: frac(i * 0.618 + k), y: frac(i * 0.381 + k * 0.5), a: i })));
  let tilt = 0;
  function lens(ctx, x, y, state, dt) {
    const d = state.derived;
    const W = 300, H = 190;
    frame(ctx, x, y, W, H, 'Fig. 2. Je ein Kubikmeter Luft, gewogen.');
    const boxes = [
      { name: 'außen', rho: d.rhoOut, T: d.outsideTemp, color: T.color('--cold', '#2f4f73') },
      { name: 'innen', rho: d.rhoIn, T: state.balloon.innerTemp, color: T.color('--warm', '#b4482c') },
    ];
    const target = Math.max(-0.14, Math.min(0.14, (boxes[0].rho - boxes[1].rho) * 0.55));
    tilt += (target - tilt) * Math.min(1, dt * 3);

    const cx = x + W / 2, beamY = y + 40, half = 92, size = 58;
    // Ständer
    ctx.save();
    ctx.strokeStyle = ink(); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, beamY); ctx.lineTo(cx, y + H - 40); ctx.moveTo(cx - 22, y + H - 40); ctx.lineTo(cx + 22, y + H - 40); ctx.stroke();
    // Balken
    const lx = cx - half * Math.cos(tilt), ly = beamY + half * Math.sin(tilt);
    const rx = cx + half * Math.cos(tilt), ry = beamY - half * Math.sin(tilt);
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(rx, ry); ctx.stroke();
    ctx.fillStyle = ink(); ctx.beginPath(); ctx.moveTo(cx, beamY - 8); ctx.lineTo(cx - 6, beamY + 2); ctx.lineTo(cx + 6, beamY + 2); ctx.fill();
    ctx.restore();

    boxes.forEach((box, i) => {
      const ax = i ? rx : lx, ay = i ? ry : ly;
      const bx = ax - size / 2, by = ay + 18;
      ctx.save();
      ctx.strokeStyle = ink(); ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.moveTo(ax, ay); ctx.lineTo(bx + size, by); ctx.stroke();
      // Würfel in Schrägansicht
      const o = 9;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(bx, by, size, size);
      ctx.beginPath();
      ctx.moveTo(bx, by); ctx.lineTo(bx + o, by - o); ctx.lineTo(bx + size + o, by - o); ctx.lineTo(bx + size, by);
      ctx.moveTo(bx + size + o, by - o); ctx.lineTo(bx + size + o, by + size - o); ctx.lineTo(bx + size, by + size);
      ctx.stroke();
      // Teilchen
      const n = Math.round(70 * (box.rho / 1.3));
      const speed = 0.22 * Math.sqrt(box.T / 288);
      ctx.fillStyle = box.color;
      for (let k = 0; k < n; k++) {
        const p = lensParts[i][k];
        p.a += (Math.random() - 0.5) * 1.4;
        p.x += Math.cos(p.a) * speed * dt; p.y += Math.sin(p.a) * speed * dt;
        if (p.x < 0 || p.x > 1) { p.a = Math.PI - p.a; p.x = Math.min(1, Math.max(0, p.x)); }
        if (p.y < 0 || p.y > 1) { p.a = -p.a; p.y = Math.min(1, Math.max(0, p.y)); }
        ctx.beginPath(); ctx.arc(bx + 4 + p.x * (size - 8), by + 4 + p.y * (size - 8), 1.9, 0, 6.283); ctx.fill();
      }
      ctx.restore();
      E.label(ctx, `${box.name} · ${num(box.rho, 2)} kg`, ax, by + size + 12, { size: 13, color: box.color });
    });
  }

  // Fig.: zwei Thermometer, außen und innen
  function thermometers(ctx, x, y, state) {
    const W = 130, H = 210;
    frame(ctx, x, y, W, H, 'Fig. 3. Wärme.');
    const items = [
      { name: 'außen', t: state.derived.outsideTemp - 273.15, color: T.color('--cold', '#2f4f73') },
      { name: 'innen', t: state.balloon.innerTemp - 273.15, color: T.color('--warm', '#b4482c') },
    ];
    const top = y + 22, bottom = y + H - 56, min = -20, max = 120;
    const Y = (t) => bottom - ((t - min) / (max - min)) * (bottom - top);
    items.forEach((it, i) => {
      const tx = x + 38 + i * 54;
      ctx.save();
      ctx.strokeStyle = ink(); ctx.lineWidth = 1;
      ctx.strokeRect(tx - 4, top, 8, bottom - top);
      ctx.beginPath(); ctx.arc(tx, bottom + 7, 8, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = it.color;
      ctx.beginPath(); ctx.arc(tx, bottom + 7, 6, 0, Math.PI * 2); ctx.fill();
      const ty = Math.max(top, Y(it.t));
      ctx.fillRect(tx - 2.5, ty, 5, bottom - ty + 3);
      for (let t = 0; t <= 120; t += 20) {
        ctx.beginPath(); ctx.moveTo(tx + 4, Y(t)); ctx.lineTo(tx + (t % 40 ? 8 : 11), Y(t)); ctx.stroke();
        if (i === 0 && t % 40 === 0) E.label(ctx, `${t}°`, tx - 18, Y(t), { size: 11 });
      }
      ctx.restore();
      E.label(ctx, `${it.name} ${Math.round(it.t)}°`, tx, bottom + 26, { size: 13, color: it.color });
    });
  }

  function frac(v) { return v - Math.floor(v); }

  HB.render.figures = { lens, thermometers };
})(globalThis.HB = globalThis.HB || {});
