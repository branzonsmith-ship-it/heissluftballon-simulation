// Alle einstellbaren Werte der Wetterbibliothek an einer Stelle. SI-Einheiten.
// Messwerte stehen NICHT hier, sondern mit Herkunftsnachweis unter data/.
export const WeatherSettings = {
  site: { name: 'Balloon Fiesta Park', lat: 35.196, lon: -106.597, axisDeg: 0 }, // +x zeigt nach Norden (Talachse)
  column: {
    maxWindGap: 1200,     // m, größere Lücke zwischen zwei Windniveaus gilt als fehlend
    maxTempGap: 2000,     // m
    belowGroundTolerance: 0.5, // m
  },
  surface: { z0: 0.1, lowestTrusted: 8 }, // Rauigkeitslänge (m), darunter logarithmisches Profil (modelliert)
  turbulence: {           // prozedurale Näherung, an Scherung und Schichtung der Säule gekoppelt
    enabled: true, modes: 14, lMin: 60, lMax: 1500, aspect: 4,
    cSigma: 2.4, stabB: 10, mixLength: 40, sigmaMin: 0.05, sigmaMax: 0.6,
    wallHeight: 30, decorrelation: 0.5,
  },
  layers: { step: 10, top: 1500, split: 1.2, minThickness: 40 }, // Brücke zu windLayers des Spiels
  pibal: { ascentRate: 2.5, dt: 10, sigmaPos: 8, ascentRateError: 0.15, top: 1200, window: 60 },
  box: { lowBand: [20, 150], upperBand: [200, 1200], minSpeed: 1.0 },
  flight: { horizon: 2400, climb: 2.5, sink: 2.0, landingRadius: 400 },
};
globalThis.WeatherSettings = WeatherSettings;
