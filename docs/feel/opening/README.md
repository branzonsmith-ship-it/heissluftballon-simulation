# Abheben · 12

Wie lange trägt ein einziger Heizstoß? Die erste Fahrt beginnt mit einer schon warmen Hülle knapp unter der Schwebetemperatur. Der Versuch spielt auf einer ebenen Fläche in Albuquerque. Die Modelluhr läuft in Echtzeit. Der Korb kann steigen, sinken, aufsetzen und am selben Ort wieder abheben. Keine Streckenwertung und keine automatische Wiederholung.

Im Projektstamm mit Node 24 bauen, dann die fertige Datei im Browser öffnen. Zum Spielen sind weder Server noch Netz nötig.

```sh
node docs/feel/opening/pass/build.cjs Abheben-12.html
```

| Eingabe | Wirkung |
| --- | --- |
| ↑ oder Leertaste | Brenner 1,1 s öffnen |
| ↓ oder V | Ventil 0,45 s öffnen |
| In der Kurve ziehen | Zeit anhalten und einen zweiten Heizstoß verschieben |
| Loslassen | Gültigen Zeitpunkt übernehmen. Außerhalb loslassen verwirft den Entwurf |
| Kreuz | Entwurf verwerfen oder gesetzten Heizstoß löschen |
| P | Anhalten und Luftmassen vergleichen |
| H oder Auge | Instrumente ausblenden und wieder einblenden |
| M | Ton umschalten |
| R | Ausdrücklich an den Anfang zurückkehren |

Die beiden Flugtasten wirken schon im ersten Bild. Erneutes Drücken verlängert ab jetzt. Die Gegentaste übernimmt sofort. Die physikalische Verzögerung bleibt. Der Pfeil am Höhenmaß zeigt die gegenwärtige Bewegung. Das Band am Mast reagiert auf die waagerechte Luftbewegung am Mast. In der Luft reagiert das Band am Korb auf den Wind relativ zum Korb.

Die Vorschau reicht bis zu 50 Sekunden voraus. Auf der waagerechten Achse liegt die Zeit, auf der senkrechten die Höhe über Grund. Eine gestrichelte Kurve zeigt, was ohne weiteren Eingriff geschehen würde. Rot zeigt die Wirkung genau eines zusätzlichen Heizstoßes. Ein neuer Plan ersetzt den alten. Weitere Eingriffe ändern die Prognose. Das Windprofil ist vorgegeben, die Vorschau kennt dessen Verlauf. Die Funktion ist ein kontrolliertes Experiment mit der gemeinsamen Physik. Reales Wetter wäre unsicherer.

Mit Tab das Diagramm anwählen, mit ← und → den Zeitpunkt verschieben, mit Eingabe übernehmen oder mit Escape verwerfen. Nach der Landung lässt sich auf derselben Achse die eigene Fahrt untersuchen. Finger oder Maus loslassen kehrt zum aktuellen Zustand zurück. Die gespeicherten Messpunkte verbleiben bis zum nächsten Aufsetzen oder zum Neustart im Arbeitsspeicher. Am Boden ruht die Modelluhr zwischen den Handgriffen. Ist die Luft abgekühlt, braucht der Korb zum erneuten Abheben mehrere Stöße.

## Entwicklung

[Flug](pass/flight.js), [Darstellung](pass/view.js), [Kurven](pass/graph.js) und [Bedienung](pass/play.js) sind getrennt. Laufzeiten, Projektion, Messraster und Bildstärken liegen in [tuning.js](tuning.js). Das vorgegebene Windprofil liefert die horizontale Komponente. Die vertikale Bewegung folgt der gemeinsamen Ballonphysik mit dem örtlichen Höhenbezug. Die Standortdaten liegen in [air](air/README.md). Die erste Flanke und ihr Schatten bleiben auf derselben Bildebene. Für sehr lange Flüge wiederholen sich die Ränder der Platten gespiegelt.

[Vergleich mit der vorigen Fassung](../LOG.md) · [Stand 11](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/tree/d82f0178b102690f7bbf3d5567b6f5706d760eb2/docs/feel/opening)

## Prüfen

Im Projektstamm mit Node 24 ausführen. Für die letzte Zeile sind Playwright und Chromium nötig.

