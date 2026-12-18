// Verlaufsdiagramm: Höhe und Innentemperatur der letzten Minuten. Liest nur.
(function (HB) {
  'use strict';
  const { ref, html } = HB.ui.dom;
  const T = HB.render.theme;
  const WINDOW = 180;   // s Simulationszeit
  const SAMPLE = 0.5;   // s

  function createChart(root) {
    html(root, `<canvas data-ref="canvas" height="130" aria-label="Verlauf von Höhe und Innentemperatur"></canvas>
      <div class="legend"><span class="l-alt">Höhe</span><span class="l-temp">Temperatur innen</span></div>`);
    const canvas = ref(root, 'canvas');
    const ctx = canvas.getContext('2d');
    let samples = [];
    let lastT = -Infinity;

    function update(state) {
      if (state.time < lastT) { samples = []; lastT = -Infinity; }
      if (state.time - lastT >= SAMPLE) {
        samples.push({ t: state.time, alt: state.balloon.altitude, temp: state.balloon.innerTemp - 273.15 });
        lastT = state.time;
        while (samples.length && samples[0].t < state.time - WINDOW) samples.shift();
      }
      draw(state.time);
    }

    function draw(now) {
      const dpr = window.devicePixelRatio || 1;
      const W = canvas.clientWidth || 320, H = 130;
      if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const pad = { l: 38, r: 34, t: 8, b: 16 };
      const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      const maxAlt = Math.max(100, ...samples.map((s) => s.alt)) * 1.1;
      const t0 = now - WINDOW;
      const X = (t) => pad.l + ((t - t0) / WINDOW) * iw;

      ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1;
      ctx.font = '10px system-ui, sans-serif'; ctx.fillStyle = '#666';
      for (let i = 0; i <= 4; i++) {
        const y = pad.t + (i / 4) * ih;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
        ctx.textAlign = 'right'; ctx.fillText(`${Math.round(maxAlt * (1 - i / 4))} m`, pad.l - 4, y + 3);
        ctx.textAlign = 'left'; ctx.fillText(`${Math.round(120 * (1 - i / 4))}°`, W - pad.r + 4, y + 3);
      }
      line((s) => pad.t + ih * (1 - s.alt / maxAlt), T.color('--chart-alt', '#1f6feb'));
      line((s) => pad.t + ih * (1 - s.temp / 120), T.color('--chart-temp', '#e8743b'));

      function line(Y, color) {
        ctx.strokeStyle = color; ctx.lineWidth = 2;
        ctx.beginPath();
        samples.forEach((s, i) => (i ? ctx.lineTo(X(s.t), Y(s)) : ctx.moveTo(X(s.t), Y(s))));
        ctx.stroke();
      }
    }
    return { update };
  }

  HB.ui.createChart = createChart;
})(globalThis.HB = globalThis.HB || {});
