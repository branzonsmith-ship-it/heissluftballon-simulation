// Nachgebaute Open-Meteo-Antwort (gleiche Feldnamen wie die echte API), damit der Importer ohne Netz testbar ist.
// Albuquerque, ein Fiesta-Morgen: unten Nordwind, oben Südwind.
export function makeFixture() {
  const time = Array.from({ length: 24 }, (_, h) => `2025-10-05T${String(h).padStart(2, '0')}:00`);
  const fill = (fn) => time.map((_, h) => Math.round(fn(h) * 10) / 10);
  const hourly = { time };
  const low = (h) => (h < 10 ? 4 : 2), lowDir = (h) => (h < 10 ? 10 : 200);
  for (const z of [10, 80, 120, 180]) { hourly[`wind_speed_${z}m`] = fill((h) => low(h) + z / 200); hourly[`wind_direction_${z}m`] = fill(lowDir); }
  const levels = { 1000: 110, 975: 330, 950: 560, 925: 790, 900: 1020, 850: 1500, 800: 2010, 700: 3120 }; // Geopotential in m ü. NN
  for (const [p, z] of Object.entries(levels)) {
    hourly[`geopotential_height_${p}hPa`] = fill(() => z);
    hourly[`wind_speed_${p}hPa`] = fill(() => 6 + (z - 1500) / 800);
    hourly[`wind_direction_${p}hPa`] = fill(() => 185);
  }
  return { latitude: 35.2, longitude: -106.6, elevation: 1510, timezone: 'America/Denver', hourly };
}
