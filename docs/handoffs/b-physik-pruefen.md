# Auftrag B: Die Physik an echten Ballondaten prüfen

> Diesen ganzen Text in eine neue KI-Sitzung kopieren, die Schreibzugriff auf
> https://github.com/branzonsmith-ship-it/heissluftballon-simulation und eine Websuche hat.

## Worum es geht
Wir bauen ein Lehrspiel, das Laien zeigt, warum ein Heißluftballon fliegt. Die Physik soll **so plausibel
wie sinnvoll** sein: Zahlen, die eine Ballonfahrerin nicken lassen, aber in Echtzeit im Browser. Lies zuerst
`CLAUDE.md` und `docs/physik.md`. Das Modell steckt in `src/physics/` (Konstanten, Atmosphäre, Ballon).

## Arbeitsweise
- Branch: `physik/validierung` von `main` (bzw. von `claude/project-thread-v1hryi`, solange PR #1 offen ist).
  PR nach `main`.
- **Jede Änderung sofort committen und pushen.**
- Tests: `node tests/physics.test.js`, `node tests/lessons.test.js`, `node tests/structure.test.js`
  (Node ≥ 18, kein npm).

## Deine Dateien
- `src/physics/constants.js`, `src/physics/atmosphere.js`, `src/physics/balloon.js`
- `tests/physics.test.js` (erweitern), neue Testdateien unter `tests/`
- `docs/physik.md` (Modell, Zahlen, **Quellen**)

## Nicht anfassen
- `src/render/*`, `styles/*`, `src/ui/*`. Der Zustandsvertrag `src/state.js` und die Felder in
  `state.derived` bleiben, wie sie sind; neue Felder nur ergänzen und in `CLAUDE.md` eintragen.
- Keine Bibliotheken, kein Build. Die Physik muss in Node und im Browser ohne DOM laufen.

## Aufgaben
1. **Reale Kennzahlen recherchieren und belegen** (Hersteller-Datenblätter wie Cameron, Lindstrand,
   Ultramagic, Kubicek; Lehrbücher; Flughandbücher; Fachartikel). Gesucht, jeweils mit Quelle:
   - Hüllenvolumen und Leermasse typischer 3–4-Personen-Ballone (Hülle, Korb, Brenner, volle Gasflaschen)
   - Brennerleistung (MW) und Gasverbrauch
   - übliche Innentemperatur im Schwebeflug, zulässige Höchsttemperatur des Hüllenstoffs
   - Wärmeverlust der Hülle: wie viel Brennerzeit braucht man zum Schweben (Tastverhältnis)?
   - typische Steig- und Sinkraten, Zeit vom Aufheizen bis zum Abheben
   - Gipfelhöhe bei Volllast, Faustregeln zu Außentemperatur und Tragkraft
     (z. B. Tragkraft-Tabellen nach Temperatur und Höhe)
2. **Mit dem Modell vergleichen.** Schreib einen Test, der jede Kennzahl gegen das Modell prüft, mit einer
   ehrlichen Toleranz (z. B. ±20 %). Kommentar im Test: Quelle und Originalwert.
3. **Konstanten anpassen**, wo das Modell danebenliegt. Spielbarkeit bleibt wichtig: Tafel I soll in
   20–40 s Spielzeit lösbar bleiben, `tests/lessons.test.js` muss grün bleiben. Wenn Realismus und
   Spielbarkeit kollidieren, beides im PR benennen und einen Vorschlag machen (z. B. Zeitraffer), statt
   still zu entscheiden.
4. **Vereinfachungen prüfen** und benennen, was sich lohnt: Brennerleistung abhängig von der Höhe? Ventil
   als Massenstrom statt als Kühlung? Sonneneinstrahlung? Für jede Erweiterung: wie groß ist der Effekt,
   lohnt er sich für Laien?
5. `docs/physik.md` aktualisieren: Modell, alle Zahlen mit Quelle, bekannte Grenzen.

## Abnahme
- Jede Konstante in `constants.js` hat in `docs/physik.md` eine Quelle oder ist als bewusste Spielvereinfachung markiert.
- Neue Validierungstests laufen grün, alle alten Tests auch.
- Keine Änderung außerhalb der genannten Dateien.
- PR-Beschreibung: Tabelle „Kennzahl · Quelle · real · Modell vorher · Modell nachher“.
