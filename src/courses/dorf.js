// Parcours "Über das Dorf". Alle Maße in Metern, x = Strecke ab Start, h = Höhe über dem Talboden.
HB.courses.register({
  id: 'dorf',
  title: 'Über das Dorf',
  length: 1420,
  groundTemp: 273.15 + 12,

  // Windschichten: die einzige Möglichkeit, seitlich zu steuern. Man wählt die Höhe, der Wind wählt die Richtung.
  wind: [
    { from: 0, to: 30, speed: 1 },
    { from: 30, to: 110, speed: 4 },
    { from: 110, to: 180, speed: -2.5 },
    { from: 180, to: null, speed: 7 },
  ],

  // Bodenprofil als Stützpunkte [x, h]; dazwischen linear
  terrain: [
    [-200, 0], [170, 0], [230, 14], [290, 38], [330, 44], [380, 26], [430, 4], [460, 0],
    [870, 0], [880, -6], [1040, -6], [1050, 0], [1480, 0], [1560, 30], [1700, 60],
  ],

  // Wasser (nur Darstellung)
  water: [{ from: 880, to: 1040, level: -2 }],

  // Hindernisse: type bestimmt Zeichnung und Kollisionsform
  obstacles: [
    { type: 'tree', x: 95, h: 14 }, { type: 'tree', x: 112, h: 17 }, { type: 'tree', x: 128, h: 12 },
    { type: 'tree', x: 300, h: 12, onTerrain: true }, { type: 'tree', x: 318, h: 15, onTerrain: true },
    { type: 'house', x: 485, w: 14, h: 9 },
    { type: 'chimney', x: 520, w: 4, h: 24 },
    { type: 'house', x: 548, w: 16, h: 11 },
    { type: 'chimney', x: 588, w: 4, h: 28 },
    { type: 'house', x: 612, w: 12, h: 9 },
    { type: 'church', x: 650, w: 14, h: 16, spire: 50 },
    { type: 'house', x: 690, w: 14, h: 10 },
    { type: 'powerline', x1: 760, x2: 850, h: 32, sag: 7 },
    { type: 'viaduct', x1: 885, x2: 1035, deck: 46, thickness: 7, piers: [885, 960, 1035], pierW: 9, piersBehind: true },
    { type: 'tree', x: 1062, h: 19 }, { type: 'tree', x: 1076, h: 22 }, { type: 'tree', x: 1090, h: 18 },
    { type: 'tree', x: 1104, h: 21 },
  ],

  start: { x: 0 },
  goal: { from: 1210, to: 1360, maxSpeed: 1.5 },
  timeScale: 5,
  medals: [440, 540, 680],
  demo: [[1115, 80], [9999, -1]],

  // Hintergrund mit Parallaxe (0 = steht still, 1 = bewegt sich mit dem Vordergrund)
  backdrop: [
    { kind: 'mountains', parallax: 0.12, height: 160, seed: 3 },
    { kind: 'skyline', parallax: 0.3, height: 40, seed: 7 },
    { kind: 'hills', parallax: 0.55, height: 30, seed: 11 },
  ],
});
