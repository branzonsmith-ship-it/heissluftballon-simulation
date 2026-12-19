// Thermodynamik feuchter Luft und Höhenmaße. Reine Funktionen, SI-Einheiten.
// Quellen: U.S. Standard Atmosphere 1976 (R*, M0, g0); Bolton (1980), Mon. Wea. Rev. 108, 1046–1053, Gl. 10;
// Mahoney (2001), "A Discussion of Various Measures of Altitude" (JPL) für Radius und Schwere nach Breite (WGS84).
export const G0 = 9.80665;            // m/s², definiert den geopotentiellen Meter
export const RD = 8314.32 / 28.9644;  // J/(kg·K), trockene Luft (wie ../column.js)
export const RV = 461.5;              // J/(kg·K), Wasserdampf
export const EPS = RD / RV;           // ≈ 0,622
export const CP = 1004.7;             // J/(kg·K), trockene Luft bei konstantem Druck
export const KAPPA = RD / CP;
export const P_REF = 100000;          // Pa, Bezugsdruck der potentiellen Temperatur
const RAD = Math.PI / 180;

/** Normalschwere auf dem WGS84-Ellipsoid (Somigliana), m/s². */
export function gravity(latDeg) {
  const s2 = Math.sin(latDeg * RAD) ** 2;
  return 9.7803253359 * (1 + 0.00193185265241 * s2) / Math.sqrt(1 - 0.00669437999013 * s2);
}
/** Effektiver Erdradius für die Umrechnung Geopotential ↔ Geometrie, m (Mahoney 2001). */
export function effectiveRadius(latDeg) {
  const s2 = Math.sin(latDeg * RAD) ** 2;
  return 6378137 / (1.006803 - 0.006706 * s2);
}
/** Geometrische Höhe über dem Ellipsoid-nahen Meeresspiegel aus geopotentieller Höhe. */
export function geometricFromGeopotential(H, latDeg) {
  const R = effectiveRadius(latDeg), k = gravity(latDeg) / G0;
  return (R * H) / (k * R - H);
}
export function geopotentialFromGeometric(z, latDeg) {
  const R = effectiveRadius(latDeg), k = gravity(latDeg) / G0;
  return (k * R * z) / (R + z);
}
/** Sättigungsdampfdruck über Wasser in Pa, T in K. Bolton (1980), gültig etwa −35…35 °C. */
export function saturationVapourPressure(T) {
  const c = T - 273.15;
  return 611.2 * Math.exp((17.67 * c) / (c + 243.5));
}
export function specificHumidityFromDewpoint(Td, p) {
  const e = saturationVapourPressure(Td);
  return (EPS * e) / (p - (1 - EPS) * e);
}
export function dewpointFromSpecificHumidity(q, p) {
  const e = (q * p) / (EPS + (1 - EPS) * q);
  const l = Math.log(e / 611.2);
  return (243.5 * l) / (17.67 - l) + 273.15;
}
/** Virtuelle Temperatur: die Temperatur trockener Luft gleicher Dichte. */
export function virtualTemperature(T, q = 0) { return T * (1 + (1 / EPS - 1) * q); }
export function density(p, T, q = 0) { return p / (RD * virtualTemperature(T, q)); }
export function potentialTemperature(T, p) { return T * Math.pow(P_REF / p, KAPPA); }
/** Schichtdicke in geopotentiellen Metern zwischen zwei Drücken bei mittlerer virtueller Temperatur. */
export function hypsometricThickness(pLow, pHigh, TvMean) { return (RD * TvMean / G0) * Math.log(pLow / pHigh); }
/** Wind aus Ost- und Nordkomponente: Betrag und meteorologische Richtung ("weht aus"), Grad. */
export function windFromComponents(u, v) {
  const speed = Math.hypot(u, v);
  const dirFrom = speed < 1e-9 ? null : ((Math.atan2(-u, -v) / RAD) + 360) % 360;
  return { speed, dirFrom };
}
export function componentsFromWind(speed, dirFromDeg) {
  return { u: -speed * Math.sin(dirFromDeg * RAD), v: -speed * Math.cos(dirFromDeg * RAD) };
}
/** Anteil des Windvektors entlang der Bildachse (+x zeigt in Kompassrichtung axisDeg) und quer dazu. */
export function alongAxis(u, v, axisDeg) {
  const s = Math.sin(axisDeg * RAD), c = Math.cos(axisDeg * RAD);
  return { along: u * s + v * c, cross: u * c - v * s };
}
