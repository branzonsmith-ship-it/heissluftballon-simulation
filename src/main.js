// Einstiegspunkt: verdrahtet Zustand, Physik, Szenen, UI und Szenarien.
// Hier keine Fach- oder Darstellungslogik – die gehört in das jeweilige Modul.
(function (HB) {
  'use strict';
  const PHYSICS_DT = 1 / 60;   // s, feste Schrittweite
  const MAX_FRAME = 0.1;       // s, gegen Sprünge nach Tab-Wechsel

  let state;
  const app = {
    getState: () => state,
    loadScenario(id) {
      const sc = HB.scenarios.get(id);
      const prevView = state && state.view;
      const prevSpeed = state && state.controls.timeScale;
      state = HB.state.createState(JSON.parse(JSON.stringify(sc.initial || {})));
      if (prevView) state.view = { ...prevView };
      if (prevSpeed && !(sc.initial && sc.initial.controls && sc.initial.controls.timeScale)) state.controls.timeScale = prevSpeed;
      state.scenario = sc;
      HB.physics.balloon.computeDerived(state);
      if (sc.update) sc.update(state, [], state.scenarioState, 0);
      try { if (location.hash.slice(1) !== sc.id) history.replaceState(null, '', '#' + sc.id); } catch (e) { /* z. B. in eingebetteten Frames */ }
    },
    reset() { app.loadScenario(state.scenario.id); },
  };

  app.loadScenario(location.hash.slice(1) || HB.scenarios.list()[0].id);

  const scene = HB.render.createScene(document.getElementById('scene'));
  const panels = [
    HB.ui.createScenarioPanel(document.getElementById('scenario'), app),
    HB.ui.createControls(document.getElementById('controls'), app),
    HB.ui.createReadouts(document.getElementById('readouts')),
    HB.ui.createAirLens(document.getElementById('air-lens')),
    HB.ui.createChart(document.getElementById('chart')),
    HB.ui.createParameters(document.getElementById('parameters'), app),
  ];

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const frameDt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    let simDt = 0;
    if (!state.controls.paused) {
      acc += frameDt * state.controls.timeScale;
      while (acc >= PHYSICS_DT) {
        HB.physics.balloon.step(state, PHYSICS_DT);
        simDt += PHYSICS_DT;
        acc -= PHYSICS_DT;
      }
    }
    if (state.scenario.update) state.scenario.update(state, state.events, state.scenarioState, simDt);
    state.events.length = 0;

    scene.draw(state, frameDt);
    for (const p of panels) p.update(state, frameDt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Für Experimente in der Browser-Konsole: HB.app.getState()
  HB.app = app;
})(globalThis.HB = globalThis.HB || {});
