# Mängelliste

Stand `codex/balloon-opening` 9ae4acc, geprüft am 19.12.2026 mit Chromium (Playwright 1.63, headless) auf den gebauten Dateien aus `node tools/qa/build.cjs`. Reihenfolge nach Dringlichkeit. Jeder Mangel hat eine Prüfung, die ihn heute meldet. Die Zuordnung steht in `tests/qa/known-defects.json`.

| Nr. | Mangel | So nachstellen | Prüfung | Blockiert Freigabe |
| --- | --- | --- | --- | --- |
| D-001 | **Auftakt 10 endet in einer Schleife.** Nach dem Abheben führt jede Handlung zurück: »Noch einmal«, Leertaste und Klick starten dieselbe Aufnahme, R setzt zurück, Enter und → bewirken nichts, »Sonde« und »Berg« standen schon auf dem ersten Bildschirm. Die vorhandene Prüfung `docs/feel/opening/rise.test.cjs` wartet auf den Zustand `lifted` und drückt dann R. Sie wertet das Ende als Erfolg. | `node docs/feel/opening/rise.cjs X.html`, öffnen, einmal klicken, neun Sekunden warten. | `journey.test.cjs` → `opening-10.weiter-nach-abheben` | ja |
| D-002 | **Die Veröffentlichung lässt das Spiel weg.** `pages.yml` kopiert nur `index.html src styles assets`. Flug 07, Windmodul, Parallaxe und alle Auftakte fehlen auf der Website. | `.github/workflows/pages.yml`, Zeile mit `cp -r`. | `static.test.cjs` → `pages.enthaelt-flight-07`, `pages.enthaelt-opening-10` | ja |
| D-004 | **Spiel und Auftakt sind zwei Dateien ohne Übergang.** Die gebaute `Abheben-10.html` enthält weder das Spiel noch einen Verweis darauf. | Gebaute Datei nach `HB.abq.start` oder `Albuquerque-07` durchsuchen. | `static.test.cjs` → `integration.auftakt-fuehrt-ins-spiel` | ja |
| D-003 | **Die allgemeine CI führt 3 von 22 Prüfdateien aus.** 19 laufen nie automatisch. Ein Bruch in Wind, Parallaxe, Flug 07 oder im Auftakt bliebe unbemerkt. | `ci.yml` lesen. | `static.test.cjs` → `ci.alle-pruefdateien` | nein, `qa.yml` führt alle aus |
| D-005 | **Die Browserläufe aus dem Flugbuch sind nicht wiederholbar.** `docs/feel/LOG.md` verweist auf Chromium-Läufe. Die Workflows dazu (`abq-feel.yml`, `box-captures.yml`, `opening-check.yml`) wurden wieder gelöscht (Commit b884a48 »den temporären Prüflauf entfernen«). `feel.cjs`, `rise.test.cjs`, `start.test.cjs` und `check.cjs` stehen in keiner Workflow-Datei des Zweigs. | `git ls-tree -r --name-only origin/codex/balloon-opening .github/workflows` | `static.test.cjs` → `ci.browserlaeufe-im-zweig` | nein |
| D-007 | **Auftakt 10 ist mit dem Finger schlecht bedienbar.** Der Knopf »i« ist 3 × 40 px groß, »Zum Modell« 19 px hoch, die Zeile »Messziel / 33 km in 120 min« 8,6 px klein. Gemessen bei 320, 390, 844 und 820 px Breite mit Touch. | Gebaute Datei im Telefonformat öffnen, »i« antippen. | `layout.test.cjs` → `layout.opening-10.telefon*`, `.tablet` | nein |
| D-006 | **Tastenkürzel des Browsers lösen Spielhandlungen aus.** `game/app.js` prüft Strg, Alt und Cmd nicht. Strg+S (Seite speichern) wirft einen Sandsack: Ballast 3 → 2 Säcke. Dasselbe gilt für Strg+R und Strg+P. | Flug starten, Strg+S drücken. | `journey.test.cjs` → `flight-07.strg-taste-ohne-wirkung` | nein |
| D-008 | **Lehrtafeln auf schmalen Telefonen.** Bei 320 px Breite ragt die Tafelleiste beidseitig aus dem Bild, die Knöpfe I und X sind abgeschnitten, die Leiste liegt über Fig. 2. Der Ton-Knopf ist auf Touch-Geräten 23 px hoch, einen Bildpunkt unter der Grenze von 24. Die Lehrtafeln sind die einzige Fassung, die heute veröffentlicht wird. | `index.html` bei 320 × 568 öffnen. | `layout.test.cjs` → `layout.lessons.telefon*`, `.tablet` | nein |

## Offen, noch nicht bestätigt

