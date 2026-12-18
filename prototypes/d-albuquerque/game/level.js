// Level-Daten: Albuquerque, die „Box“. Reine Daten – alles in Metern, Sekunden, m/s.
// Echte Vorlage: Am Morgen der Balloon Fiesta weht es am Boden oft nach Süden und darüber nach
// Norden. Piloten fahren tief nach Süden, steigen, fahren oben zurück und landen am Startplatz.
// In der Seitenansicht ist links = Süden, rechts = Norden.
(function (HB) {
  'use strict';
  HB.abq = HB.abq || {};
  HB.abq.level = {
    id: 'albuquerque',
    title: 'Albuquerque',
    subtitle: 'Die Box',
    timeScale: 8,          // Spielzeit läuft 8× schneller als echt (Physik bleibt dieselbe)
    scoutSeconds: 30,      // echte Sekunden zum Erkunden

    groundTemp: 281.15,    // 8 °C, früher Morgen
    volume: 2800, emptyMass: 340, passengers: 2,
    sandbags: 3, sandbagKg: 15,

    // Windprofil im Format des Wind-Moduls (docs/handoffs/d-wind-parallax.md)
    windProfile: { layers: [
      { from: -100, to: 110, speed: -4.5 }, // bodennah: nach Süden (links)
      { from: 110, to: 165, speed: 0.4 },   // Zwischenschicht: fast still
      { from: 165, to: null, speed: 5.5 },  // oben: nach Norden (rechts)
    ] },

    field: { x0: -75, x1: 75 },           // Fiesta-Wiese: Start und Ziel
    target: { x: -470, r: 16 },           // Kreuz für den Marker
    pole: { x: 200, h: 9 },               // Pfahl mit Autoschlüssel
    river: { x0: -1000, x1: -860 },       // Rio Grande
    lines: [{ x0: 470, x1: 610, h: 15 }], // Stromleitung
    world: { x0: -1180, x1: 1000 },       // dahinter: Fluss-Wald bzw. Sandia-Berge
    plane: { alt: 330, every: 70 },       // Kleinflugzeug, Spielzeit-Sekunden zwischen Überflügen
    chimneys: [-640, -320, -210, 120, 300, 620],

    // Kulisse im Format des Parallaxe-Moduls (docs/handoffs/d-wind-parallax.md). depth = Parallaxe-Faktor.
    scene: { layers: [
      { shape: 'sky', depth: 0, colors: ['#8fb8d8', '#f3c9a3', '#f7e3c3'] },
      { shape: 'sun', depth: 0.05, x: 900, h: 260, r: 46, color: '#ffd27a' },
      { shape: 'clouds', depth: 0.15, color: '#fffaf0', drift: 5, seed: 11 },
      { shape: 'ridge', depth: 0.1, color: '#d3aabb', seed: 21, base: 420, peak: 260, peakX: 300, peakW: 900, rough: 120 },   // Sandia Mountains
      { shape: 'ridge', depth: 0.2, color: '#c08ea3', seed: 22, base: 190, peak: 150, peakX: -200, peakW: 700, rough: 80 },
      { shape: 'mesas', depth: 0.35, color: '#d4a38a', seed: 31 },
      { shape: 'town', depth: 0.5, color: '#e3bf9a', seed: 41 },
      { shape: 'trees', depth: 0.85, color: '#6f8f3e', color2: '#8aa04a', seed: 51, x0: -1250, x1: 1100, denseBelow: -700 }, // Pappeln am Rio Grande
      { shape: 'scrub', depth: 1.6, color: '#4e7d3a', color2: '#a3a85a', ground: '#c9a36b', seed: 61 },
    ] },
  };
})(globalThis.HB = globalThis.HB || {});
