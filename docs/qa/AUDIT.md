# Erste Prüfung · 19.12.2026

Zweig `fable/quality-assurance`, abgezweigt von `codex/balloon-opening` 9ae4acc. Eine Stunde Arbeit. Dieses Blatt sagt, was gemessen wurde, was die vorhandenen Prüfungen nicht messen und was noch fehlt. Mängel: [DEFECTS.md](DEFECTS.md). Bedienung: [GUIDE.md](GUIDE.md). Fortsetzen: [HANDOFF.md](HANDOFF.md).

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

- 22 Prüfdateien (`*.test.*`), zwei davon brauchen einen Browser. Dazu zwei weitere Browserprogramme (`feel.cjs`, `check.cjs`). Die 20 ohne Browser bestehen lokal mit Node 22. Die Browserprüfungen der Teams habe ich nicht ausgeführt.
- `ci.yml` führt drei davon aus. Die Browserprüfungen stehen in keinem Workflow des Zweigs mehr.
- Die Prüfungen von Flug 07 sind gründlich in der Physik (Bildraten 20 bis 144 Hz, 16 Flüge, 2.548 Projektionsprüfungen). Sie fliegen aber fast nur den vorgesehenen Weg mit dem programmierten Piloten.

## Was die vorhandenen Prüfungen nicht messen

1. **Ob es nach einem Endzustand weitergeht.** `rise.test.cjs` wartet auf `lifted` und setzt dann zurück. Ein Mensch erlebte genau diesen Zustand als Hängenbleiben.
2. **Das ausgelieferte Produkt.** Niemand prüft, was `pages.yml` tatsächlich kopiert. Die Einzeldatei von Flug 07 wird nur in `feel.cjs` geöffnet, und das läuft nicht mehr automatisch.
3. **Unerwartete Eingaben.** Keine Zufallsfolgen, keine Tasten mit Strg, keine widersprüchlichen Tasten, kein Fokusverlust mitten in einer Handlung.
4. **Firefox und WebKit.** Alle Browserprüfungen starten Chromium.
5. **Ob ein Merkmal noch da ist.** Es gibt keine Liste dessen, was das Spiel können soll. Was beim Zusammenführen verschwindet, fällt nur auf, wenn eine Prüfung zufällig daran hängt.
6. **Bilder.** Vorher-Nachher-Aufnahmen entstehen von Hand. Kein automatischer Vergleich.
7. **Leistung und Dauerlauf.** Keine Messung von Bildzeiten, Speicher oder Listenern.

## Was diese Sitzung gebaut und nachgewiesen hat

| Baustein | Datei | Nachweis |
| --- | --- | --- |
| Wiederholbarer Bau aller sechs Fassungen mit Versionskennung und Prüfsummen | `tools/qa/build.cjs` | Zweiter Bau bytegleich. Fehlende Module, Profile oder verwiesene Dateien brechen den Bau ab. |
| Alle vorhandenen Prüfdateien in einem Lauf | `tools/qa/existing.cjs` | findet 22 Dateien automatisch |
| Merkmalsverzeichnis, 24 Einträge | `tests/qa/features.json` | 17 implementiert, 3 experimentell, 2 unvollständig, 2 bewusst entfernt. Belege werden in der gebauten Datei gesucht. Die Belege der beiden entfernten Merkmale sind gegen `codex/albuquerque-flight-feel` geprüft: dort vorhanden, heute nicht. |
| Statische Prüfungen | `tests/qa/static.test.cjs` | meldet D-002, D-003, D-004, D-005 |
| Spielwege auf den gebauten Dateien | `tests/qa/journey.test.cjs` | meldet D-001 und D-006. Neustart aus Boden, Flug, Karte, Hangar, Flugwahl und Übung besteht. |
| Zufallsbedienung mit Wiedergabe und Verkürzung | `tests/qa/fuzz.test.cjs`, `tools/qa/lib/walk.cjs` | verkürzte eine Folge von 23 auf 2 Schritte. Der Befund war ein Fehler meines Werkzeugs, kein Fehler im Spiel. |
| Bekannte Mängel mit Buchführung | `tests/qa/known-defects.json` | bekannt bleibt sichtbar, blockiert nur den Freigabelauf |
| Workflows | `.github/workflows/qa.yml`, `release-candidate.yml` | noch nie auf GitHub gelaufen |
| Bericht und Merkmalsvergleich | `tools/qa/report.cjs` | `dist/qa/report/report.html` |

## Grenzen dieser Prüfung

- Nur Chromium, headless, ohne Grafikkarte. Firefox und WebKit sind in den Workflows vorgesehen und ungeprüft.
- Die Zufallsbedienung lief zweimal je Ziel mit 90 Schritten. Das ist ein Funktionsnachweis des Werkzeugs, keine Stabilitätsaussage.
- Kein vollständiger Flug bis zur Landung in meinen eigenen Prüfungen. Landung, Auswertung, Wiederholung und Etappenwechsel deckt bisher nur `feel.cjs` der Teams ab.
- Nicht begonnen: Bildvergleich, Leistungsmessung, Dauerlauf, Fehlerbericht zum Exportieren, Veröffentlichungs-Workflow. Entwurf und Reihenfolge stehen in HANDOFF.md.
