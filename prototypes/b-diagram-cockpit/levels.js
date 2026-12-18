// Prototyp B – Level als Daten (Format wie docs/parcours.md, plus Felder für dieses Spiel).
// Zusätzlich: blurb, teaches (welches Diagramm neu ist), par (Sollzeit in s Simulationszeit),
// timeScale, viewTop (oberer Rand der Höhenskala), windDrift/gust, events [{type, x0, x1, …}],
// demo (Beweisflug für test.js: [[bis x, Zielhöhe]], Höhe < 0 = landen).
(function (HB) {
  'use strict';
  const flat = (a, b) => [[a, 0], [b, 0]];
  HB.cockpitLevels = [
    {
      id: 'hecke', title: '1 · Die Hecke', teaches: 'heat',
      blurb: 'Nur das Wärme-Diagramm zählt. Liegt die rote Kurve über der gestrichelten Linie, steigst du.',
      groundTemp: 283, timeScale: 4, viewTop: 140, par: 190,
      wind: [{ from: 0, to: 40, speed: 3 }, { from: 40, to: null, speed: 5 }],
      terrain: flat(-300, 1200),
      obstacles: [
        { type: 'tree', x: 95, h: 12 }, { type: 'tree', x: 108, h: 15 }, { type: 'tree', x: 120, h: 13 },
        { type: 'powerline', x1: 220, x2: 290, h: 30, sag: 5 },
        { type: 'tree', x: 380, h: 16 }, { type: 'tree', x: 394, h: 18 },
      ],
      start: { x: 0 }, goal: { from: 440, to: 540, maxSpeed: 2.5 },
      demo: [[400, 40], [9999, -1]],
    },
    {
      id: 'bruecke', title: '2 · Unter der Brücke', teaches: 'vent',
      blurb: 'Neu: das Dichte-Diagramm. Zieh am Ventil-Griff nach unten, dann kühlt die Hülle schnell ab.',
      groundTemp: 285, timeScale: 4, viewTop: 140, par: 265,
      wind: [{ from: 0, to: 30, speed: 3 }, { from: 30, to: 90, speed: 4.5 }, { from: 90, to: null, speed: 5 }],
      terrain: flat(-300, 1200),
      water: [{ from: 190, to: 310, level: 0 }],
      obstacles: [
        { type: 'house', x: 90, w: 20, h: 8 },
        { type: 'viaduct', x1: 200, x2: 300, deck: 58, thickness: 8, piers: [], pierW: 4, piersBehind: true },
        { type: 'chimney', x: 440, w: 7, h: 80, name: 'den Fabrikschlot' },
        { type: 'tree', x: 530, h: 14 }, { type: 'tree', x: 542, h: 12 },
      ],
      start: { x: 0 }, goal: { from: 600, to: 720, maxSpeed: 2.5 },
      demo: [[120, 20], [320, 20], [470, 95], [9999, -1]],
    },
    {
      id: 'scherwind', title: '3 · Scherwind', teaches: 'wind',
      blurb: 'Neu: Wind-Diagramm und Sandsäcke. In der Mitte weht es rückwärts – und die Schichten wandern.',
      groundTemp: 288, timeScale: 4, viewTop: 170, par: 225,
      wind: [{ from: 0, to: 35, speed: 4 }, { from: 35, to: 80, speed: -3 }, { from: 80, to: null, speed: 7 }],
      windDrift: { amp: 10, period: 30 },
      terrain: flat(-300, 1400),
      obstacles: [
        { type: 'church', x: 160, w: 18, h: 14, spire: 48 },
        { type: 'tree', x: 250, h: 16 },
        { type: 'crane', x: 380, h: 62, reach: 28, back: 10, hook: 14 },
        { type: 'house', x: 520, w: 22, h: 9 }, { type: 'tree', x: 560, h: 17 },
      ],
      start: { x: 0 }, goal: { from: 620, to: 720, maxSpeed: 2.5 },
      demo: [[90, 18], [500, 110], [9999, -1]],
    },
    {
      id: 'gewitter', title: '4 · Gewitterfront', teaches: 'weather',
      blurb: 'Regen kühlt die Hülle, Böen schieben, über dem Hügel zieht es nach oben. Alles gleichzeitig.',
      groundTemp: 291, timeScale: 4, viewTop: 170, par: 225,
      wind: [{ from: 0, to: 60, speed: 4 }, { from: 60, to: null, speed: 6 }],
      gust: { amp: 2, period: 6 },
      terrain: [[-300, 0], [230, 0], [320, 38], [440, 38], [520, 0], [1400, 0]],
      obstacles: [
        { type: 'tree', x: 120, h: 15 }, { type: 'tree', x: 133, h: 17 },
        { type: 'viaduct', x1: 290, x2: 470, deck: 100, thickness: 10, piers: [], pierW: 4, piersBehind: true },
        { type: 'powerline', x1: 530, x2: 590, h: 26, sag: 4 },
      ],
      events: [
        { type: 'rain', x0: 160, x1: 360, cool: 0.012 },
        { type: 'thermal', x0: 330, x1: 440, lift: 0.08, top: 140 },
        { type: 'sink', x0: 480, x1: 570, lift: 0.04 },
      ],
      start: { x: 0 }, goal: { from: 660, to: 840, maxSpeed: 2.5 },
      demo: [[150, 30], [470, 55], [600, 58], [9999, -1]],
    },
    {
      id: 'dach', title: '5 · Landung auf dem Dach', teaches: 'all',
      blurb: 'Zwischen Hochhäusern hindurch, dann punktgenau auf dem Flachdach landen. Nicht daneben.',
      groundTemp: 290, timeScale: 4, viewTop: 180, par: 205,
      wind: [{ from: 0, to: 60, speed: 3.5 }, { from: 60, to: null, speed: 5 }],
      gust: { amp: 1, period: 8 },
      terrain: [[-300, 0], [700, 0], [701, 45], [800, 45], [801, 0], [1400, 0]],
      obstacles: [
        { type: 'tower', x: 170, w: 30, h: 55 },
        { type: 'tower', x: 330, w: 26, h: 105 },
        { type: 'crane', x: 450, h: 80, reach: 26, back: 10, hook: 26 },
        { type: 'tower', x: 570, w: 30, h: 56 },
      ],
      start: { x: 0 }, goal: { from: 700, to: 798, maxSpeed: 2 },
      demo: [[480, 120], [640, 70], [9999, -1]],
    },
  ];
})(globalThis.HB = globalThis.HB || {});
