// Einstiegspunkt: verdrahtet Zustand, Physik, Szene, Bedienung und Tafeln.
// Hier keine Fach- oder Darstellungslogik – die gehört in das jeweilige Modul.
(function (HB) {
  'use strict';
  const PHYSICS_DT = 1 / 60;   // s, feste Schrittweite
  const MAX_FRAME = 0.1;       // s, gegen Sprünge nach Tab-Wechsel

  // index.html#alle schaltet alle Tafeln frei (zum Entwickeln und Vorführen)
  if (location.hash === '#alle') HB.lessons.unlockAll();

  let state;
  const app = {
    getState: () => state,
    loadLesson(id) {
      let L = HB.lessons.get(id);
      if (!L || !HB.lessons.isOpen(L.id)) L = HB.lessons.current();
      state = HB.state.createState(JSON.parse(JSON.stringify(L.initial || {})));
      state.lesson = L;
      if (L.mode === 'course') {
        const def = HB.courses.get(L.course);
        state.course = HB.courses.play.init(def);
        state.params.windLayers = def.wind;
        state.params.groundTemp = def.groundTemp;
        state.balloon.x = def.start.x;
        state.balloon.innerTemp = Math.max(state.balloon.innerTemp, state.params.groundTemp);
        HB.lessons.countAttempt(L.id);
      }
      state.unlocked = JSON.parse(JSON.stringify(L.unlocks));
      HB.physics.balloon.computeDerived(state, groundUnder());
      L.update(state, [], state.lessonState, 0);
      try { if (location.hash.slice(1) !== L.id) history.replaceState(null, '', '#' + L.id); } catch (e) { /* eingebettete Frames */ }
    },
    reset() { app.loadLesson(state.lesson.id); },
  };

  // Bodenhöhe unter dem Ballon (nur im Parcours ungleich 0)
  function groundUnder() {
    return state.course ? HB.courses.play.supportAt(state.course.def, state.balloon.x) : 0;
  }

  app.loadLesson(location.hash.slice(1));

  const stage = document.getElementById('stage');
  const canvas = document.getElementById('scene');
  const scene = HB.render.createScene(canvas);
  const courseScene = HB.render.createCourseScene(canvas);
  const panels = [
    HB.ui.createPlate(document.getElementById('plate'), app),
    HB.ui.createControls(document.getElementById('controls'), stage, app),
    HB.ui.createSound(stage),
  ];

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const frameDt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    let simDt = 0;
    const halted = state.course && (state.course.crashed || state.course.won);
    if (!state.controls.paused && !halted) {
      acc += frameDt * state.controls.timeScale;
      while (acc >= PHYSICS_DT) {
        HB.physics.balloon.step(state, PHYSICS_DT, groundUnder());
        simDt += PHYSICS_DT;
        acc -= PHYSICS_DT;
      }
    }
    const st = state.lessonState;
    const wasDone = st.done;
    state.lesson.update(state, state.events, st, simDt);
    if (st.done && !wasDone) HB.lessons.markMastered(state.lesson.id);
    state.events.length = 0;

    (state.course ? courseScene : scene).draw(state, frameDt);
    document.body.classList.toggle('mode-course', !!state.course);
    for (const p of panels) p.update(state, frameDt);
    requestAnimationFrame(frame);
  }

  // Erst zeichnen, wenn die Schrift geladen ist, sonst springen die Beschriftungen
  const fontsReady = document.fonts && document.fonts.load
    ? Promise.all(['16px "IM Fell English"', 'italic 16px "IM Fell English"', '16px "IM Fell English SC"'].map((f) => document.fonts.load(f))).catch(() => {})
    : Promise.resolve();
  Promise.race([fontsReady, new Promise((r) => setTimeout(r, 1500))]).then(() => requestAnimationFrame(frame));

  HB.app = app; // Für Experimente in der Browser-Konsole
})(globalThis.HB = globalThis.HB || {});