- **Firefox: Tonquellen enden nicht.** Im GitHub-Lauf zu 0062191 wuchs die Zahl laufender Tonquellen in Firefox über 40 Neustarts von 38 auf 318, also um sieben je Neustart. In Chromium bleibt sie bei 10 → 11. Erzeugt werden in beiden Browsern gleich viele Knoten (117 → 957). Zwei Erklärungen sind möglich: Das Spiel beendet Quellen auf eine Art, die Firefox nicht als Ende meldet, oder die Tonuhr steht im Prüfbrowser ohne Ausgabegerät still, sodass nichts enden kann. Dass schon nach fünf Neustarts 38 Quellen laufen, also keine einzige endet, spricht für die zweite Erklärung. Geprüft ist das nicht, lokal gibt es nur Chromium. Der Firefox-Lauf bleibt an dieser Stelle rot, bis ein Mensch den Befund beurteilt hat.

## Geprüft und in Ordnung

- **Bildraten.** Derselbe Handflug mit festen Eingaben über 120,7 s Simulationszeit endet bei 20, 30, 60 und 144 Bildern/s am selben Ort: −135,31 bis −135,33 m, Höhe jeweils 213,85 m.
- **Neustarts.** 40 Neustarts mit Abheben und Sandsack: Listener 43 → 43, DOM-Knoten 539 → 539, Speicher 3,47 → 3,71 MiB, eine einzige Bildschleife, laufende Tonquellen 10 → 11.
- **Neustart aus jedem Abschnitt.** Esc, Esc, R führt vom Boden, aus dem Flug, der Karte, dem Hangar, der Flugwahl, einer Übung, nach der Landung, aus der Wiederholung und nach dem Abtreiben aus der Karte an den Anfang zurück.
- **Ende eines ganzen Flugs.** Die eingebaute Vorführung (Taste A) landet nach 78 s Spielzeit, die Auswertung erscheint und bietet Nochmal, Wiederholung und Neuer Wind an. Wiederholung und Neuer Wind führen weiter, L kehrt aus der Wiederholung zur Auswertung zurück. Flug 07 besteht damit genau die Regel, an der Auftakt 10 scheitert (D-001). Ein Heizstoß ohne weitere Eingabe endet nach 332 s Simulationszeit mit »weg«, auch dort erscheint die Auswertung.
- **Dieser Zweig hat kein Bild verändert.** Der GitHub-Lauf nahm 50 Ansichten aller Fassungen auf (keine unruhig) und fand alle bildpunktgleich mit 9ae4acc.
- **Flug 07 ist gegenüber `codex/box-paper-flight` unverändert.** 24 Ansichten (zwölf Momente, zwei Formate) sind bildpunktgleich. Das bestätigt die Aussage im Flugbuch, der Auftakt habe das Spiel nicht berührt.
- **Zufallsbedienung.** Lokal elf Läufe mit je 100 bis 120 Schritten auf Flug 07, Auftakt 10 und Auftakt 09, auf GitHub je zwölf Läufe mit 120 Schritten in Chromium und Firefox, alle ohne Fehler im Spiel. WebKit lief bei Redaktionsschluss noch. Das ist wenig Laufzeit und keine Stabilitätsaussage.
- **Flug 07 in sechs Fenstergrößen** von 320 × 568 bis 2560 × 1080 und sechs Zuständen: nichts abgeschnitten, verdeckt oder überlappend.

## Drei Fehlalarme meines eigenen Werkzeugs

Sie stehen hier, weil sie zeigen, was eine Prüfung falsch messen kann.

1. **Absturz mit den Tasten 5, dann 3.** `TypeError: project is not a function` in `scene.horizon`. Ursache: Mein Werkzeug übersprang Zwischenbilder, `Lessons.draw` braucht aber die Projektion, die erst `V.draw` setzt. Mit jedem Bild gezeichnet tritt der Fehler nicht auf. `prototypes/d-albuquerque/tools/feel.cjs` überspringt Bilder auf dieselbe Weise und kann denselben falschen Absturz erzeugen. Die Verkürzung brachte die Folge von 23 auf 2 Schritte.
2. **Sieben neue Listener je Neustart.** Es waren die Zähler meines Werkzeugs an den Tonquellen.
3. **70 m Abweichung zwischen den Bildraten.** Mein Werkzeug wartete nach jedem Schritt drei Bilder, also je nach Bildrate verschieden lang. Mit fester Wartezeit bleiben 0,02 m.

## Beobachtungen ohne Mangel

- **Keine Ausnahme in der Bildschleife wird abgefangen.** Ein einziger Fehler in `loop()` beendet das Spiel endgültig, weil `requestAnimationFrame` danach nicht mehr aufgerufen wird. Die Zufallsbedienung prüft das nach jedem Schritt (`schleife-tot`).
- **Der Startwert der Simulation ist zufällig und wird nirgends angezeigt.** Der eingebettete Fehlerbericht liest ihn jetzt mit, `?seed=` setzt ihn.
- **Ein Bild von Flug 07 kostet im Prüfbrowser rund 28 ms bei 960 × 540**, in Echtzeit 16,7 ms im Mittel und 33,4 ms im 95. Perzentil. Der Prüfbrowser zeichnet ohne Grafikkarte. Das ist kein Messwert für Laptops.
