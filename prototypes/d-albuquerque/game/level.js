// Level-Daten: Albuquerque, die „Box“. Reine Daten – alles in Metern, Sekunden, m/s.
// Echte Vorlage: Am Morgen der Balloon Fiesta weht es am Boden oft nach Süden und darüber nach
// Norden. Piloten fahren tief nach Süden, steigen, fahren oben zurück und landen am Startplatz.
// In der Seitenansicht ist links = Süden, rechts = Norden.
(function (HB) {
  'use strict';
  HB.abq = HB.abq || {};
  HB.abq.level = {
    id: 'albuquerque',
    timeScale: HB.abq.tune.clock.rate,
    groundTemp: 281.15,    // 8 °C, früher Morgen
    volume: 2800, emptyMass: 340, passengers: 2,
    ...HB.abq.tune.course,

    // Windprofil im Format des Wind-Moduls (docs/handoffs/d-wind-parallax.md)
    windProfile: { layers: [
      { from: -100, to: 110, speed: -4.5 }, // bodennah: nach Süden (links)
      { from: 110, to: 165, speed: 0.4 },   // Zwischenschicht: fast still
      { from: 165, to: null, speed: 5.5 },  // oben: nach Norden (rechts)
    ] },

    // Tiefen der Landschaft sind unabhängig von der Ballonphysik.
    scene: HB.abq.tune.landscape,
  };
})(globalThis.HB = globalThis.HB || {});
