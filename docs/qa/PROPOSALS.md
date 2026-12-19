# Vorschläge zu vorhandenem Spielcode

Nichts davon ist umgesetzt. Jede Zeile ist eine Entscheidung für die zuständige Sitzung oder für Schnack.

| Betrifft | Vorschlag | Grund |
| --- | --- | --- |
| Auftakt 10, Zustand `lifted` | Eine Handlung anbieten, die weiterführt. Was sie ist (Übergang in Flug 07, nächste Szene, erkennbares Ende), entscheidet die Regie. | D-001 |
| Auftakt und Flug 07 | Ein gemeinsames Bauprogramm, das beide in eine Datei legt, oder ein Verweis vom Auftakt in den Flug. | D-004 |
| `game/app.js`, `keydown` | Bei `e.ctrlKey`, `e.metaKey` oder `e.altKey` nichts auslösen. `docs/feel/opening/rise.js` macht das bereits. | D-006 |
| `game/app.js`, `loop()` | Den Rumpf in `try/finally` legen, damit `requestAnimationFrame` auch nach einer Ausnahme wieder angemeldet wird, und den Fehler sichtbar melden. | Ein einziger Zeichenfehler friert das Spiel sonst endgültig ein. |
| `game/scene.js`, `get horizon` | Vor dem ersten `draw` einen gültigen Wert liefern. | Reihenfolgeabhängigkeit, siehe DEFECTS.md |
| `game/app.js`, `S.create(level, Math.random()…)` | Startwert aus `?seed=` übernehmen und am Spielobjekt ablegen. | Fehlerberichte werden nachstellbar. |
| Alle Fassungen | Einen sichtbaren Zugang zum Fehlerbericht für Geräte ohne Tastatur, zum Beispiel im Info-Feld. | Heute nur Strg+Alt+B oder `#fehlerbericht` in der Adresse. |
| `.github/workflows/pages.yml` | Durch die Veröffentlichung eines geprüften Kandidaten ersetzen. | D-002, ROLLBACK.md |
| `prototypes/d-albuquerque/tools/feel.cjs` | Wieder in einen dauerhaften Workflow aufnehmen. Braucht einen lokalen Server. | D-005 |
