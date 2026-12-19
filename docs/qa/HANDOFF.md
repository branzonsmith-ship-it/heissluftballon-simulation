# Übergabe · QA und Freigabe

Für eine kalte Sitzung: anderes Modell (zum Beispiel Opus 5.5 auf mittlerer Stufe) oder anderes Konto. Alles Nötige steht in diesem Zweig, Wissen aus einer früheren Unterhaltung ist nicht nötig. Einstieg für die neue Sitzung: »Lies `docs/qa/HANDOFF.md` im Zweig `fable/quality-assurance` und mach bei *Nächste Schritte* weiter.«

**Zweig** `fable/quality-assurance`, abgezweigt von `codex/balloon-opening` 9ae4acc. Neu sind nur `tools/qa/`, `tests/qa/`, `docs/qa/` und zwei Workflows (`qa.yml`, `release-candidate.yml`). Keine Spieldatei geändert, `ci.yml` und `pages.yml` unberührt. Nichts veröffentlicht, nichts nach `main` gemischt, kein Pull Request.

## Stand am 19.12.2026, 12:00 UTC (Ende der ersten Arbeitsstunde)

### Lokal gelaufen, mit Ergebnis (Chromium, Playwright 1.63, Node 22)

| Befehl | Ergebnis | Dauer |
| --- | --- | --- |
| `node tools/qa/build.cjs --verify` | 6 Fassungen, zweiter Bau bytegleich | 10 s |
| `node tools/qa/existing.cjs` | 21 ok, 2 übersprungen (Browserprüfungen der Teams) | 1 min |
| `node tests/qa/static.test.cjs` | 51 ok, 5 bekannt (D-002 zweimal, D-003, D-004, D-005) | 1 s |
| `QA_RELEASE=1 node tests/qa/static.test.cjs` | endet mit Fehler, weil D-002 und D-004 offen sind. Die Sperre greift. | 1 s |
| `node tests/qa/journey.test.cjs` | 16 ok, 2 bekannt (D-001, D-006), darunter ein ganzer Flug bis zur Auswertung | 6 min |
| `node tests/qa/layout.test.cjs` | 16 ok, 8 bekannt (D-007, D-008) | 5 min |
| `node tests/qa/bugreport.test.cjs` | 11 ok | 1 min |
| `node tests/qa/perf.test.cjs` | 14 ok | 3 min |
| `node tests/qa/fuzz.test.cjs` | 11 Läufe über drei Fassungen, kein Fehler im Spiel | 2 min je 100 Schritte |
| `node tools/qa/visual.cjs capture` und `compare` | Flug 07: 24 Ansichten stabil und gleich mit `codex/box-paper-flight` | 4 min |

### Auf GitHub gelaufen (Lauf zu 0062191, Stand 12:00 UTC)

- `build` grün: Bau zweimal bytegleich, vorhandene Prüfungen, statische Prüfungen.
- `visual` grün: 50 Ansichten aller Fassungen, keine unruhig, alle bildpunktgleich mit 9ae4acc.
- **Chromium vollständig grün:** Spielwege, Zufallsbedienung, Fenstergrößen, Fehlerbericht, Lecks und Bildraten, dazu erstmals die Browserprüfungen der Teams gegen die gestempelten Dateien.
- **Firefox:** Spielwege (10 ok, 2 bekannt), Zufallsbedienung, Fenstergrößen (16 ok, 8 bekannt, dieselben Befunde wie in Chromium) und Fehlerbericht (11 ok) grün. **Lecks rot:** laufende Tonquellen 38 → 318 über 40 Neustarts, in Chromium 10 → 11. Unbestätigt, siehe DEFECTS.md unter »Offen«.
- **WebKit:** Installation und Spielwege grün. Die Zufallsbedienung lief um 12:00 UTC noch, alles danach ist offen.

Der Lauf davor (90a8cd9) war rot: ein Fehlalarm der Zufallsbedienung (Übung 2 startet absichtlich in der Luft, behoben) und WebKit ließ sich nicht installieren (Playwright 1.49 kennt Ubuntu 26.04 nicht, jetzt 1.66.1).

Der letzte Commit dieses Zweigs startet einen neuen Lauf. **Dessen Ergebnis hat niemand gesehen.** Er ist der erste, der die Prüfungen des ganzen Flugs in Firefox und WebKit ausführt.

### Nicht geprüft

