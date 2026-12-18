// "Luft-Lupe": je ein Kubikmeter Innen- und Außenluft nebeneinander, mit Teilchen und Gewicht.
// Kernidee der Simulation: warme Luft = weniger Teilchen pro m³ = leichter.
(function (HB) {
  'use strict';
  const { ref, html, toC, fmt } = HB.ui.dom;
  const T = HB.render.theme;

  function createAirLens(root) {
    html(root, `
      <canvas data-ref="canvas" width="320" height="170" aria-label="Vergleich je ein Kubikmeter Luft innen und außen"></canvas>
      <p class="hint" data-ref="text"></p>
    `);
    const canvas = ref(root, 'canvas');
    const ctx = canvas.getContext('2d');
    const N = 60;
    const parts = [0, 1].map(() => Array.from({ length: N }, () => ({ x: Math.random(), y: Math.random(), a: Math.random() * 6.28 })));
    let tilt = 0;

    function update(state, dt) {
      const d = state.derived, b = state.balloon;
      const dpr = window.devicePixelRatio || 1;
      const W = canvas.clientWidth || 320, H = 170;
      if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const boxes = [
        { label: '1 m³ außen', rho: d.rhoOut, T: d.outsideTemp, color: T.color('--lens-outer', '#5b8fd6') },
        { label: '1 m³ innen', rho: d.rhoIn, T: b.innerTemp, color: T.color('--lens-inner', '#e8743b') },
      ];
      // Waagebalken neigt sich zur schwereren Seite
      const target = Math.max(-0.12, Math.min(0.12, (boxes[0].rho - boxes[1].rho) * 0.6));
      tilt += (target - tilt) * Math.min(1, dt * 4);

      const size = Math.min(84, W / 2 - 30);
      const cx = W / 2, beamY = 22;
      ctx.strokeStyle = '#555'; ctx.lineWidth = 3;
      const half = W / 2 - size / 2 - 14;
      const lx = cx - half * Math.cos(tilt), ly = beamY + half * Math.sin(tilt);
      const rx = cx + half * Math.cos(tilt), ry = beamY - half * Math.sin(tilt);
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(rx, ry); ctx.stroke();
      ctx.fillStyle = '#555';
      ctx.beginPath(); ctx.moveTo(cx, beamY); ctx.lineTo(cx - 8, beamY + 14); ctx.lineTo(cx + 8, beamY + 14); ctx.fill();

      boxes.forEach((box, i) => {
        const bx = (i === 0 ? lx : rx) - size / 2, by = (i === 0 ? ly : ry) + 8;
        ctx.strokeStyle = box.color; ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, size, size);
        ctx.fillStyle = box.color;
        const n = Math.round(N * (box.rho / 1.3));
        const speed = 0.25 * Math.sqrt(box.T / 288);
        for (let k = 0; k < n; k++) {
          const p = parts[i][k];
          p.a += (Math.random() - 0.5) * 1.5;
          p.x += Math.cos(p.a) * speed * dt; p.y += Math.sin(p.a) * speed * dt;
          if (p.x < 0 || p.x > 1) { p.a = Math.PI - p.a; p.x = Math.min(1, Math.max(0, p.x)); }
          if (p.y < 0 || p.y > 1) { p.a = -p.a; p.y = Math.min(1, Math.max(0, p.y)); }
          ctx.beginPath(); ctx.arc(bx + 4 + p.x * (size - 8), by + 4 + p.y * (size - 8), 2.2, 0, 6.283); ctx.fill();
        }
        ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = '#222';
        ctx.fillText(`${box.label}`, bx + size / 2, by + size + 14);
        ctx.font = '12px system-ui, sans-serif';
        ctx.fillText(`${fmt(box.rho, 2)} kg · ${fmt(toC(box.T), 0)} °C`, bx + size / 2, by + size + 28);
      });

      const diff = (d.rhoOut - d.rhoIn);
      ref(root, 'text').textContent =
        `Jeder Kubikmeter Innenluft ist ${fmt(diff * 1000, 0)} g leichter als Außenluft. ` +
        `Bei ${fmt(state.params.volume, 0)} m³ Hülle macht das ${fmt(d.liftKg, 0)} kg Tragkraft.`;
    }
    return { update };
  }

  HB.ui.createAirLens = createAirLens;
})(globalThis.HB = globalThis.HB || {});
