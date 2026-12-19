# Übergabe · QA und Freigabe

Für eine kalte Sitzung (anderes Modell oder anderes Konto). Alles Nötige steht in diesem Zweig.

**Zweig** `fable/quality-assurance`, abgezweigt von `codex/balloon-opening` 9ae4acc. Nur `tools/qa/`, `tests/qa/`, `docs/qa/` und zwei neue Workflows. Keine Spieldatei geändert. Nichts veröffentlicht, nichts nach `main` gemischt.

## Stand am 19.12.2026, 12:10 UTC

Fertig und lokal gelaufen (Chromium): Bau, vorhandene Prüfungen, statische Prüfungen, Spielwege, Zufallsbedienung im Kleinen, Bericht.
Geschrieben, aber nie gelaufen: beide Workflows auf GitHub, Firefox, WebKit, Adapter für Auftakt 09 in der Zufallsbedienung, `existing.cjs --browser` (die Browserprüfungen der Teams gegen die gestempelten Dateien).
Nicht begonnen: Bildvergleich, Leistung, Dauerlauf, Fehlerbericht, `publish.yml`.

## Befehle

```sh
node tools/qa/build.cjs --verify
node tools/qa/existing.cjs            # --browser für rise.test.cjs und start.test.cjs
node tests/qa/static.test.cjs         # erwartet: 5 bekannt, 0 neu
node tests/qa/journey.test.cjs        # erwartet: 2 bekannt (D-001, D-006), 0 neu · etwa 3 Minuten
node tests/qa/fuzz.test.cjs --seeds 2 --steps 90 --target flight-07
node tools/qa/report.cjs
```

Playwright liegt in Claude-Cloud-Sitzungen unter `/opt/node-tools`. Dort `playwright install` nicht ausführen. Lokal: `npm install --no-save playwright && npx playwright install chromium`.

## Nächste Schritte in dieser Reihenfolge

1. **Ersten Lauf von `qa.yml` auf GitHub ansehen.** Er startet bei jedem Push auf `fable/**`. Erwartung: `build` grün. `browser` in Firefox und WebKit ist ungeprüft, dort zuerst nach Fehlern des Werkzeugs suchen, dann nach Fehlern im Spiel. Die festgelegte Version `playwright@1.49` bei Bedarf anheben.
2. **Zufallsbedienung länger laufen lassen** (`--seeds 12 --steps 300`). Ein Bild kostet im Prüfbrowser rund 28 ms, 100 Schritte dauern etwa zwei Minuten. Jeden Befund zuerst mit `--replay` bestätigen. Keine Bilder überspringen (DEFECTS.md, Beobachtungen).
3. **Ganzen Flug in `journey.test.cjs` aufnehmen:** Start, Marker, Landung, Auswertung, dann dieselbe Fortsetzungsregel wie beim Auftakt (L, N, ↵ zählen). Dazu Neustart während Wiederholung und während der Auswertung.
4. **Bildraten vergleichen:** dieselbe Schrittfolge mit `hz` 20, 30, 60, 144, 240 in `play()` und Landeort sowie Flugzeit vergleichen. `play()` nimmt `hz` bereits an.
5. **Bildvergleich:** feste Kamerapunkte über `wait`-Folgen anfahren, `page.screenshot` nach `tests/qa/baselines/<ziel>/<layout>/`, Vergleich im Browser per Canvas, Vergleichsblatt als HTML mit Vorher, Nachher, Differenz. Neue Grundbilder nur mit `--approve "<Name>"` und nie in der CI.
6. **Leistung:** `open(..., {clock:false})` für Echtzeit. Bildzeiten über `requestAnimationFrame`, Speicher über CDP `Performance.getMetrics`, Listener und Tonknoten zählt `inject.js` schon (`__qa.listenerTotal`, `__qa.audio`). Budgets erst nach Messung auf einem echten Laptop festlegen.
7. **Fehlerbericht:** `tools/qa/bugreport.js` schreiben. `build.cjs` bettet die Datei automatisch in jede Fassung ein, sobald sie existiert. Inhalt: Version aus `meta[name=hb-build]`, Startwert, Fenstergröße, letzte 300 Eingaben, sichtbarer Zustand, Export als JSON-Datei. Kein Netz, kein Dateipfad, kein Name.
8. **`publish.yml`** nach ROLLBACK.md, erst nach Schnacks Zustimmung.

## Offene Entscheidungen für Schnack

- D-001 und D-004: Wie geht es nach dem Abheben weiter? Das ist eine Regiefrage, die QA entscheidet sie nicht.
- Soll `pages.yml` durch die Veröffentlichung geprüfter Kandidaten ersetzt werden?
- Soll `qa.yml` für Pull Requests verpflichtend werden (Branch-Schutz)? Das kann nur der Inhaber des Repos einstellen.