- WebKit ab der Zufallsbedienung: Fenstergrößen, Fehlerbericht, Lecks und Bildraten.
- Ob der Firefox-Befund zu den Tonquellen am Spiel oder an der Prüfumgebung liegt.
- Der Workflow `release-candidate.yml` wurde nie gestartet. GitHub bietet »Run workflow« erst an, wenn die Datei auf dem Standardzweig liegt. Das ist eine Entscheidung für Schnack, diese Sitzung mischt nichts nach `main`.
- Geflogen hat bisher nur die Vorführung. Ungeprüft: ein Handflug mit Markerabwurf, die Enden Fluss, Stromleitung, Flugzeug und Berge, die Übungen bis zum Abschluss, die Etappen Kalifornien und Kappadokien.
- Auftakt 09 und die Lehrtafeln haben keine Spielwege, nur Zufallsbedienung (Auftakt 09) und Fenstergrößen.
- Leistung auf einem echten Gerät. Die Bildzeiten stammen aus einem Browser ohne Grafikkarte und sind deshalb kein Budget.
- Die Ordnerfassung `flight-07-web` läuft in keiner Browserprüfung, sie braucht einen lokalen Server. Geprüft ist dort nur der Bau: alle verwiesenen Dateien sind vorhanden. Alle anderen Fassungen laufen in jeder Browserprüfung ohne Netz, ein Netzabruf wäre ein Befund.

## Befehle

```sh
node tools/qa/build.cjs --verify
node tools/qa/existing.cjs            # --browser nimmt rise.test.cjs und start.test.cjs dazu
node tests/qa/static.test.cjs
node tests/qa/journey.test.cjs
node tests/qa/layout.test.cjs         # --shots legt Bilder nach dist/qa/report/layout
node tests/qa/bugreport.test.cjs
node tests/qa/perf.test.cjs
node tests/qa/fuzz.test.cjs --seeds 4 --steps 120     # --target flight-07, --replay <datei>
node tools/qa/visual.cjs capture dist/qa/build dist/qa/bilder-neu
node tools/qa/visual.cjs compare <alt> <neu> dist/qa/report/bildvergleich.html
node tools/qa/report.cjs              # --against <zweig> vergleicht das Merkmalsverzeichnis
```

Jede Prüfung endet mit einer Zeile `ok · bekannt · neu · behoben?`. Rot ist ein Lauf nur bei `neu` oder `behoben?`. Die Ausgaben sind kurz, ein voller lokaler Durchlauf dauert etwa 25 Minuten und kostet wenig Kontext.

Playwright liegt in Claude-Cloud-Sitzungen unter `/opt/node-tools` (nur Chromium). Dort `playwright install` nicht ausführen. Auf dem eigenen Rechner: `npm install --no-save playwright && npx playwright install`.

Ein weiterer Push bricht den laufenden QA-Lauf des Zweigs ab und startet einen neuen. Für reine Textänderungen `[skip ci]` in die Commit-Nachricht schreiben, wenn der laufende Lauf zu Ende gehen soll.

## Nächste Schritte in dieser Reihenfolge

1. **Den QA-Lauf zum jüngsten Commit ansehen** (Actions → QA). Bei Rot in Firefox oder WebKit zuerst einen Fehler des Prüfwerkzeugs vermuten, dann einen des Spiels. Schon bekannt: Firefox ist bei »Lecks« rot (DEFECTS.md, Offen). Das bleibt so, bis ein Mensch den Befund beurteilt hat. Braucht ein Befund einen Eintrag nur für einen Browser, die Einträge in `tests/qa/known-defects.json` je Browser führen, nicht die Grenzen lockern.
2. **Handflug in `tests/qa/journey.test.cjs` aufnehmen:** Start, Markerabwurf, Landung, dazu je ein Ende durch Fluss, Stromleitung und Berge. Die Regel für das Ende steht schon (`flight-07.weiter-nach-landung`).
3. **Zufallsbedienung länger laufen lassen** (`--seeds 12 --steps 300`). Jeden Befund zuerst mit `--replay` bestätigen. Keine Bilder überspringen (DEFECTS.md, Fehlalarme).
4. **Firefox-Befund klären:** `QA_BROWSER=firefox node tests/qa/perf.test.cjs` auf einem Rechner mit Tonausgabe. Läuft die Tonuhr (`AudioContext.currentTime` steigt) und die Quellen enden trotzdem nicht, ist es ein Fehler im Spiel.
5. **Freigabekandidat**, sobald Schnack entschieden hat, ob die Workflows nach `main` dürfen. Er muss scheitern, solange D-001, D-002 und D-004 offen sind.
6. **`publish.yml`** nach ROLLBACK.md, erst nach Schnacks Zustimmung.
7. Fehlerbericht auf Geräten ohne Tastatur: heute nur über `#fehlerbericht` in der Adresse. Ein sichtbarer Knopf wäre eine Änderung an der Oberfläche und steht deshalb nur in PROPOSALS.md.

## Offene Entscheidungen für Schnack

- D-001 und D-004: Wie geht es nach dem Abheben weiter? Das ist eine Regiefrage, QA entscheidet sie nicht.
- Dürfen `qa.yml` und `release-candidate.yml` nach `main`? Erst dann lässt sich der Freigabekandidat von Hand starten.
- Soll `pages.yml` durch die Veröffentlichung geprüfter Kandidaten ersetzt werden (D-002)?
- Wer gibt Bildänderungen frei? `tests/qa/visual-approved.json` nennt heute 9ae4acc mit `approved_by: null`. Den Eintrag ändert nur ein Mensch.
- Soll `qa.yml` für Pull Requests verpflichtend werden? Den Branch-Schutz kann nur der Inhaber des Repos einstellen.
