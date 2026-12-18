// Gemeinsamer Zustandsvertrag (State Contract) – siehe CLAUDE.md.
// Jedes Feld hat genau EINEN Besitzer, der es schreiben darf. Alle anderen lesen nur.
(function (HB) {
  'use strict';

  /**
   * Erzeugt einen frischen Simulationszustand.
   * @param {object} overrides  wird tief hineingemischt (z. B. aus einem Szenario)
   */
  function createState(overrides) {
    const s = {
      time: 0, // s, Simulationszeit                          – Besitzer: physics

      // Einstellbare Rahmenbedingungen                       – Besitzer: ui/parameters, Szenarien (beim Laden)
      params: {
        groundTemp: 288.15, // K, Außentemperatur am Boden
        windSpeed: 0,       // m/s in 10 m Höhe (Potenzgesetz)
        windLayers: null,   // Parcours: [{from, to, speed}] in m bzw. m/s, ersetzt windSpeed
        volume: 2800,       // m³, Hüllenvolumen
        emptyMass: 350,     // kg, Hülle + Korb + Brenner + Gas
        passengers: 3,      // Anzahl Personen à HB.physics.constants.PERSON_MASS
      },

      // Dynamischer Zustand des Ballons                      – Besitzer: physics
      balloon: {
        x: 0,           // m, horizontale Position
        altitude: 0,    // m über Grund, >= 0
        vx: 0,          // m/s horizontal
        vy: 0,          // m/s vertikal, + = steigen
        innerTemp: null,// K, null = beim Start gleich Außentemperatur
        onGround: true,
        maxAltitude: 0,
      },

      // Eingaben                                             – Besitzer: ui/controls
      controls: { burner: false, vent: false, paused: false, timeScale: 1 },

      // Was die aktuelle Tafel zeigt und freischaltet          – Besitzer: main (aus der Tafel)
      // controls: ['burner','vent'], params: ['passengers',…], figures: ['particles','lens','forces',…]
      unlocked: { controls: ['burner'], params: [], figures: [] },

      // Abgeleitete Größen, jeden Schritt neu berechnet       – Besitzer: physics
      derived: {},

      // Ereignisse dieses Frames ({type, time, ...})         – physics schreibt, main leert
      events: [],

      // Parcours (nur in Tafeln mit mode: 'course')            – Besitzer: src/courses/play.js
      course: null,        // { def, crashed, crashReason, won, bestX }

      lesson: null,        // aktive Tafel (src/lessons/)       – Besitzer: main
      lessonState: {},     // Fortschritt in dieser Tafel: task, progress (0–1), done, … – Besitzer: die Tafel
    };
    deepMerge(s, overrides || {});
    if (s.balloon.innerTemp == null) s.balloon.innerTemp = s.params.groundTemp;
    s.balloon.onGround = s.balloon.altitude <= 0;
    s.balloon.maxAltitude = s.balloon.altitude;
    return s;
  }

  function deepMerge(target, src) {
    for (const k of Object.keys(src)) {
      const v = src[k];
      if (v && typeof v === 'object' && !Array.isArray(v) && target[k] && typeof target[k] === 'object') {
        deepMerge(target[k], v);
      } else {
        target[k] = v;
      }
    }
    return target;
  }

  HB.state = { createState, deepMerge };
})(globalThis.HB = globalThis.HB || {});
