# QA in fünf Minuten · für Codex und jede weitere Sitzung

## Vor jedem Push

```sh
node tools/qa/build.cjs --verify     # baut alle sechs Fassungen nach dist/qa/build, zweimal, bytegleich
node tools/qa/existing.cjs           # alle *.test.* im Repo, nicht nur die drei aus ci.yml
node tests/qa/static.test.cjs        # Veröffentlichung, CI-Abdeckung, Merkmalsverzeichnis
node tests/qa/journey.test.cjs       # braucht Playwright: Spielwege auf den gebauten Dateien
node tests/qa/fuzz.test.cjs --seeds 4 --steps 120
node tools/qa/report.cjs             # dist/qa/report/report.html
```

Die Browserprüfungen laufen gegen die gebauten Dateien, nie gegen den Quelltext. `QA_BROWSER=firefox` oder `webkit` wechselt den Browser.

## Drei Regeln

1. **Neues Merkmal → Eintrag in `tests/qa/features.json`** mit `acceptance` (ein Satz, was ein Mensch tun kann), `evidence` (Zeichenfolgen, die in der gebauten Datei stehen) und `tests` (mindestens eine Prüfung). Ohne Prüfung schlägt `static.test.cjs` fehl.
2. **Merkmal absichtlich entfernt → `status: "retired"` und `retired_in`** mit dem Abschnitt im Flugbuch. Den Eintrag nie löschen. Bei `retired` prüft der Lauf, dass die Belege wirklich verschwunden sind. Verschwindet ein Beleg eines Merkmals mit `implemented`, ist das ein Fehler: entweder zurückholen oder bewusst auf `retired` setzen. Das Werkzeug stellt nichts von selbst wieder her.
3. **Behobener Fehler → Prüfung dazu.** Steht der Fehler in `tests/qa/known-defects.json`, den Eintrag im selben Commit entfernen. Besteht eine als bekannt geführte Prüfung, ohne dass der Eintrag weg ist, wird der Lauf rot (»behoben?«).

## Neue Fassung anmelden

Eintrag in `TARGETS` in `tools/qa/build.cjs` (Bauprogramm, Einstiegsdatei, `requires`). Zustände und Tasten in `adapters` in `tools/qa/lib/harness.cjs`. Eine Fassung, die `main[data-shot]` setzt, funktioniert mit dem Adapter `opening` sofort.

## Einen Befund der Zufallsbedienung nachspielen

Jeder Befund liegt als JSON in `dist/qa/report/fuzz/` mit Ziel, Startwert, Layout, Bildrate und der verkürzten Schrittfolge.

```sh
node tests/qa/fuzz.test.cjs --replay dist/qa/report/fuzz/<datei>.json
```

Uhr und Zufall des Spiels werden von außen gesetzt (`tools/qa/lib/inject.js`). Derselbe Startwert ergibt denselben Lauf. Die Prüfung zeichnet jedes Bild. Wer Bilder überspringt, erzeugt Abstürze, die es im Spiel nicht gibt (siehe DEFECTS.md, Beobachtungen).

## Was »bekannt« bedeutet

Ein bekannter Mangel färbt den normalen Lauf nicht rot, damit neue Fehler sichtbar bleiben. Im Workflow **Freigabekandidat** (`QA_RELEASE=1`) lässt jeder bekannte Mangel mit `blocks_release: true` den Lauf scheitern. Niemand veröffentlicht versehentlich mit offenem Blocker.

## Vorschläge, die das Spiel berühren

Stehen getrennt in `docs/qa/PROPOSALS.md`. Diese Sitzung hat keine Spieldatei geändert.
