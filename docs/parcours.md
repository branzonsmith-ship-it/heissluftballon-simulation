# Parcours: Format und Weg zu echten Orten

Ein Parcours ist **reine Daten** in `src/courses/<id>.js` (`HB.courses.register({...})`). Spiel-Logik
(`src/courses/play.js`), Zeichnung (`src/render/course.js`) und Cockpit (`src/render/cockpit.js`) lesen
nur diese Daten. Ein neuer Ort braucht also keinen neuen Code, nur eine neue Datei.

## Felder

| Feld | Bedeutung | Einheit |
|---|---|---|
| `id`, `title`, `length` | Name und Streckenlänge (für die Streckenkarte) | m |
| `groundTemp` | Außentemperatur am Boden | K |
| `wind` | Windschichten `[{from, to, speed}]`, `to: null` = nach oben offen; `speed` > 0 nach rechts | m, m/s |
| `terrain` | Bodenprofil `[[x, h], …]`, linear verbunden, h über Talboden | m |
| `water` | `[{from, to, level}]` – Landen dort ist ein Fehlschlag | m |
| `obstacles` | Liste, siehe unten | m |
| `start`, `goal` | `{x}` und `{from, to, maxSpeed}` (Landefeld, höchste Sinkrate) | m, m/s |
| `backdrop` | Hintergrundebenen `[{kind, parallax, height, seed, heights?}]` | – |

Hindernistypen: `tree {x, h, onTerrain?}`, `house {x, w, h}`, `chimney {x, w, h}`,
`church {x, w, h, spire}`, `powerline {x1, x2, h, sag}`, `viaduct {x1, x2, deck, thickness, piers[], pierW}`.
Neue Typen: Kollisionsform in `play.js → shapes()`, Zeichnung in `course.js → obstacle()`.

`backdrop.kind`: `mountains`, `hills` (aus `seed` erzeugt) oder `skyline`. Bei `skyline` kann `heights`
eine Liste echter Gebäudehöhen in m sein (eine pro 14-px-Spalte); ohne `heights` wird zufällig erzeugt.

## Geplant: echte Orte importieren
Idee für ein kleines Werkzeug `tools/import-ort.js` (Node, läuft einmal, schreibt eine Parcours-Datei):
1. **Strecke wählen**: Start- und Zielpunkt, daraus eine Linie (Schnitt durch die Landschaft).
2. **Bodenprofil** entlang der Linie aus einem Höhenmodell (z. B. Copernicus DEM, SRTM, Open-Elevation)
   → `terrain`, relativ zum tiefsten Punkt.
3. **Gebäude und Masten** im Korridor ±20 m aus OpenStreetMap (Overpass: `building` mit `height` oder
   `building:levels` × 3 m, `power=line`, `man_made=chimney`, `bridge=yes`) → `obstacles`.
4. **Skyline** dahinter: Gebäudehöhen im Korridor 200–2000 m → `backdrop` mit `kind: 'skyline', heights`.
5. **Wind** realistisch aus Wetterdaten (z. B. Open-Meteo, Windprofil nach Höhe) → `wind`.

Lizenzen beachten: OSM-Daten stehen unter ODbL (Quellenangabe im Spiel nötig), Höhenmodelle je nach Quelle.
