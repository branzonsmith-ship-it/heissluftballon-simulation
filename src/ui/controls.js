// Bedienung. Zeigt nur, was die aktuelle Tafel freigeschaltet hat (state.unlocked).
// Schreibt NUR state.controls und state.params.
(function (HB) {
  'use strict';
  const { ref, html } = HB.ui.dom;

  // Einstellbare Größen. Neue Zeile ergänzen, Schlüssel muss in state.params existieren.
  const DIALS = {
    passengers: { label: 'Menschen an Bord', min: 1, max: 6, step: 1, fmt: (v) => `${v}` },
    groundTemp: { label: 'Wetter', min: -10, max: 38, step: 1, toUi: (k) => k - 273.15, fromUi: (c) => c + 273.15, fmt: (v) => `${Math.round(v)}°` },
    volume: { label: 'Hüllengröße', min: 1200, max: 5000, step: 100, fmt: (v) => `${v} m³` },
    windSpeed: { label: 'Wind', min: 0, max: 12, step: 0.5, fmt: (v) => `${String(v).replace('.', ',')} m/s` },
  };

  function createControls(root, stage, app) {
    html(root, `
      <div class="dials" data-ref="dials"></div>
      <div class="levers">
        <button class="lever burner" data-ref="burner" type="button" aria-pressed="false" data-control="burner">
          <span>Flamme</span><kbd>Leertaste</kbd>
        </button>
        <button class="lever vent" data-ref="vent" type="button" aria-pressed="false" data-control="vent">
          <span>Ventil</span><kbd>V</kbd>
        </button>
        <label class="time" data-control="time">Zeit
          <select data-ref="speed"><option value="1">1×</option><option value="5">5×</option><option value="10">10×</option></select>
        </label>
      </div>
    `);
    const S = () => app.getState();
    const can = (c) => S().unlocked.controls.includes(c);
    const burner = ref(root, 'burner'), vent = ref(root, 'vent');

    const setBurner = (on) => { if (!on || can('burner')) S().controls.burner = on; };
    // Nach einem Absturz im Parcours: Leertaste, Klick oder R startet sofort neu (kurze Sperre, damit man den Slapstick sieht)
    let crashedFor = 0;
    const quickRestart = () => {
      const c = S().course;
      if (c && c.crashed && crashedFor > 0.6) { app.reset(); return true; }
      return false;
    };
    const hold = (el, isStage) => {
      el.addEventListener('pointerdown', (e) => {
        if (isStage && e.target.closest('input, select, button, label, .plate-ui')) return;
        e.preventDefault();
        if (quickRestart()) return; el.setPointerCapture && el.setPointerCapture(e.pointerId); setBurner(true);
      });
      el.addEventListener('pointerup', () => setBurner(false));
      el.addEventListener('pointercancel', () => setBurner(false));
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    hold(burner);
    hold(stage, true); // Gedrückt halten irgendwo auf dem Bild heizt ebenfalls

    vent.addEventListener('click', () => { if (can('vent')) S().controls.vent = !S().controls.vent; });
    ref(root, 'speed').addEventListener('change', (e) => { S().controls.timeScale = Number(e.target.value); });

    window.addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('input, select, textarea')) return;
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat && quickRestart()) return; setBurner(true); }
      else if (e.code === 'KeyV' && !e.repeat && can('vent')) S().controls.vent = !S().controls.vent;
      else if (e.code === 'KeyP' && !e.repeat) S().controls.paused = !S().controls.paused;
      else if (e.code === 'KeyR' && !e.repeat) app.reset();
    });
    window.addEventListener('keyup', (e) => { if (e.code === 'Space') setBurner(false); });
    window.addEventListener('blur', () => setBurner(false));

    let shownParams = '';
    function buildDials(state) {
      const keys = state.unlocked.params;
      ref(root, 'dials').innerHTML = keys.map((k) => {
        const d = DIALS[k];
        return `<label class="dial" data-key="${k}"><span>${d.label} <output></output></span>
          <input type="range" min="${d.min}" max="${d.max}" step="${d.step}"></label>`;
      }).join('');
      ref(root, 'dials').querySelectorAll('.dial').forEach((el) => {
        const k = el.dataset.key, d = DIALS[k];
        el.querySelector('input').addEventListener('input', (e) => {
          const v = Number(e.target.value);
          S().params[k] = d.fromUi ? d.fromUi(v) : v;
        });
      });
    }

    function update(state, dt) {
      crashedFor = state.course && state.course.crashed ? crashedFor + dt : 0;
      const sig = state.lesson.id + state.unlocked.params.join();
      if (sig !== shownParams) { shownParams = sig; buildDials(state); }
      root.querySelectorAll('[data-control]').forEach((el) => { el.hidden = !state.unlocked.controls.includes(el.dataset.control); });
      burner.classList.toggle('active', state.controls.burner);
      burner.setAttribute('aria-pressed', state.controls.burner);
      vent.classList.toggle('active', state.controls.vent);
      vent.setAttribute('aria-pressed', state.controls.vent);
      ref(root, 'speed').value = String(state.controls.timeScale);
      ref(root, 'dials').querySelectorAll('.dial').forEach((el) => {
        const d = DIALS[el.dataset.key];
        const v = d.toUi ? d.toUi(state.params[el.dataset.key]) : state.params[el.dataset.key];
        const input = el.querySelector('input');
        if (document.activeElement !== input) input.value = String(v);
        el.querySelector('output').textContent = d.fmt(Math.round(v / d.step) * d.step);
      });
    }
    return { update };
  }

  HB.ui.createControls = createControls;
})(globalThis.HB = globalThis.HB || {});
