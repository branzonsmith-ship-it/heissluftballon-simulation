// Schieberegler für Rahmenbedingungen. Schreibt NUR state.params.
(function (HB) {
  'use strict';
  const { ref, html } = HB.ui.dom;

  // Neue Parameter: hier eine Zeile ergänzen (Feld muss in state.params existieren).
  const SLIDERS = [
    { key: 'groundTemp', label: 'Außentemperatur am Boden', min: -10, max: 38, step: 1, unit: '°C',
      toUi: (k) => k - 273.15, fromUi: (c) => c + 273.15 },
    { key: 'passengers', label: 'Personen im Korb', min: 1, max: 6, step: 1, unit: '' },
    { key: 'volume', label: 'Hüllengröße', min: 1200, max: 5000, step: 100, unit: 'm³' },
    { key: 'windSpeed', label: 'Wind (experimentell)', min: 0, max: 12, step: 0.5, unit: 'm/s' },
  ];

  function createParameters(root, app) {
    html(root, SLIDERS.map((s) => `
      <label class="slider">
        <span>${s.label} <output data-ref="${s.key}-out"></output></span>
        <input type="range" data-ref="${s.key}" min="${s.min}" max="${s.max}" step="${s.step}">
      </label>`).join(''));

    for (const s of SLIDERS) {
      ref(root, s.key).addEventListener('input', (e) => {
        const v = Number(e.target.value);
        app.getState().params[s.key] = s.fromUi ? s.fromUi(v) : v;
      });
    }

    function update(state) {
      for (const s of SLIDERS) {
        const v = s.toUi ? s.toUi(state.params[s.key]) : state.params[s.key];
        const input = ref(root, s.key);
        if (document.activeElement !== input) input.value = String(Math.round(v / s.step) * s.step);
        ref(root, s.key + '-out').textContent = `${Number(v.toFixed(1))} ${s.unit}`;
      }
    }
    return { update };
  }

  HB.ui.createParameters = createParameters;
})(globalThis.HB = globalThis.HB || {});
