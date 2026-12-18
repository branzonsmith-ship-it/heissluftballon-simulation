// Prototyp C – Strecken als Daten. Format wie docs/parcours.md (terrain, wind, obstacles, water),
// dazu: stops (Halte der Reihe nach), startCargo, bounds (Kartenrand), medals [Gold, Silber, Bronze] in s.
// stop.type: pickup (landen, einladen) | drop (Paket abwerfen oder landen) | deliver (landen, Fahrgast steigt aus) | finish
(function (HB) {
  'use strict';
  const L = [];

  L.push({
    id: 'wiese', title: 'Erste Zustellung',
    intro: 'Ein Paket für den Hof, dann landen. Oben weht es schneller.',
    groundTemp: 273.15 + 15, timeScale: 5,
    wind: [
      { from: 0, to: 30, speed: 1.5 },
      { from: 30, to: 90, speed: 4.5 },
      { from: 90, to: null, speed: 7 },
    ],
    terrain: [[-300, 0], [150, 0], [230, 12], [300, 14], [360, 0], [1200, 0]],
    obstacles: [
      { type: 'tree', x: 120, h: 14 }, { type: 'tree', x: 138, h: 18 },
      { type: 'tree', x: 262, h: 12, onTerrain: true },
      { type: 'house', x: 470, w: 16, h: 8 },
      { type: 'tree', x: 560, h: 16 }, { type: 'tree', x: 578, h: 20 }, { type: 'tree', x: 596, h: 15 },
    ],
    startCargo: { parcels: 1 },
    stops: [
      { type: 'drop', x: 440, w: 30, label: 'Hof' },
      { type: 'finish', x: 760, w: 70, label: 'Landewiese' },
    ],
    start: { x: 0 }, bounds: [-200, 1000], medals: [42, 55, 75], viewTop: 95,
  });

  L.push({
    id: 'zurueck', title: 'Hin und zurück',
    intro: 'Frau Beck abholen und nach Hause bringen. Unten weht es zurück.',
    groundTemp: 273.15 + 14, timeScale: 5,
    wind: [
      { from: 0, to: 35, speed: -3 },
      { from: 35, to: 100, speed: 5 },
      { from: 100, to: null, speed: -6 },
    ],
    terrain: [[-400, 0], [1000, 0]],
    obstacles: [
      { type: 'house', x: 40, w: 14, h: 8 },
      { type: 'tree', x: 200, h: 22 }, { type: 'tree', x: 222, h: 26 }, { type: 'tree', x: 244, h: 20 },
      { type: 'house', x: 400, w: 18, h: 10 },
      { type: 'chimney', x: 412, w: 3, h: 20 },
      { type: 'tree', x: 560, h: 18 }, { type: 'tree', x: 580, h: 24 },
    ],
    stops: [
      { type: 'pickup', kind: 'passenger', who: 'Frau Beck', x: 480, w: 40, label: 'Frau Beck' },
      { type: 'deliver', x: 100, w: 40, label: 'Zuhause' },
    ],
    start: { x: 100 }, bounds: [-250, 800], medals: [68, 88, 120], viewTop: 95,
  });

  L.push({
    id: 'daecher', title: 'Dächerdorf',
    intro: 'Zwei Pakete ins Dorf. Die Dächer sind hart, die Leitung ist härter.',
    groundTemp: 273.15 + 12, timeScale: 5,
    wind: [
      { from: 0, to: 25, speed: 1.5 },
      { from: 25, to: 80, speed: 4.5 },
      { from: 80, to: 150, speed: -3 },
      { from: 150, to: null, speed: 7 },
    ],
    terrain: [[-300, 0], [1300, 0]],
    obstacles: [
      { type: 'house', x: 230, w: 14, h: 9 }, { type: 'chimney', x: 262, w: 4, h: 24 },
      { type: 'house', x: 290, w: 16, h: 11 }, { type: 'house', x: 330, w: 12, h: 8 },
      { type: 'house', x: 420, w: 14, h: 10 },
      { type: 'church', x: 540, w: 16, h: 16, spire: 48 },
      { type: 'house', x: 580, w: 14, h: 9 },
      { type: 'powerline', x1: 620, x2: 720, h: 32, sag: 8 },
      { type: 'tree', x: 840, h: 18 }, { type: 'tree', x: 858, h: 22 },
    ],
    stops: [
      { type: 'pickup', kind: 'parcel', count: 2, x: 120, w: 40, label: 'Post' },
      { type: 'drop', x: 375, w: 26, label: 'Marktplatz' },
      { type: 'drop', x: 780, w: 34, label: 'Mühle' },
      { type: 'finish', x: 980, w: 70, label: 'Landewiese' },
    ],
    start: { x: 0 }, bounds: [-200, 1200], medals: [64, 82, 110], viewTop: 95,
  });

  L.push({
    id: 'fluss', title: 'Über den Fluss',
    intro: 'Den Schäfer vom Hügel holen, über den Fluss bringen, zurück zum Anleger.',
    groundTemp: 273.15 + 18, timeScale: 6,
    wind: [
      { from: 0, to: 40, speed: -2 },
      { from: 40, to: 75, speed: 1.5 },
      { from: 75, to: 140, speed: 6 },
      { from: 140, to: null, speed: -5 },
    ],
    terrain: [[-300, 0], [150, 0], [220, 30], [260, 46], [330, 48], [380, 30], [440, 4], [480, 0],
      [500, -4], [640, -4], [660, 0], [900, 0], [1000, 20], [1100, 40], [1400, 40]],
    water: [{ from: 500, to: 640, level: -2 }],
    obstacles: [
      { type: 'tree', x: 200, h: 12, onTerrain: true }, { type: 'tree', x: 395, h: 12, onTerrain: true },
      { type: 'powerline', x1: 470, x2: 690, h: 44, sag: 14 },
      { type: 'house', x: 760, w: 14, h: 9 },
      { type: 'tree', x: 950, h: 14, onTerrain: true },
    ],
    stops: [
      { type: 'pickup', kind: 'passenger', who: 'Schäfer', x: 295, w: 40, label: 'Schäfer' },
      { type: 'deliver', x: 830, w: 40, label: 'Markt' },
      { type: 'finish', x: 110, w: 60, label: 'Anleger' },
    ],
    start: { x: 0 }, bounds: [-200, 1350], medals: [100, 130, 170], viewTop: 95,
  });

  L.push({
    id: 'sturm', title: 'Sturm über der Stadt',
    intro: 'Paket vom Dach holen, in den Park werfen, Gast vom Hochhaus abholen.',
    groundTemp: 273.15 + 10, timeScale: 6,
    wind: [
      { from: 0, to: 30, speed: 2 },
      { from: 30, to: 60, speed: 0.8 },
      { from: 60, to: 110, speed: -4 },
      { from: 110, to: 180, speed: 6 },
      { from: 180, to: null, speed: 11 },
    ],
    terrain: [[-300, 0], [1600, 0]],
    obstacles: [
      { type: 'tower', x: 180, w: 14, h: 26 },
      { type: 'tower', x: 330, w: 26, h: 42 },
      { type: 'tower', x: 420, w: 14, h: 30 },
      { type: 'chimney', x: 520, w: 6, h: 70, name: 'den Fabrikschlot' },
      { type: 'tree', x: 640, h: 14 }, { type: 'tree', x: 700, h: 16 },
      { type: 'tower', x: 800, w: 16, h: 34 },
      { type: 'tower', x: 900, w: 26, h: 46 },
      { type: 'crane', x: 1040, h: 40, back: 12, reach: 34, hook: 14 },
      { type: 'tower', x: 1140, w: 14, h: 28 },
    ],
    stops: [
      { type: 'pickup', kind: 'parcel', count: 1, x: 330, w: 22, label: 'Dach-Post' },
      { type: 'drop', x: 670, w: 40, label: 'Park' },
      { type: 'pickup', kind: 'passenger', who: 'Herr Kahl', x: 900, w: 22, label: 'Herr Kahl' },
      { type: 'finish', x: 1290, w: 70, label: 'Landeplatz' },
    ],
    start: { x: 0 }, bounds: [-200, 1500], medals: [140, 190, 270], viewTop: 95,
  });

  HB.race = HB.race || {};
  HB.race.levels = L;
})(globalThis.HB = globalThis.HB || {});
