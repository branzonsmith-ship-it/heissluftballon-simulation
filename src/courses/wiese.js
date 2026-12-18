// Parcours "Die Wiese": kurz und gutmütig, zum Eingewöhnen. Maße in m (Format: docs/parcours.md).
HB.courses.register({
  id: 'wiese',
  title: 'Die Wiese',
  length: 620,
  groundTemp: 273.15 + 10,
  timeScale: 5,
  wind: [
    { from: 0, to: 40, speed: 2.5 },
    { from: 40, to: null, speed: 5 },
  ],
  terrain: [[-200, 0], [640, 0], [720, 10], [820, 30]],
  obstacles: [
    { type: 'tree', x: 80, h: 11 }, { type: 'tree', x: 92, h: 13 }, { type: 'tree', x: 104, h: 10 },
    { type: 'house', x: 200, w: 22, h: 8 },
    { type: 'powerline', x1: 290, x2: 370, h: 24, sag: 5 },
    { type: 'tree', x: 425, h: 15 }, { type: 'tree', x: 440, h: 17 },
  ],
  start: { x: 0 },
  goal: { from: 470, to: 620, maxSpeed: 2 },
  medals: [240, 300, 380],          // [Gold, Silber, Bronze] in s Wertungszeit, aus dem Demo-Flug abgeleitet
  // Beweisflug für den Test: bis x fliege auf Höhe h; h < 0 heißt landen
  demo: [[455, 32], [9999, -1]],
  backdrop: [
    { kind: 'mountains', parallax: 0.12, height: 140, seed: 5 },
    { kind: 'hills', parallax: 0.5, height: 26, seed: 2 },
  ],
});
