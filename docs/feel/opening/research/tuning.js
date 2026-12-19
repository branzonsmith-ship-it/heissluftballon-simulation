// Forschungsumgebung Flugdynamik · alle Stellschrauben. SI-Einheiten: m, s, kg, K, m/s.
// „Modellzeit“ ist die Zeit des Physikmodells. „real“ steht dabei, wenn Sekunden am Bildschirm gemeint sind.
// Umrechnung: Modellzeit = reale Zeit · timeScale (Flug 07 spielt mit 8,5, der Auftakt 09/10 mit 3).
//
// Zeitkonvention: Schritt i geht von t_i = i·dt nach t_(i+1). Die Steuerbits mask[i] gelten während
// Schritt i. Der Wind wird am Schrittanfang bei (x_i, h_i, t0 + t_i) gelesen. Zustände sind am Schrittanfang notiert.
(function () {
  'use strict';
  const S = {
    dt: 1 / 60, // s Modellzeit, wie src/main.js und Flug 07

    // Ausgangsballon: Zahlen aus prototypes/d-albuquerque/game/level.js (nur gelesen)
    base: {
      groundTemp: 281.15, // K, 8 °C
      volume: 2800,       // m³
      mass: 500,          // kg ohne Ballast (340 kg leer + 2 Personen)
      ballast: { count: 3, kg: 15 },
      fuel: Infinity,     // s Brennerzeit
      horizon: 300,       // s Modellzeit
      timeScale: 8.5,     // Modellsekunden je realer Sekunde
      start: { x: 0, agl: 60, vy: 0, dT: 0, vx: null, T: null }, // dT: K über der Schwebetemperatur
    },
    wind: {
      blend: 20, t0: 7.2 * 3600, // t0: s seit Mitternacht, wie wind/ es erwartet
      box: { layers: [{ from: -100, to: 110, speed: -4.5 }, { from: 110, to: 165, speed: 0.4 }, { from: 165, to: null, speed: 5.5 }] },
      calm: { layers: [{ from: -100, to: null, speed: 0 }] },
    },
    soft: 2.5, // m/s, weiches Aufsetzen wie in Flug 07
    firm: 4,   // m/s, hartes, aber noch gültiges Aufsetzen (darüber Bruch)
    pilot: { lambda: 0.1, landLead: 6, vLand: 1.2, vUp: 2.5, vDown: 3, aMax: 0.06, ventAt: 0.03 }, // Reglermodell: 1/s, s, m/s, m/s²

    tables: { vy: [-8, 8, 0.5], dT: [-24, 24, 2], refAgl: 120, maxTime: 240 }, // Vorgriffstabellen
    bounds: { sampleEvery: 30, windStep: 2 },
    search: { limit: 4000, refine: 3 },
    counterfactual: { steps: [0.1, 0.2, 0.4, 0.8, 1.2, 1.6, 2.4, 3.2, 4.8, 6.4, 9.6, 12.8, 19.2, 25.6], diverge: 0.5 },

    // Spielermodelle. Zeiten in REALEN Sekunden. Annahmen aus üblichen Reaktionszeitspannen,
    // nicht aus Spieltests gemessen (siehe DIARY.md, Grenzen).
    players: {
      novice:  { delay: 0.45, attention: 0.50, minPulse: 0.35, timing: 0.30, duration: 0.25, belief: 0.5, noiseV: 0.5, margin: 2 },
      regular: { delay: 0.30, attention: 0.30, minPulse: 0.20, timing: 0.18, duration: 0.15, belief: 0.8, noiseV: 0.25, margin: 4 },
      expert:  { delay: 0.22, attention: 0.15, minPulse: 0.10, timing: 0.08, duration: 0.08, belief: 1.0, noiseV: 0.1, margin: 3 },
      ideal:   { delay: 0, attention: 0, minPulse: 0, timing: 0, duration: 0, belief: 1.0, noiseV: 0, margin: 0.3 },
    },
    scales: [1, 3, 8.5], // untersuchte Zeitraffer
  };
  globalThis.ResearchSettings = S;
  if (typeof module !== 'undefined') module.exports = S;
})();
