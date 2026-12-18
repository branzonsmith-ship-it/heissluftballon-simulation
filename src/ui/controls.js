// Steuerung: Brenner, Ventil, Zeit, Ansichtsoptionen. Schreibt NUR state.controls und state.view.
(function (HB) {
  'use strict';
  const { ref, html } = HB.ui.dom;

  function createControls(root, app) {
    html(root, `
      <div class="control-row">
        <button class="big burner" data-ref="burner" type="button" aria-pressed="false">
          🔥 Brenner <small>gedrückt halten · Leertaste</small>
        </button>
        <button class="big vent" data-ref="vent" type="button" aria-pressed="false">
          ⇧ Ventil <small>umschalten · V</small>
        </button>
      </div>
      <div class="control-row small">
        <button data-ref="pause" type="button">⏸ Pause <small>P</small></button>
        <button data-ref="reset" type="button">↺ Neustart <small>R</small></button>
        <label>Zeitraffer
          <select data-ref="speed">
            <option value="1">1×</option><option value="2">2×</option>
            <option value="5">5×</option><option value="10">10×</option>
          </select>
        </label>
      </div>
      <div class="control-row toggles">
        <label><input type="checkbox" data-ref="forces" checked> Kräfte</label>
        <label><input type="checkbox" data-ref="particles" checked> Luftteilchen</label>
        <label><input type="checkbox" data-ref="thermal"> Wärmebild</label>
      </div>
    `);
    const S = () => app.getState();
    const burner = ref(root, 'burner'), vent = ref(root, 'vent');

    const setBurner = (on) => { S().controls.burner = on; };
    burner.addEventListener('pointerdown', (e) => { e.preventDefault(); burner.setPointerCapture(e.pointerId); setBurner(true); });
    burner.addEventListener('pointerup', () => setBurner(false));
    burner.addEventListener('pointercancel', () => setBurner(false));
    burner.addEventListener('contextmenu', (e) => e.preventDefault());

    vent.addEventListener('click', () => { S().controls.vent = !S().controls.vent; });
    ref(root, 'pause').addEventListener('click', () => { S().controls.paused = !S().controls.paused; });
    ref(root, 'reset').addEventListener('click', () => app.reset());
    ref(root, 'speed').addEventListener('change', (e) => { S().controls.timeScale = Number(e.target.value); });
    ref(root, 'forces').addEventListener('change', (e) => { S().view.showForces = e.target.checked; });
    ref(root, 'particles').addEventListener('change', (e) => { S().view.showParticles = e.target.checked; });
    ref(root, 'thermal').addEventListener('change', (e) => { S().view.thermal = e.target.checked; });

    window.addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('input, select, textarea')) return;
      if (e.code === 'Space') { e.preventDefault(); setBurner(true); }
      else if (e.code === 'KeyV' && !e.repeat) S().controls.vent = !S().controls.vent;
      else if (e.code === 'KeyP' && !e.repeat) S().controls.paused = !S().controls.paused;
      else if (e.code === 'KeyR' && !e.repeat) app.reset();
    });
    window.addEventListener('keyup', (e) => { if (e.code === 'Space') setBurner(false); });
    window.addEventListener('blur', () => setBurner(false));

    function update(state) {
      burner.classList.toggle('active', state.controls.burner);
      burner.setAttribute('aria-pressed', state.controls.burner);
      vent.classList.toggle('active', state.controls.vent);
      vent.setAttribute('aria-pressed', state.controls.vent);
      ref(root, 'pause').classList.toggle('active', state.controls.paused);
      ref(root, 'speed').value = String(state.controls.timeScale);
      ref(root, 'forces').checked = state.view.showForces;
      ref(root, 'particles').checked = state.view.showParticles;
      ref(root, 'thermal').checked = state.view.thermal;
    }
    return { update };
  }

  HB.ui.createControls = createControls;
})(globalThis.HB = globalThis.HB || {});
