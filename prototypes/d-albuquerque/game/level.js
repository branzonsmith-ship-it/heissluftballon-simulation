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

    winds: [
      { from: -100, to: 110, speed: -4.5 }, // bodennah: nach Süden (links)
      { from: 110, to: 165, speed: 0.4 },   // Zwischenschicht: fast still
      { from: 165, to: null, speed: 5.5 },  // oben: nach Norden (rechts)
    ],

    field: { x0: -75, x1: 75 },           // Fiesta-Wiese: Start und Ziel
    target: { x: -470, r: 16 },           // Kreuz für den Marker
    pole: { x: 200, h: 9 },               // Pfahl mit Autoschlüssel
    river: { x0: -1000, x1: -860 },       // Rio Grande
    lines: [{ x0: 470, x1: 610, h: 15 }], // Stromleitung
    world: { x0: -1180, x1: 1000 },       // dahinter: Fluss-Wald bzw. Sandia-Berge
    plane: { alt: 330, every: 70 },       // Kleinflugzeug, Spielzeit-Sekunden zwischen Überflügen
    chimneys: [-640, -320, -210, 120, 300, 620],
  };
})(globalThis.HB = globalThis.HB || {});
