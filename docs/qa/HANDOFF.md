# Übergabe · QA und Freigabe

Für eine kalte Sitzung: anderes Modell (zum Beispiel Opus 5.5 auf mittlerer Stufe) oder anderes Konto. Alles Nötige steht in diesem Zweig, Wissen aus einer früheren Unterhaltung ist nicht nötig. Einstieg für die neue Sitzung: »Lies `docs/qa/HANDOFF.md` im Zweig `fable/quality-assurance` und mach bei *Nächste Schritte* weiter.«

**Zweig** `fable/quality-assurance`, abgezweigt von `codex/balloon-opening` 9ae4acc. Neu sind nur `tools/qa/`, `tests/qa/`, `docs/qa/` und zwei Workflows (`qa.yml`, `release-candidate.yml`). Keine Spieldatei geändert, `ci.yml` und `pages.yml` unberührt. Nichts veröffentlicht, nichts nach `main` gemischt, kein Pull Request.

## Stand am 19.12.2026, 11:50 UTC (Ende der ersten Arbeitsstunde)

### Lokal gelaufen, mit Ergebnis (Chromium, Playwright 1.63, Node 22)

| Befehl | Ergebnis | Dauer |
| --- | --- | --- |
| `node tools/qa/build.cjs --verify` | 6 Fassungen, zweiter Bau bytegleich | 10 s |
| `node tools/qa/existing.cjs` | 21 ok, 2 übersprungen (Browserprüfungen der Teams) | 1 min |
| `node tests/qa/static.test.cjs` | 51 ok, 5 bekannt (D-002 zweimal, D-003, D-004, D-005) | 1 s |
| `node tests/qa/journey.test.cjs` | 10 ok, 2 bekannt (D-001, D-006) | 3 min |
| `node tests/qa/layout.test.cjs` | 16 ok, 8 bekannt (D-007, D-008) | 5 min |
| `node tests/qa/bugreport.test.cjs` | 11 ok | 1 min |
| `node tests/qa/perf.test.cjs` | 14 ok | 3 min |
| `node tests/qa/fuzz.test.cjs` | 10 Läufe über drei Fassungen, kein Fehler im Spiel | 2 min je 100 Schritte |
| `node tools/qa/visual.cjs capture` und `compare` | Flug 07: 24 Ansichten, zweimal aufgenommen, alle stabil und gleich mit `codex/box-paper-flight` | 4 min |

### Auf GitHub gelaufen (Lauf zu 90a8cd9)

- `build` grün: Bau, vorhandene Prüfungen, statische Prüfungen.
- Spielwege grün in **Chromium und Firefox** (9 ok, 2 bekannt).
- Zufallsbedienung rot in beiden, wegen eines Fehlalarms der Prüfung (Übung 2 startet absichtlich in der Luft). In diesem Commit behoben.
- **WebKit lief nie.** Die Installation scheiterte, weil Playwright 1.49 das Runner-Abbild Ubuntu 26.04 nicht kennt. Jetzt `playwright@1.66.1`, ungeprüft.

### Nicht geprüft

- WebKit überhaupt. Firefox nur die Spielwege.
- Fenstergrößen, Fehlerbericht, Lecks und Bildraten auf GitHub und außerhalb von Chromium.
- Die Browserprüfungen der Teams (`rise.test.cjs`, `start.test.cjs`) gegen die gestempelten Dateien, also `existing.cjs --browser`. Auf GitHub wurde der Schritt bisher übersprungen.
- Bildvergleich für Auftakt und Lehrtafeln (nur Flug 07 wurde lokal aufgenommen). Der Job `visual` lief auf GitHub noch nie.
- Der Workflow `release-candidate.yml` wurde nie gestartet.
- Zufallsbedienung nach den letzten Korrekturen am Prüfwerkzeug (feste Wartezeit nach jedem Schritt) nicht wiederholt.
- Ein ganzer Flug bis zur Landung und Auswertung. Die Spielwege enden heute nach Abheben, Sandsack und Neustart.
- Leistung auf einem echten Gerät. Die Bildzeiten stammen aus einem Browser ohne Grafikkarte und sind deshalb kein Budget.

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

Jede Prüfung endet mit einer Zeile `ok · bekannt · neu · behoben?`. Rot ist ein Lauf nur bei `neu` oder `behoben?`. Die Ausgaben sind kurz, ein voller lokaler Durchlauf dauert etwa 20 Minuten und kostet wenig Kontext.

Playwright liegt in Claude-Cloud-Sitzungen unter `/opt/node-tools` (nur Chromium). Dort `playwright install` nicht ausführen. Auf dem eigenen Rechner: `npm install --no-save playwright && npx playwright install`.

## Nächste Schritte in dieser Reihenfolge

1. **Den QA-Lauf zum jüngsten Commit auf GitHub ansehen** (Actions → QA). Erwartung: `build` grün, Chromium grün. Bei Rot in Firefox oder WebKit zuerst einen Fehler des Prüfwerkzeugs vermuten, dann einen des Spiels. Jeder Schritt läuft jetzt unabhängig, ein roter Schritt verdeckt die folgenden nicht mehr.
2. **Job `visual` ansehen.** Dort werden Auftakt und Lehrtafeln zum ersten Mal aufgenommen. Meldet er »nicht wiederholbar«, die betroffene Ansicht in `tools/qa/visual.cjs` ruhiger wählen, nicht die Schwelle lockern.
3. **Ganzen Flug in `tests/qa/journey.test.cjs` aufnehmen:** Start, Marker, Landung, Auswertung, danach dieselbe Fortsetzungsregel wie beim Auftakt. Dazu Neustart während Wiederholung und Auswertung.
4. **Zufallsbedienung länger laufen lassen** (`--seeds 12 --steps 300`). Jeden Befund zuerst mit `--replay` bestätigen. Keine Bilder überspringen (DEFECTS.md, Fehlalarme).
5. **Freigabekandidat einmal von Hand starten.** Er muss scheitern, solange D-001, D-002 und D-004 offen sind. Das ist die Probe, dass die Sperre greift.
6. **`publish.yml`** nach ROLLBACK.md, erst nach Schnacks Zustimmung.
7. Fehlerbericht auf Geräten ohne Tastatur: heute nur über `#fehlerbericht` in der Adresse. Ein sichtbarer Knopf wäre eine Änderung an der Oberfläche und steht deshalb nur in PROPOSALS.md.

## Offene Entscheidungen für Schnack

- D-001 und D-004: Wie geht es nach dem Abheben weiter? Das ist eine Regiefrage, QA entscheidet sie nicht.
- Soll `pages.yml` durch die Veröffentlichung geprüfter Kandidaten ersetzt werden (D-002)?
- Wer gibt Bildänderungen frei? `tests/qa/visual-approved.json` nennt heute 9ae4acc mit `approved_by: null`. Den Eintrag ändert nur ein Mensch.
- Soll `qa.yml` für Pull Requests verpflichtend werden? Den Branch-Schutz kann nur der Inhaber des Repos einstellen.
