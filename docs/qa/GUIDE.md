# QA in fünf Minuten · für Codex und jede weitere Sitzung

## Vor jedem Push

```sh
node tools/qa/build.cjs --verify     # baut alle sechs Fassungen nach dist/qa/build, zweimal, bytegleich
node tools/qa/existing.cjs           # alle *.test.* im Repo, nicht nur die drei aus ci.yml
node tests/qa/static.test.cjs        # Veröffentlichung, CI-Abdeckung, Merkmalsverzeichnis
node tests/qa/journey.test.cjs       # braucht Playwright: Spielwege auf den gebauten Dateien
node tests/qa/fuzz.test.cjs --seeds 4 --steps 120
node tests/qa/layout.test.cjs        # sechs Fenstergrößen: Knöpfe erreichbar, lesbar, nichts abgeschnitten
node tests/qa/bugreport.test.cjs     # lokaler Fehlerbericht
node tests/qa/perf.test.cjs          # Lecks nach Neustarts, gleiche Flugbahn bei 20 bis 144 Hz, Dateigrößen
node tools/qa/report.cjs             # dist/qa/report/report.html
```

Wer wenig Zeit hat: die ersten drei Zeilen brauchen keinen Browser und dauern zusammen gut eine Minute.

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

## Bildvergleich

Es gibt keine abgelegten Grundbilder. Der Lauf baut den Stand, den ein Mensch zuletzt freigegeben hat (`tests/qa/visual-approved.json`), nimmt alten und neuen Stand im selben Browser auf und legt ein Blatt mit Vorher, Nachher und Differenz ab.

```sh
git worktree add --detach ../vergleich <freigegebener commit>
QA_ROOT=../vergleich node tools/qa/build.cjs dist/qa/build-vergleich --allow-missing
QA_VISUAL_ONCE=1 node tools/qa/visual.cjs capture dist/qa/build-vergleich dist/qa/bilder-alt
node tools/qa/visual.cjs capture dist/qa/build dist/qa/bilder-neu
node tools/qa/visual.cjs compare dist/qa/bilder-alt dist/qa/bilder-neu dist/qa/report/bildvergleich.html
```

Eine Änderung färbt den Lauf nicht rot, sie steht auf dem Blatt. Rot wird er nur bei technischen Fehlern: fehlende Bildplatte, leere Fläche, Ansicht nicht wiederholbar. Freigeben heißt: ein Mensch trägt Commit und Namen in `visual-approved.json` ein. Kein Werkzeug schreibt diese Datei.

## Fehlerbericht

`tools/qa/bugreport.js` wird beim Bau in jede Fassung eingebettet. Strg+Alt+B oder `#fehlerbericht` in der Adresse speichert eine JSON-Datei mit Version, Startwert, Fenster, den letzten 300 Eingaben und dem Zustand. Nichts verlässt den Rechner. Nachstellen: Datei öffnen, `seed` ablesen, Spiel mit `?seed=<zahl>` starten, die Schritte unter `schritte` nachspielen.

## Budgets

`tests/qa/budgets.json`. Jede Grenze nennt die Messung, aus der sie stammt. Wer eine Grenze anhebt, schreibt die neue Messung dazu. Für Bildzeiten gibt es bewusst keine Grenze, solange nur ein Browser ohne Grafikkarte gemessen hat.

## Was »bekannt« bedeutet

Ein bekannter Mangel färbt den normalen Lauf nicht rot, damit neue Fehler sichtbar bleiben. Im Workflow **Freigabekandidat** (`QA_RELEASE=1`) lässt jeder bekannte Mangel mit `blocks_release: true` den Lauf scheitern. Niemand veröffentlicht versehentlich mit offenem Blocker.

## Vorschläge, die das Spiel berühren

Stehen getrennt in `docs/qa/PROPOSALS.md`. Diese Sitzung hat keine Spieldatei geändert.
