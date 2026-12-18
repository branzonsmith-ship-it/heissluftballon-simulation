# Prototyp B · Diagramm-Cockpit

**Idee:** Die Diagramme *sind* der Steuerknüppel. Fast der ganze Bildschirm besteht aus vier großen,
live laufenden Diagrammen; draußen sieht man den Ballon nur durch ein kleines Fenster. Man fliegt,
indem man die Diagramme liest und direkt anfasst – und jongliert, weil alles gleichzeitig driftet.

Starten: `index.html` doppelklicken (lädt die gemeinsame Physik aus `../../src/`).
`index.html#alle` schaltet alle Level frei, `#alle&level=3` springt in Level 3.

| Diagramm | Was es zeigt | Wie man steuert |
|---|---|---|
| I · Wärme | Innentemperatur über Zeit, gestrichelt die Schwebe-Temperatur auf der aktuellen Höhe; rot = steigt, blau = sinkt; Vorhersage-Fächer (mit/ohne Brenner) | gedrückt halten = Brenner (oder Leertaste) |
| II · Dichte | Teilchen pro m³ außen vs. in der Hülle | Ventil-Griff nach unten ziehen (stufenlos, oder V) – ab Level 2 |
| III · Waage | was die Hülle trägt vs. Last (Personen, Sandsäcke), Steigmesser mit Bruchlandungs-Zone | Sandsack anklicken = abwerfen (oder B) – ab Level 3 |
| IV · Wind & Vorschau | Windprofil über Höhe, Hindernisse voraus, vorausberechnete Flugbahn mit/ohne Brenner | klicken = Zielhöhe; das Wärme-Diagramm zeigt dann die nötige Temperatur |

**Vorraum (Hangar):** vor jedem Level Hülle (klein/mittel/groß), Personen an Bord (mehr = mehr Punkte,
schwerer) und Sandsäcke wählen. Die Vorschau rechnet mit der echten Physik aus, bei welcher Temperatur
der Ballon schwebt und wie viel Reserve bis 120 °C bleibt.

**Level:** 1 Hecke (nur Wärme) · 2 Unter der Brücke (Ventil, Fluss) · 3 Scherwind (Rückenwind-Schicht
in der Mitte, Schichten wandern) · 4 Gewitterfront (Regen kühlt, Thermik, Fallwind, Böen) · 5 Dachlandung.

**Scheitern macht Spaß:** Absturz als Verlet-Ragdoll (Hülle fällt in sich zusammen, Seile reißen,
Passagiere fliegen mit Sprechblase), Zeitlupe, das Fenster wächst auf Vollbild, Diagramme rauschen.
Zu heiß (120 °C länger als 3 s) = Hülle brennt. Zu hart im Zielfeld = „Boing“, der Korb hüpft.

## Dateien
- `levels.js` – Level als Daten (Format `docs/parcours.md` plus Wetter, Sollzeit, Beweisflug)
- `sim.js` – Spielregeln ohne DOM (Wind-Drift, Wetter, Treffer, Landung, Wertung)
- `wreck.js` – Absturz-Physik (Verlet)
- `game.js` – Diagramme, Fenster, Eingabe, Hangar, Ton
- `test.js` – `node prototypes/b-diagram-cockpit/test.js`: ein einfacher Autopilot fliegt jedes Level, beweist Lösbarkeit

Physik und Kollisionsformen kommen unverändert aus `src/physics/` und `src/courses/play.js`.
