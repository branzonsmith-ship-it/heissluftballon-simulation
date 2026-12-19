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

    BURNER_POWER: 3.0e6,  // W, typischer Doppelbrenner ~ 3 MW
    ENVELOPE_LOSS: 0.0016,// 1/s, Wärmeverlust durch die Hülle (Newton'sche Abkühlung)
    VENT_LOSS: 0.035,     // 1/s, zusätzlicher Verlust bei offenem Parachute-Ventil
    MAX_INNER_TEMP: 393.15, // K (120 °C), Grenze des Hüllenstoffs

    CD_VERTICAL: 0.5,     // Widerstandsbeiwert Kugel-ähnlich
    CD_HORIZONTAL: 0.4,
    ADDED_MASS: 0.5,      // mitbeschleunigte Außenluft (Anteil am verdrängten Volumen)

    PERSON_MASS: 80,      // kg

    WIND_REF_HEIGHT: 10,  // m
    WIND_EXPONENT: 0.14,  // Potenzgesetz für das Windprofil
  };
})(globalThis.HB = globalThis.HB || {});