```sh
node docs/feel/opening/pass/flight.test.cjs
node docs/feel/opening/pass/view.test.cjs
node docs/feel/opening/pass/play.test.cjs Abheben-12.html
```

Der [Prüflauf](../../../.github/workflows/opening-check.yml) testet die erzeugte Datei auf dem Arbeitszweig und hinterlegt sie für sieben Tage. Er veröffentlicht keine Website. Ein Testlauf belegt die Steuerbarkeit. Die Verständlichkeit für Neulinge muss im Spielversuch geprüft werden.

Das Spiel 07 und die Aufnahmen 08 bis 10 bleiben eigenständige Fassungen. Die Forschung zu Puzzles, Wetter und Veröffentlichung ist getrennt von dieser Spielprobe.

## Musik

Für den Schnitt erzeugt `node docs/feel/opening/sound/export.cjs` die lokale Arbeitsdatei `dist/Tonspur.html`. Die 14 Titel von Brian Enos *Another Green World* sind nach Ort und Einsatz geordnet. Jeder Titel verlinkt auf die Albumfassung bei YouTube. Erst ein Klick öffnet den externen Dienst. „Album laden“ ordnet mehrere Dateien anhand des Titels oder einer einzelnen Titelnummer zu. „Lokal anhören“ spielt die gewählte Aufnahme im Werkzeug.

Der Probeflug zeigt das Abheben in Albuquerque. Ohne Musikdatei bleiben die Fluggeräusche. Ist das Titelstück geladen, lässt sich eine private `Flug.html` mit genau diesem Stück speichern. „The Big Ship“ ist für die letzte Langstrecke reserviert und gelangt beim Import des ganzen Albums nicht in den ersten Flug. Die Einteilung der übrigen Stücke ist ein Schnittvorschlag. Die geplanten späteren Flüge sind keine Spielstände in dieser Datei.

Der normale Bau enthält ausschließlich die Spielgeräusche. Die Browserprüfung nutzt eine temporäre WAV-Datei mit Stille. Nur der normale Spielbau wird als Prüfergebnis abgelegt. Einzelheiten stehen im [Tonprotokoll](sound/SESSION.md).

## Archiv 10 · Abheben und Messfahrt

Im Projektstamm mit Node 22 oder neuer ausführen.

```sh
node docs/feel/opening/rise.cjs Abheben-10.html
```

Die fertige Datei öffnet sich per Doppelklick ohne Netz. Auf **Abheben** heizt ein Klick das Innere der Hülle. Der Schnitt auf die Ebene erfolgt noch während der Brenner läuft. Die Flamme erlischt und der Korb steigt weiter. Nach etwa sieben Sekunden endet die Aufnahme. Keine Fahrt, keine sichtbaren Menschen. Der frühe Gipfel und sein Eigenschatten liegen zusammen auf einer einzigen Platte.

**Sonde** stellt eine einzelne Aufgabe. Eine Messung auf 33 km über Meer muss vor dem Hüllenriss und vor Ablauf der Batterie eintreffen. Der Startdurchmesser lässt sich in Zentimeterschritten verändern. Unter **i** bleibt das beobachtete Luftvolumen konstant, während die Sonde wächst. Die [Modellannahmen](air/README.md) und der [Arbeitsauftrag für die nächste Wettersitzung](air/Fable-10.md) stehen getrennt von der Inszenierung.

**Berg** öffnet die Ebenenprobe. Ziehen oder die Pfeiltasten bewegen die Kamera seitlich. H blendet die Bedienung aus und ein. M schaltet den Ton um. R setzt nur den offenen Versuch zurück.

Das Spiel 07 und die geteilten Module bleiben unverändert. In 10 nutzt der Export das bestehende Ballonmodell mit einem lokalen Höhenprofil vor dem Laden von balloon.js. Die Platzhöhe verschiebt ausschließlich den Bezug zur Atmosphäre. Boden, Wind und Physikzustand verwenden weiterhin Höhe über Gelände.

### Prüfen

```sh
node docs/feel/opening/art/range.test.cjs
node docs/feel/opening/air/column.test.cjs
node docs/feel/opening/air/sweep.cjs
node docs/feel/opening/rise.test.cjs Abheben-10.html
```

