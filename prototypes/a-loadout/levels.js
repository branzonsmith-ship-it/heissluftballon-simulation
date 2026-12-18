// Prototyp A – Level als Daten. Maße in m, Temperaturen in K, Wind in m/s (+ = nach rechts).
// Hindernistypen: tree{x,h}, house{x,w,h}, chimney{x,w,h}, church{x,w,h,spire}, powerline{x1,x2,h,sag},
// bridge{x1,x2,deck,thick}, tower{x,w,h}. Gelände: terrain [[x,h],…], Wasser: water [{from,to,level}].
(function (A) {
  'use strict';
  A.levels = [
    {
      id: 'wiese', title: 'Die Wiese', groundTemp: 273.15 + 14,
      hint: 'Kühl, wenig Wind. Über die Pappeln, sanft aufs gelbe Feld.',
      wind: [{ from: 0, to: 35, speed: 3 }, { from: 35, to: null, speed: 5 }],
      terrain: [[-300, 0], [2000, 0]],
      obstacles: [
        { type: 'tree', x: 70, h: 14 }, { type: 'tree', x: 82, h: 17 }, { type: 'tree', x: 94, h: 13 },
        { type: 'house', x: 190, w: 20, h: 9 },
        { type: 'powerline', x1: 270, x2: 350, h: 22, sag: 5 },
        { type: 'tree', x: 400, h: 16 }, { type: 'tree', x: 412, h: 19 },
      ],
      goal: { from: 460, to: 580 }, end: 640, par: 55, guestsForStar: 3,
    },
    {
      id: 'hitze', title: 'Hitzetag', groundTemp: 273.15 + 34,
      hint: 'Draußen 34 °C: die Luft ist schon dünn und warm. Was trägt die Hülle noch?',
      wind: [{ from: 0, to: 40, speed: 4 }, { from: 40, to: null, speed: 6 }],
      terrain: [[-300, 0], [2000, 0]],
      obstacles: [
        { type: 'tree', x: 90, h: 22 }, { type: 'tree', x: 100, h: 26 }, { type: 'tree', x: 110, h: 24 }, { type: 'tree', x: 120, h: 21 },
        { type: 'powerline', x1: 230, x2: 330, h: 34, sag: 6 },
        { type: 'chimney', x: 395, w: 6, h: 36, name: 'den Silo' },
      ],
      goal: { from: 470, to: 620 }, end: 680, par: 50, guestsForStar: 2,
    },
    {
      id: 'gegenwind', title: 'Gegenwind am See', groundTemp: 273.15 + 12,
      hint: 'Unten weht es RÜCKWÄRTS. Nur hoch oben geht es voran – und vor dem Ziel liegt ein See.',
      wind: [{ from: 0, to: 45, speed: -2.5 }, { from: 45, to: 90, speed: 2 }, { from: 90, to: null, speed: 8 }],
      terrain: [[-300, 0], [2000, 0]],
      water: [{ from: 260, to: 480, level: 0 }],
      obstacles: [
        { type: 'tree', x: 60, h: 15 }, { type: 'tree', x: 72, h: 18 },
        { type: 'house', x: 170, w: 24, h: 12 },
        { type: 'chimney', x: 520, w: 7, h: 46, name: 'den Fabrikschlot' },
      ],
      goal: { from: 560, to: 690 }, end: 760, par: 65, guestsForStar: 2,
    },
    {
      id: 'berg', title: 'Bergdorf', groundTemp: 273.15 + 4,
      hint: 'Das Gelände steigt. Kirchturm, Hang, dann landen auf der Alm.',
      wind: [{ from: 0, to: 60, speed: 4 }, { from: 60, to: null, speed: 7 }],
      terrain: [[-300, 0], [120, 0], [260, 30], [330, 34], [430, 80], [520, 95], [800, 95]],
      obstacles: [
        { type: 'house', x: 60, w: 18, h: 9 }, { type: 'church', x: 200, w: 18, h: 14, spire: 48, onTerrain: true },
        { type: 'tree', x: 350, h: 15, onTerrain: true }, { type: 'tree', x: 380, h: 18, onTerrain: true },
        { type: 'tree', x: 470, h: 16, onTerrain: true },
      ],
      goal: { from: 560, to: 700 }, end: 760, par: 55, guestsForStar: 2,
    },
    {
      id: 'bruecke', title: 'Unter der Brücke', groundTemp: 273.15 + 8,
      hint: 'Erst UNTER dem Viadukt durch, dann über die Felswand. Sandsäcke sind dein Turbo.',
      wind: [{ from: 0, to: 50, speed: 5 }, { from: 50, to: null, speed: 3 }],
      terrain: [[-300, 0], [380, 0], [400, 70], [800, 70]],
      obstacles: [
        { type: 'tree', x: 60, h: 12 },
        { type: 'bridge', x1: 150, x2: 260, deck: 42, thick: 7 },
        { type: 'tree', x: 470, h: 14, onTerrain: true },
      ],
      goal: { from: 520, to: 650 }, end: 720, par: 60, guestsForStar: 2,
    },
  ];
})(globalThis.HBA = globalThis.HBA || {});
