// Vorführung. Sie sieht die Ziele und bedient im Gegensatz zur reinen Höhenhilfe auch den Marker.
(function (HB) {
  'use strict';
  const T = HB.abq.tune.trim;
  function create() { return { stage: 'marker', trim: HB.abq.trim.create() }; }

  function control(ap, g) {
    const L = g.L, b = g.st.balloon, S = HB.abq.sim;
    if (g.phase === 'scout') {
      if (!g.pibals.length) S.releasePibal(g);
      if (Object.keys(g.known).length >= S.BANDS) S.launch(g);
      return;
    }
    if (g.phase !== 'fly') return;
    if (ap.stage === 'marker' && b.x < L.target.x + L.marker.sight && S.impact(g).x <= L.target.x) {
      S.dropMarker(g); ap.stage = 'climb'; ap.trim.target = T.upper;
    } else if (ap.stage === 'climb' && b.x > (ap.turnAt ?? L.trialTurn)) {
      ap.stage = 'down'; ap.trim.target = T.approach;
    } else if (ap.stage === 'down' && g.returning && b.vx < 0) ap.stage = 'home';
    // Auch die Vorführung muss den Ventilstoß beim Stufenwechsel auslösen.
    if (ap.stage === 'home' && b.x < L.trialLand) {
      HB.abq.trim.choose(ap.trim, -1, g.phaseT);
      ap.stage = 'flare';
    }
    if (ap.stage === 'flare' && b.vy <= -L.trialBrake) {
      S.dropSandbag(g);
      ap.stage = 'land';
    }
    Object.assign(g.ctl, HB.abq.trim.control(ap.trim, b.altitude, b.vy, g.phaseT, L.timeScale));
  }
  HB.abq.autopilot = { create, control };
})(globalThis.HB = globalThis.HB || {});
