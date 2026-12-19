# Die erste Handbreit · Arbeitsstand 08

Fünf getrennte Sitzungen untersuchen eine einzige Einstellung. Der [Flug 07](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/tree/6a74cc598ea094cffbcc248728d34f251a8d0fb2/prototypes/d-albuquerque) bleibt zum Vergleich stehen. Die Versuche hier gehören zur Vorproduktion. Sie verändern kein Spiel und keine gemeinsame Bibliothek.

| Sitzung | Eigener Ordner | Erste Entscheidung | Woran wir sie prüfen |
| --- | --- | --- | --- |
| 01 Regie | [direction](direction/SESSION.md) | Wann übernimmt die Hand? | Die erste sichtbare Lücke unter dem Korb wird ohne Text erkannt. |
| 02 Bild | [art](art/SESSION.md) | Bleibt die Lücke unter dem Korb sichtbar? | Derselbe Zeitpunkt, dieselbe Größe. Der Stoff hebt sich klar vom Berg ab. |
| 03 Auftrieb | [lift](lift/SESSION.md) | Was kann die Last verständlich machen? | Bei gleicher Temperatur ändert ein Sack die Vorhersage. |
| 04 Wind | [wind](wind/SESSION.md) | Reichen Band und eine Sonde? | Jemand deutet vor dem Start auf die richtige Rückströmung. |
| 05 Ton | [sound](sound/SESSION.md) | Wie lange hört man nach dem letzten Heizstoß nichts? | Die Steigbewegung wird auch nach dem Verstummen erwartet. |

## Zusammenspiel

Ein Bezugspunkt bleibt der Wagen. Er fährt von rechts ins Bild. Die Sonne bleibt außerhalb des Bildes rechts, die Schatten fallen nach links. Das Band am Wagen folgt der relativen Luftbewegung. Der Wind legt den Stoff aus. Kaltluft füllt ihn, Wärme richtet ihn auf. Die gemeinsame Flugphysik setzt eine volle Hülle voraus. Die ersten Handgriffe sind inszeniert. Die Auftriebsprobe führt direkt ins Modell, ohne automatische Höhenkorrektur. Das letzte Bild muss den Heimweg erkennen lassen.

**Festgelegt ist der erste Gipfel** aus `game/ridge.webp`. Schnack entscheidet über neues Material für Wagen, Korb und Hülle. Nur vorhandenes Material für Vergleichsproben. Vor neuen Midjourney-Aufträgen erst die Richtung abstimmen. Vor Hochskalierung und Übernahme die Auswahl ausdrücklich festhalten. Kein stiller Austausch. Die Wiedergabe einer Variante ist keine Freigabe.

## Fortsetzen

Zuerst [CLAUDE.md](../../../CLAUDE.md), dann dieses Blatt und das jeweilige SESSION.md lesen. Pro Sitzung nur den zugehörigen Unterordner beschreiben. Jede Probe hält eine Variable fest und ändert eine andere. Variante, Beobachtung, offene Frage und Prüfschritt im eigenen Blatt festhalten. Am selben Einsatz vergleichen. Für unabhängige Änderungen vom aktuellen Stand von `codex/balloon-opening` in einen eigenen Zweig wechseln und jeden sinnvollen Schritt mit Prüfergebnis sichern und pushen. Andere Sitzungen lesen ihre Nachbarn nur. Keine Änderungen an 07, anderen Prototypen oder den gemeinsamen Modulen.

Die Hauptsitzung hält Zeitachse, Oberfläche, Zusammenführung und Freigaben zusammen. Vor der Übernahme die betroffenen Einzeltests und die gemeinsame Bildprobe wiederholen. Keine Veröffentlichung aus den Einzelsitzungen.

## Am Schnittplatz

Mit Node 22 oder neuer im Projektstamm `node docs/feel/opening/build.cjs Regie-08.html` ausführen und die Datei im Browser öffnen. Keine Installation für den Bau oder zum Ansehen. Die Quelldatei `studio.html` ist die Vorlage für den Export. In parallelen Arbeitskopien je einen eigenen Ausgabeort wählen. Ein Klick ins Bild startet oder pausiert. H zeigt nur das Bild. Pfeiltasten bewegen die Zeit um ein Zehntel, mit Umschalt um eine Sekunde.

**Notiz zur Einstellung** speichert eine eigene Notiz pro Sitzung im Browser, sofern dieser lokalen Speicher erlaubt. **Briefing kopieren** enthält Arbeitsauftrag, Sitzungsblatt, Motiv, Einsatz, Messparameter, Vormerkungen und die eigene Notiz. Einfügen in eine neue Unterhaltung startet eine unabhängige Bearbeitung mit genau diesem Stand. Die Datei versendet nichts. Beim Wechsel zwischen Geräten die Notiz mit dem Briefing übernehmen. Eine eigene Tondatei bleibt lokal und muss nach einem Neustart neu zugewiesen werden.

| Einstieg hinter dem Dateinamen | Besitzer | Was an andere Sitzungen geht |
| --- | --- | --- |
| `#direction` | `direction/shot.js`, `beats.js` | Einsatzliste, Kamera, Position der Figuren, Handlung |
| `#art` | `art/draw.js`, `audit.cjs` | Licht und Zeichenfunktionen für Boden, Wagen, Stoff und Schatten |
| `#lift` | `lift/model.js`, `flight.js`, `view.js` | Messpunkte im Lastversuch und physikalische Flugbahn der Hauptaufnahme |
| `#wind` | `wind/model.js`, `view.js` | Wagen, Fahrtwind und Sondenorte mit Zeitangaben |
| `#sound` | `sound/study.js` | Abspielbare Stereospur, Start ab jeder Filmsekunde |

Die gemeinsame Verbindung liegt in `frame.js`, die Oberfläche in `studio.html` und `studio.js`. Die Kamera und Durchlaufzeiten stehen in `tuning.js`. Änderungen an den Übergaben erst hier abstimmen. Die erste Bewegung ist ein gezeichneter Entwurf. Die Bodenwaage ist der Anteil der Last, den der Boden noch trägt. In der Einstellung beginnt ab 19,5 s die Rechnung mit voller Hülle bei 59 °C. Bis 21 s heizt der Brenner noch drei Modellsekunden. Der separate Lastversuch läuft sechsmal so schnell wie Echtzeit und endet beim Aufsetzen oder nach einer Modellminute. Er zeigt nur die Höhe. Die untere Luftschicht und die Sonde stammen aus einem Modellprofil, nicht aus einer Wetterstation.

## Kontrollfahrten

```sh
node tests/physics.test.js
node docs/feel/opening/lift/model.test.cjs
node --test docs/feel/opening/wind/model.test.mjs
node docs/feel/opening/art/audit.cjs
```

[Chromium-Prüfung mit abgeschaltetem Netz](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/actions/runs/50469679994) bei 1280 × 920 und 390 × 844. Mit installiertem Playwright und Chromium ist sie über `node docs/feel/opening/check.cjs Regie-08.html` wiederholbar. Über `CHROME` lässt sich ein eigener Browserpfad angeben. Der Auflösungsbericht weist absichtlich auf die noch fehlenden großen Vorlagen hin. Bildfreigaben, Hörprobe mit Originalton und ein Verständnistest mit neuen Spielern stehen aus.