Nur der letzte Test braucht Playwright und Chromium. Die beiden fertigen WebP-Platten sind versioniert. Für das erneute Freistellen verlangt art/split.cjs die zwei unkomprimierten Ausgangsbilder. Die Fahrreserve beträgt 14 m je Richtung. Der Berg hat eine endliche Quellauflösung. Oberhalb von etwa 1.880 Bildpunkten Ansichtsbreite interpoliert die Darstellung.

### Bildauswahl

Die Midjourney-Serie B ist in der Ablage vermerkt. Beim Abruf lieferte der Link kein Bild. Die Kennungen bleiben unverändert. Die Bilder werden nur in die lokale Sichtung eingebettet. Den Ordner mit A1.jpeg bis A4.jpeg, C1.jpeg bis C4.jpeg und D1.jpeg bis D4.jpeg angeben.

```sh
node docs/feel/opening/select/sheet.cjs Auswahl-10.html ./bilder --available
node docs/feel/opening/select/check.cjs Auswahl-10.html 12
```

## Archiv 09 · Die erste Handbreit

Mit Node 22 oder neuer im Projektstamm `node docs/feel/opening/start.cjs Start-09.html` ausführen. Die fertige Datei lässt sich per Doppelklick ohne Netz öffnen. Zum Spielen ist nur die HTML-Datei erforderlich.

**Eine Frage vor dem ersten Flug.** Wie viel verändert eine Flasche am Boden? »Ballon verladen« zieht die Schnalle fest. Eine Flasche mit der Maus oder dem Finger in den Korb ziehen oder antippen. Die zweite ist Reserve. »Losfahren« und am Platz »Ein Heizstoß« wählen. Der Brenner verstummt, bevor sich der Spalt unter dem Korb deutlich öffnet. Mit »Umladen« die andere Beladung bei derselben Temperatur probieren. »Wiederholen« setzt die Probe mit derselben Beladung zurück.

Die Tasten 1 und 2 setzen einzelne Flaschen ein oder nehmen sie heraus. Die Leertaste löst die aktuelle Handlung aus. H verbirgt die Anzeige, M schaltet stumm und R setzt den ganzen Versuch zurück. Bei reduzierter Bewegung entfallen die Autofahrt und die kurzen Bewegungen am Heck.

Der Versuch endet mit dem ersten Abheben. Die Fahrt durch die Windschichten ist Teil von Flug 07. Die Reserve ändert in dieser Probe nur die Masse. Das gemeinsame Modell verarbeitet jeden Heizstoß in 180 Schritten zu 1/60 s. Masse, Starttemperatur, Zeitskala und Kamera stehen in [tuning.js](tuning.js). Den Vergleich für zwei Beladungen dokumentiert das [Arbeitsblatt Auftrieb](lift/SESSION.md).

## Fünf Sitzungen

Fünf getrennte Sitzungen arbeiten am selben Auftakt. Der [Flug 07](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/tree/6a74cc598ea094cffbcc248728d34f251a8d0fb2/prototypes/d-albuquerque) bleibt zum Vergleich stehen. Die Versuche hier gehören zur Vorproduktion. Sie verändern kein Spiel und keine gemeinsame Bibliothek.

| Sitzung | Eigener Ordner | Erste Entscheidung | Woran wir sie prüfen |
| --- | --- | --- | --- |
| 01 Regie | [direction](direction/SESSION.md) | Liest man den Schnitt vom Detail in die Totale? | Die erste sichtbare Lücke unter dem Korb wird ohne Text erkannt. |
| 02 Bild | [art](art/SESSION.md) | Bleibt die Lücke unter dem Korb sichtbar? | Derselbe Zeitpunkt, dieselbe Größe. Der Stoff hebt sich klar vom Berg ab. |
| 03 Auftrieb | [lift](lift/SESSION.md) | Was ändert die Reserve? | Ein Spieler kann vorhersagen, ob derselbe Heizstoß reicht. |
| 04 Wind | [wind](wind/SESSION.md) | Reichen Band und eine Sonde? | Jemand deutet vor dem Start auf die richtige Rückströmung. |
| 05 Ton | [sound](sound/SESSION.md) | Wie lange hört man nach dem letzten Heizstoß nichts? | Die Steigbewegung wird auch nach dem Verstummen erwartet. |

