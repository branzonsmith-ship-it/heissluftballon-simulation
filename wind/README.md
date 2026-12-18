# wind/ – Windfeld für die Seitenansicht

Reine Funktionen, kein DOM, keine Abhängigkeiten. Läuft im Browser (ES-Modul) und in Node.

```js
import { createWindField } from './wind/index.js';
import { loadProfile } from './wind/profiles.js';

const field = createWindField(await loadProfile('albuquerque'));
const t = 7 * 3600;                       // 7 Uhr Ortszeit, in Sekunden seit Mitternacht
const { u, w } = field.wind(-200, 60, t); // x = −200 m, 60 m über dem Startplatz
balloon.x += u * dt;                      // u: m/s entlang +x (im Bild nach rechts)
balloon.h += w * dt;                      // w: m/s nach oben (Thermik +, Fallwind −)
for (const l of field.layers(t)) console.log(l.from, l.to, l.speed); // passt zu windLayers im Spiel
```

## API

| Aufruf | Ergebnis |
|---|---|
| `createWindField(profile)` | `{ wind, layers, terrainAt, profile }`; wirft bei ungültigem Profil |
| `wind(x, h, t)` | `{u, w}` in m/s. `x`, `h` in m, `t` in s seit Mitternacht (läuft über 24 h um) |
| `layers(t, x = 0)` | `[{id, label, from, to, speed, dir, gust, followTerrain, slopeFlow}]`, `speed` mit Vorzeichen entlang +x, `to: null` = nach oben offen |
| `terrainAt(x)` | Geländehöhe in m (0 ohne Gelände) |
| `loadProfile(id)` (`profiles.js`) | lädt `profiles/<id>.json`: `albuquerque`, `coast`, `cappadocia` |
| `importProfile({lat, lon, date, axisDeg, fallback})` (`importer.js`) | echtes Profil von Open-Meteo; ohne Netz kommt `fallback` zurück, markiert mit `fallback: true` |
| `convertOpenMeteo(json, opts)`, `buildOpenMeteoUrl(…)` | die reinen Bausteine des Importers |

Gleiches Profil, gleicher `seed`, gleiche Eingabe → gleiche Ausgabe. Es gibt keinen inneren Zustand.

## Profilformat

```jsonc
{
  "id": "albuquerque", "seed": 1783,
  "axisDeg": 0,          // Kompassrichtung, in die +x zeigt (0 = Norden, 90 = Osten)
  "t0": 7,               // Standard-Stunde, wenn t fehlt
  "blend": 30,           // m, weicher Übergang zwischen zwei Schichten
  "layers": [{
    "id": "drainage", "from": -100, "to": 110,   // Höhenband in m; letzte Schicht "to": null
    "dir": 0, "speed": 4.5,                      // Wind AUS dieser Richtung (Grad), Betrag in m/s
    "gust": 0.3,                                 // Böen-Ausschlag in m/s
    "keys": [{ "t": 8, "speed": 4.5 }, { "t": 13, "speed": -2, "gust": 1.6 }], // Tagesgang, Stunde 0–24, linear, über Mitternacht
    "followTerrain": true,                       // Höhen gelten über dem Gelände statt über dem Startplatz
    "slopeFlow": true,                           // Wind folgt dem Hang: speed > 0 talwärts, < 0 hangauf
    "extent": { "x1": 300, "fade": 500 }         // Schicht gilt nur bis x1 (auch als Tagesgang: "x1" in keys)
  }],
  "vertical": [{ "x": 520, "radius": 150, "top": 700, "inflow": 0.5, "keys": [{ "t": 13, "w": 3.2 }] }], // Thermik / Fallwind / Front
  "terrain": [[-2000, 0], [40, 85]],             // optionale Geländelinie
  "fog": { "keys": [{ "t": 6, "base": 0, "top": 190, "density": 0.95 }] } // nur Daten für die Kulisse, der Wind nutzt sie nicht
}
```

## Die drei Orte

- **Albuquerque** – die Box: morgens unten nach Süden (−x), oben nach Norden (+x), dazwischen fast still. Ab Mittag Thermik, die Box löst sich auf.
- **Küste** – morgens still mit schwachem Landwind; nachmittags Seewind, der nur ein Stück ins Land reicht, Hebung an der Front, Rückstrom in der Höhe.
- **Kappadokien** – vor Sonnenaufgang fließt Kaltluft von beiden Hängen ins Tal (links nach rechts, rechts nach links); nachmittags kehrt sich das um.

## Tests

`node --test wind/test/*.test.js` (Node ≥ 20). Der Importer wird mit einer nachgebauten Antwort getestet (`test/fixture-open-meteo.js`).
**Noch nicht gegen die echte Open-Meteo-API gelaufen** – die Entwicklungsumgebung hatte keinen Zugriff. Feldnamen und Adresse
(`historical-forecast-api.open-meteo.com/v1/forecast`, `wind_speed_850hPa` usw.) bitte einmal mit Netz prüfen: im Sandkasten unter
„Echte Winddaten“ auf „laden“.
