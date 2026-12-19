# Mängelliste

Stand `codex/balloon-opening` 9ae4acc, geprüft am 19.12.2026 mit Chromium (Playwright, headless) auf den gebauten Dateien aus `node tools/qa/build.cjs`. Reihenfolge nach Dringlichkeit. Jeder Mangel hat eine Prüfung, die ihn heute meldet. Die Zuordnung steht in `tests/qa/known-defects.json`.

| Nr. | Mangel | So nachstellen | Prüfung | Blockiert Freigabe |
| --- | --- | --- | --- | --- |
| D-001 | **Auftakt 10 endet in einer Schleife.** Nach dem Abheben bietet die Seite nur »Noch einmal« und die beiden Nebenstudien an, die schon auf dem ersten Bildschirm standen. Keine Handlung führt weiter. Die vorhandene Prüfung `docs/feel/opening/rise.test.cjs` wartet auf den Zustand `lifted` und drückt dann R. Sie nimmt das Ende also als Erfolg. | `node docs/feel/opening/rise.cjs X.html`, öffnen, einmal klicken, neun Sekunden warten. | `journey.test.cjs` → `opening-10.weiter-nach-abheben` | ja |
| D-002 | **Die Veröffentlichung lässt das Spiel weg.** `pages.yml` kopiert nur `index.html src styles assets`. Flug 07, Windmodul, Parallaxe und alle Auftakte fehlen auf der Website. | `.github/workflows/pages.yml`, Zeile mit `cp -r`. | `static.test.cjs` → `pages.enthaelt-flight-07`, `pages.enthaelt-opening-10` | ja |
| D-004 | **Spiel und Auftakt sind zwei Dateien ohne Übergang.** Die gebaute `Abheben-10.html` enthält weder das Spiel noch einen Verweis darauf. | Gebaute Datei nach `HB.abq.start` oder `Albuquerque-07` durchsuchen. | `static.test.cjs` → `integration.auftakt-fuehrt-ins-spiel` | ja |
| D-003 | **Die allgemeine CI führt 3 von 22 Prüfdateien aus.** Alle 22 bestehen lokal, 19 laufen aber nie automatisch. Ein Bruch in Wind, Parallaxe, Flug 07 oder im Auftakt bliebe unbemerkt. | `ci.yml` lesen. | `static.test.cjs` → `ci.alle-pruefdateien` | nein, behoben durch `qa.yml` |
| D-005 | **Die Browserläufe aus dem Flugbuch sind nicht wiederholbar.** `docs/feel/LOG.md` verweist auf Chromium-Läufe. Die Workflows dazu (`abq-feel.yml`, `box-captures.yml`, `opening-check.yml`) wurden wieder gelöscht (Commit b884a48 »den temporären Prüflauf entfernen«). `feel.cjs`, `rise.test.cjs`, `start.test.cjs` und `check.cjs` stehen in keiner Workflow-Datei des Zweigs. | `git ls-tree -r --name-only origin/codex/balloon-opening .github/workflows` | `static.test.cjs` → `ci.browserlaeufe-im-zweig` | nein, `qa.yml` führt `rise.test.cjs` und `start.test.cjs` wieder aus |
| D-006 | **Tastenkürzel des Browsers lösen Spielhandlungen aus.** Die Tastaturbehandlung in `game/app.js` prüft Strg, Alt und Cmd nicht. Strg+S (Seite speichern) wirft einen Sandsack, Strg+R startet neu, Strg+P lässt eine Sonde steigen. | Flug starten, Strg+S drücken, Ballastanzeige beobachten. | `journey.test.cjs` → `flight-07.strg-taste-ohne-wirkung` | nein |

## Beobachtungen ohne bestätigten Mangel

- **Zeichnen ist reihenfolgeabhängig.** `scene.horizon` wirft `TypeError: project is not a function`, wenn es vor dem ersten `scene.draw` gelesen wird. Im Spiel passiert das nicht, weil `V.draw` immer vor `Lessons.draw` läuft. Ein Prüfwerkzeug, das Zwischenbilder überspringt, löst den Absturz mit den Tasten 5, dann 3 aus. Mein eigener erster Lauf tat das. Mit jedem Bild gezeichnet tritt der Fehler nicht auf. `prototypes/d-albuquerque/tools/feel.cjs` überspringt Bilder auf dieselbe Weise und kann denselben falschen Absturz erzeugen.
- **Ein Bild von Flug 07 kostet im Prüfbrowser rund 28 ms bei 960 × 540** (Software-Zeichnen ohne Grafikkarte). Das ist kein Messwert für Laptops. Er zeigt nur, dass eine Messung auf echten Geräten fehlt.
- **Kein Fehler in der Bildschleife wird abgefangen.** Eine einzige Ausnahme in `loop()` beendet das Spiel endgültig, weil `requestAnimationFrame` danach nicht mehr aufgerufen wird. Die Zufallsbedienung prüft das nach jedem Schritt (`schleife-tot`).
- **Der Startwert der Simulation ist zufällig und wird nirgends angezeigt** (`S.create(level, Math.random()*1e9)`). Ein gemeldeter Fehler lässt sich ohne Prüfwerkzeug nicht mit demselben Zufall nachstellen.

## Was die Zufallsbedienung bisher ergab

Zwei Startwerte mit je 90 Schritten auf Flug 07 und Auftakt 10 (Laptop 60 Hz, Telefon 30 Hz). Kein bestätigter Produktfehler. Der einzige Befund war der oben beschriebene falsche Absturz. Die Verkürzung brachte ihn von 23 auf 2 Schritte, was die Ursache in Minuten sichtbar machte. Das ist zu wenig Laufzeit für eine Aussage über Stabilität. Auftakt 09 ist noch nicht durchgelaufen.
