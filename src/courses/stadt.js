// Parcours "Durch die Stadt": eng, mit Rückwärts-Schicht, Schlot, Kran, Hochbahn und kleinem Park.
HB.courses.register({
  id: 'stadt',
  title: 'Durch die Stadt',
  length: 1320,
  groundTemp: 273.15 + 8,
  timeScale: 5,
  wind: [
    { from: 0, to: 25, speed: 2 },
    { from: 25, to: 70, speed: 5 },
    { from: 70, to: 130, speed: -2 },
    { from: 130, to: null, speed: 7 },
  ],
  terrain: [[-200, 0], [1360, 0], [1440, 20]],
  obstacles: [
    { type: 'tower', x: 110, w: 16, h: 22 },
    { type: 'tower', x: 135, w: 14, h: 30 },
    { type: 'tower', x: 300, w: 18, h: 40 },
    { type: 'chimney', x: 430, w: 7, h: 78, name: 'den Fabrikschlot' },
    { type: 'tower', x: 450, w: 20, h: 26 },
    { type: 'crane', x: 760, h: 26, back: 10, reach: 30, hook: 10 },
    { type: 'viaduct', x1: 970, x2: 1090, deck: 40, thickness: 5, piers: [970, 1030, 1090], pierW: 6, piersBehind: true },
    { type: 'tower', x: 1270, w: 16, h: 44 },
  ],
  start: { x: 0 },
  goal: { from: 1140, to: 1220, maxSpeed: 1.5 },
  medals: [500, 600, 740],
  demo: [[445, 140], [795, 34], [1105, 4], [9999, -1]],
  backdrop: [
    { kind: 'skyline', parallax: 0.2, height: 70, seed: 4 },
    { kind: 'skyline', parallax: 0.45, height: 40, seed: 9 },
  ],
});
