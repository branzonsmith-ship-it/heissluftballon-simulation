# Erste Prüfung · 19.12.2026

Zweig `fable/quality-assurance`, abgezweigt von `codex/balloon-opening` 9ae4acc. Dieses Blatt sagt, was gemessen wurde, was die vorhandenen Prüfungen nicht messen und was noch fehlt. Mängel: [DEFECTS.md](DEFECTS.md). Bedienung: [GUIDE.md](GUIDE.md). Fortsetzen: [HANDOFF.md](HANDOFF.md).

## Was es im Zweig gibt

| Fassung | Quelle | Bau | Zustand |
| --- | --- | --- | --- |
| Lehrtafeln I–VIII | `index.html`, `src/` | kein Bau | einzige Fassung, die `pages.yml` veröffentlicht |
| Flug 07 (Albuquerque, Küste, Kappadokien) | `prototypes/d-albuquerque/` | `tools/bundle.js` (Einzeldatei 2,0 MiB), `tools/site.js` (Ordner) | spielbar, wird nicht veröffentlicht |
| Auftakt 10 (Abheben, Sonde, Berg) | `docs/feel/opening/rise.*` | `rise.cjs` | endet nach dem Abheben |
| Auftakt 09 (Flaschen laden, Heizstoß) | `docs/feel/opening/start.*` | `start.cjs` | Archiv |
| Schnittplatz 08 | `docs/feel/opening/studio.*` | `build.cjs` | internes Werkzeug |

`main` enthält nur das Grundgerüst und keine Workflows. Alles Spielbare liegt auf Zweigen.

## Ausgangslage der Prüfungen

- 22 Prüfdateien (`*.test.*`), zwei davon brauchen einen Browser. Dazu zwei weitere Browserprogramme (`feel.cjs`, `check.cjs`). Die 20 ohne Browser bestehen lokal mit Node 22. Die Browserprüfungen der Teams habe ich lokal nicht ausgeführt.
- `ci.yml` führt drei davon aus. Die Browserprüfungen stehen in keinem Workflow des Zweigs mehr.
- Die Prüfungen von Flug 07 sind gründlich in der Physik (Bildraten 20 bis 144 Hz, 16 Flüge, 2.548 Projektionsprüfungen). Sie fliegen aber fast nur den vorgesehenen Weg mit dem programmierten Piloten.

## Was die vorhandenen Prüfungen nicht messen

1. **Ob es nach einem Endzustand weitergeht.** `rise.test.cjs` wartet auf `lifted` und setzt dann zurück. Ein Mensch erlebte genau diesen Zustand als Hängenbleiben.
2. **Das ausgelieferte Produkt.** Niemand prüft, was `pages.yml` tatsächlich kopiert.
3. **Unerwartete Eingaben.** Keine Zufallsfolgen, keine Tasten mit Strg, kein Fokusverlust mitten in einer Handlung.
4. **Firefox und WebKit.** Alle Browserprüfungen starten Chromium.
5. **Ob ein Merkmal noch da ist.** Es gab keine Liste dessen, was das Spiel können soll.
6. **Bilder.** Vorher-Nachher-Aufnahmen entstanden von Hand, ohne automatischen Vergleich.
7. **Fenstergrößen außerhalb der drei geprüften** und die Bedienbarkeit mit dem Finger.
8. **Lecks und Dauerlauf.**

## Was diese Sitzung gebaut und nachgewiesen hat

| Baustein | Datei | Nachweis |
| --- | --- | --- |
| Wiederholbarer Bau aller sechs Fassungen mit Versionskennung und Prüfsummen | `tools/qa/build.cjs` | Zweiter Bau bytegleich, lokal und im GitHub-Lauf. Fehlende Module, Profile oder verwiesene Dateien brechen den Bau ab. |
| Alle vorhandenen Prüfdateien in einem Lauf | `tools/qa/existing.cjs` | 21 bestanden, 2 Browserprüfungen ausgelassen |
| Merkmalsverzeichnis, 24 Einträge | `tests/qa/features.json` | 17 implementiert, 3 experimentell, 2 unvollständig, 2 bewusst entfernt. Die Belege der entfernten Merkmale sind gegen `codex/albuquerque-flight-feel` geprüft: dort vorhanden, heute nicht. |
| Statische Prüfungen | `tests/qa/static.test.cjs` | 51 bestanden, meldet D-002 bis D-005 |
| Spielwege auf den gebauten Dateien | `tests/qa/journey.test.cjs` | meldet D-001 und D-006. Neustart aus neun Abschnitten besteht. Ein ganzer Flug der Vorführung endet in der Auswertung, von dort geht es weiter. |
| Zufallsbedienung mit Wiedergabe und Verkürzung | `tests/qa/fuzz.test.cjs`, `tools/qa/lib/walk.cjs` | verkürzte eine Folge von 23 auf 2 Schritte |
| Bedienbarkeit in sechs Fenstergrößen | `tests/qa/layout.test.cjs` | meldet D-007 und D-008, Flug 07 und Auftakt 09 ohne Befund |
| Lecks, Bildraten, Messwerte, Größenbudgets | `tests/qa/perf.test.cjs`, `tests/qa/budgets.json` | 14 bestanden. Schwellen stammen aus den Messungen und nennen ihre Quelle. |
| Bildvergleich mit Vergleichsblatt | `tools/qa/visual.cjs`, `tests/qa/visual-approved.json` | 24 Ansichten von Flug 07 bildpunktgleich mit dem Vorgängerzweig. Jede Ansicht zweimal aufgenommen und identisch. Eine absichtlich entfernte Bildplatte wird als technischer Fehler gemeldet. |
| Lokaler Fehlerbericht | `tools/qa/bugreport.js`, `tests/qa/bugreport.test.cjs` | 11 bestanden: Version, Startwert, Eingaben, Zustand, keine Pfade, kein Netz, `?seed=` stellt nach |
| Bekannte Mängel mit Buchführung | `tests/qa/known-defects.json` | bekannt bleibt sichtbar, blockiert nur den Freigabelauf |
| Workflows | `.github/workflows/qa.yml`, `release-candidate.yml` | `build` und `visual` auf GitHub grün, Spielwege grün in Chromium, Firefox und WebKit. Rest siehe HANDOFF.md. |
| Bericht und Merkmalsvergleich | `tools/qa/report.cjs` | `dist/qa/report/report.html` |

## Grenzen dieser Prüfung

- Lokal nur Chromium, headless, ohne Grafikkarte. Firefox und WebKit laufen nur in `qa.yml`.
- Kein vollständiger Flug bis zur Landung in meinen eigenen Prüfungen. Landung, Auswertung, Wiederholung und Etappenwechsel deckt bisher nur `feel.cjs` der Teams ab, und das läuft nicht automatisch.
- Die Zufallsbedienung lief lokal rund 1200 Schritte, auf GitHub je Browser zwölf Läufe mit 120 Schritten.
- Der Bildvergleich lief lokal nur für Flug 07. Auftakte und Lehrtafeln nahm der GitHub-Lauf auf: 50 Ansichten, keine unruhig, alle gleich mit 9ae4acc.
- Geflogen hat bisher nur die Vorführung. Ein Handflug mit Markerabwurf, die Enden Fluss, Stromleitung, Flugzeug und Berge, die Übungen bis zum Abschluss und die Etappen Kalifornien und Kappadokien sind ungeprüft.
- Der Fehlerbericht hat auf Touch-Geräten keinen eigenen Knopf. Er lässt sich dort über `#fehlerbericht` in der Adresse auslösen.
- Kein Dauerlauf über Stunden, keine Messung auf einem echten Laptop, kein `publish.yml`.
