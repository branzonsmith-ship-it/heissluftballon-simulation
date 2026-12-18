# Prototyp D – Albuquerque: die Box

Ein Level, Spielgefühl zuerst. Echte Vorlage: Morgens bei der Balloon Fiesta weht es am Boden nach Süden und
darüber nach Norden. Wer das liest, fährt eine Schleife und landet, wo er gestartet ist.

**Ablauf:** Erkunden (30 s): Pilotballone steigen lassen; was sie zeigen, füllt die **Windleiter** (links), die im Flug
die einzige Windanzeige ist → Fahren mit Brenner, Ventil und drei Sandsäcken → Ergebnis mit der gefahrenen Strecke.

**Aufgaben:** Marker aufs Kreuz, Autoschlüssel vom Pfahl schnappen, zurück auf die Wiese.

## Starten

- `index.html` doppelklicken (lädt `../../src/` für die Physik). Keine Abhängigkeiten.
- Tasten: Leertaste halten = Brenner, ↓ halten = Ventil, S = Sandsack, M = Marker, P = Pilotballon, R = neu, A = Vorführung.
- Lösbarkeit: `node prototypes/d-albuquerque/test/sim.test.js` (Autopilot schafft alle drei Aufgaben).
- Eine Datei für Vorschau-Links: `node prototypes/d-albuquerque/tools/bundle.js` → `dist/d-albuquerque.html`.
- Screenshots: `node prototypes/d-albuquerque/tools/shots.js /tmp/shots`.

## Aufbau

| Datei | Inhalt |
|---|---|
| `game/level.js` | Level als Daten: Windprofil, Ziele, Hindernisse, Kulisse |
| `game/wind.js` | Platzhalter mit der Schnittstelle aus `docs/handoffs/d-wind-parallax.md`: `createWindField(profile).wind(x, h, t)` |
| `game/scene.js` | Platzhalter mit derselben Schnittstelle: `createScene(canvas, sceneJSON)` → `setCamera`, `update`, `draw` (+ `drawFront`) |
| `game/sim.js` | Spiellogik ohne DOM; Physik kommt unverändert aus `src/physics` (Wind am Ballonort wird als eine Schicht übergeben) |
| `game/autopilot.js` | Beweis der Lösbarkeit, zugleich Vorführung |
| `game/view.js`, `paper.js`, `hud.js` | Papiercollage-Darstellung: Schnittrand, Schlagschatten, Rasterpunkte |
| `game/audio.js`, `app.js` | Klang (WebAudio) und Verdrahtung |

Zeit läuft 8× schneller als echt; die Physik selbst bleibt dieselbe. Der Ballon wird 1,35× größer gezeichnet,
Kollisionen nutzen die echte Größe.

## Echte Module aus Handoff D

`game/modules.mjs` lädt `wind/` und `parallax/` (Repo-Wurzel) samt Albuquerque-Kulisse und Bildplatten aus `sandbox/` und
ersetzt damit die Platzhalter `wind.js` und `scene.js`. Das braucht einen Server (`python3 -m http.server` in der Repo-Wurzel,
dann `/prototypes/d-albuquerque/`). Per Doppelklick (file://) laden keine ES-Module – dann laufen die Platzhalter, das Spiel geht trotzdem.

- Vorschau als Ordner: `node prototypes/d-albuquerque/tools/site.js` → `dist/site/`
- Mit echtem Wind (Böen, Tagesgang) lösbar: `node prototypes/d-albuquerque/test/realwind.test.mjs`