## Zusammenspiel

Der erste Blick gilt der Schnalle. Erst in der Totale sind Menschen zu sehen. Das Licht kommt von rechts, alle Schlagschatten fallen nach links. Während der Fahrt bleibt der Wagen gleich groß. Der Schnitt vom Halt zum aufgerichteten Ballon überspringt das Auspacken und Vorwärmen. Der Brenner wirkt ausschließlich über das gemeinsame Modell. Die fünf [Bildproben](../09/) halten die Änderungen fest.

**Festgelegt ist der erste Gipfel** aus `game/ridge.webp`. Schnack entscheidet über neues Material für Wagen, Korb und Hülle. Nur vorhandenes Material für Vergleichsproben. Vor neuen Midjourney-Aufträgen erst die Richtung abstimmen. Vor Hochskalierung und Übernahme die Auswahl ausdrücklich festhalten. Kein stiller Austausch. Die Wiedergabe einer Variante ist keine Freigabe.

## Fortsetzen

Zuerst [CLAUDE.md](../../../CLAUDE.md), dann dieses Blatt und das jeweilige SESSION.md lesen. Pro Sitzung nur den zugehörigen Unterordner beschreiben. Jede Probe hält eine Variable fest und ändert eine andere. Variante, Beobachtung, offene Frage und Prüfschritt im eigenen Blatt festhalten. Am selben Einsatz vergleichen. Für unabhängige Änderungen vom aktuellen Stand von `codex/balloon-opening` in einen eigenen Zweig wechseln und jeden sinnvollen Schritt mit Prüfergebnis sichern und pushen. Andere Sitzungen lesen ihre Nachbarn nur. Keine Änderungen an 07, anderen Prototypen oder den gemeinsamen Modulen.

Die Hauptsitzung hält Zeitachse, Oberfläche, Zusammenführung und Freigaben zusammen. Vor der Übernahme die betroffenen Einzeltests und die gemeinsame Bildprobe wiederholen. Keine Veröffentlichung aus den Einzelsitzungen.

## Zuständigkeiten für 09

| Sitzung | Dateien im eigenen Ordner |
| --- | --- |
| Regie | `direction/cuts.js`, `cuts.test.mjs`, `render.js` |
| Bild | `art/strap.js`, `bed.js`, `material.js`, `cylinder.js`, `field.js`, `draw.js` |
| Auftrieb | `lift/launch.js` |
| Wind | `wind/model.js` |
| Ton | `sound/foley.js` |

Die Hauptsitzung hält Eingaben, Zeitskala, Export und die Prüfung des Zusammenspiels zusammen. Die [Midjourney-Auswahl](art/SESSION.md) bleibt außerhalb der Spieldatei. Alle noch offenen Bildentscheidungen betreffen Einzelteile.

## Am Schnittplatz · Studien aus 08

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

Für die [Offline-Prüfung von 09](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/actions/runs/50472478003) die oben genannte Startdatei bauen. Mit Playwright und Chromium `node docs/feel/opening/start.test.cjs Start-09.html` ausführen. Die Prüfschritte umfassen Ablegen, Abbrechen einer Bewegung, Rückkehr zur Ladefläche, Touch, Tastatur, reduzierte Bewegung und beide Beladungen. Im [Vergleich](../09/05-last.webp) stehen nur die Last und die Zeit in Modellsekunden. Die Kamera, die Temperatur und der Heizstoß sind in beiden Durchläufen gleich eingestellt.

```sh
node tests/physics.test.js
node --test docs/feel/opening/direction/cuts.test.mjs
node docs/feel/opening/lift/model.test.cjs
node --test docs/feel/opening/wind/model.test.mjs
node docs/feel/opening/art/audit.cjs
```

[Chromium-Prüfung mit abgeschaltetem Netz](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/actions/runs/50469679994) bei 1280 × 920 und 390 × 844. Mit installiertem Playwright und Chromium ist sie über `node docs/feel/opening/check.cjs Regie-08.html` wiederholbar. Über `CHROME` lässt sich ein eigener Browserpfad angeben. Der Auflösungsbericht weist absichtlich auf die noch fehlenden großen Vorlagen hin. Bildfreigaben, Hörprobe mit Originalton und ein Verständnistest mit neuen Spielern stehen aus.
