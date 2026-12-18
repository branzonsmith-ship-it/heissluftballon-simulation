// Physikalische Konstanten und Modellparameter. Begründungen: docs/physik.md
(function (HB) {
  'use strict';
  HB.physics = HB.physics || {};
  HB.physics.constants = {
    G: 9.81,              // m/s²
    R_AIR: 287.05,        // J/(kg·K), spezifische Gaskonstante trockener Luft
    P0: 101325,           // Pa, Luftdruck am Boden
    LAPSE: 0.0065,        // K/m, Temperaturabnahme mit der Höhe (Standardatmosphäre)
    CP_AIR: 1005,         // J/(kg·K)

    BURNER_POWER: 3.0e6,  // W, effektive Heizleistung eines Hauptbrenners (~3,2–3,5 MW nominal × ~80–85 % Wirkungsgrad; Doppelbrenner voll ~6–7 MW)
    ENVELOPE_LOSS: 0.0019,// 1/s, Wärmeverlust durch die Hülle (Newton'sche Abkühlung: ~325 kW bzw. ~10,8 % Tastverhältnis bei 3 Pers.)
    VENT_LOSS: 0.015,     // 1/s, zusätzlicher Verlust bei offenem Parachute-Ventil (Auftriebsausstrom ~42 m³/s; Sinkrate bis ~5,6 m/s)
    MAX_INNER_TEMP: 393.15, // K (120 °C), Grenze des Hüllenstoffs (EASA TCDS / FAA 250 °F)

    CD_VERTICAL: 0.5,     // Widerstandsbeiwert vertikal (Tropfen-/Kugelform, Lladó-Gambín 2016: 0,4–0,5; Werte 0,6–0,7 würden Parcours-Goldzeit in wiese.js knapp überschreiten)
    CD_HORIZONTAL: 0.4,
    ADDED_MASS: 0.5,      // mitbeschleunigte Außenluft (Anteil am verdrängten Volumen)

    PERSON_MASS: 80,      // kg

    WIND_REF_HEIGHT: 10,  // m
    WIND_EXPONENT: 0.14,  // Potenzgesetz für das Windprofil
  };
})(globalThis.HB = globalThis.HB || {});
