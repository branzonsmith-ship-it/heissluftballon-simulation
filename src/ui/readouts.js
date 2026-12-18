// Messwerte und die "Waage" aus Auftrieb und Gewicht. Liest nur.
(function (HB) {
  'use strict';
  const { ref, html, toC, fmt } = HB.ui.dom;

  function createReadouts(root) {
    html(root, `
      <div class="gauges">
        <div class="gauge"><span>Höhe</span><strong data-ref="alt"></strong></div>
        <div class="gauge"><span>Steigen/Sinken</span><strong data-ref="vy"></strong></div>
        <div class="gauge hot"><span>Luft innen</span><strong data-ref="tin"></strong></div>
        <div class="gauge"><span>Luft außen</span><strong data-ref="tout"></strong></div>
      </div>
      <div class="balance">
        <div class="balance-row"><span>Hülle kann tragen</span><div class="bar"><i data-ref="bar-lift"></i></div><b data-ref="lift"></b></div>
        <div class="balance-row"><span>Ballon + Personen</span><div class="bar"><i data-ref="bar-mass" class="mass"></i></div><b data-ref="mass"></b></div>
        <p class="hint" data-ref="eq"></p>
        <p class="warn" data-ref="warn" hidden>Hülle an der Temperaturgrenze (120 °C)!</p>
      </div>
    `);

    function update(state) {
      const b = state.balloon, d = state.derived;
      ref(root, 'alt').textContent = `${fmt(b.altitude, 0)} m`;
      const vy = b.vy;
      ref(root, 'vy').textContent = `${vy >= 0 ? '▲' : '▼'} ${fmt(Math.abs(vy), 1)} m/s`;
      ref(root, 'tin').textContent = `${fmt(toC(b.innerTemp), 0)} °C`;
      ref(root, 'tout').textContent = `${fmt(toC(d.outsideTemp), 0)} °C`;

      const max = Math.max(d.mass * 1.6, d.liftKg, 1);
      ref(root, 'bar-lift').style.width = `${Math.max(0, (d.liftKg / max) * 100)}%`;
      ref(root, 'bar-mass').style.width = `${(d.mass / max) * 100}%`;
      ref(root, 'lift').textContent = `${fmt(Math.max(0, d.liftKg), 0)} kg`;
      ref(root, 'mass').textContent = `${fmt(d.mass, 0)} kg`;

      const eq = d.equilibriumTemp;
      ref(root, 'eq').textContent = Number.isFinite(eq) && eq < 600
        ? `Zum Schweben auf dieser Höhe braucht die Innenluft ${fmt(toC(eq), 0)} °C.` +
          (eq > HB.physics.constants.MAX_INNER_TEMP ? ' Das schafft die Hülle nicht – zu schwer oder zu warm draußen.' : '')
        : 'Bei dieser Last kann der Ballon hier nicht schweben.';
      ref(root, 'warn').hidden = !d.overheated;
    }
    return { update };
  }

  HB.ui.createReadouts = createReadouts;
})(globalThis.HB = globalThis.HB || {});
