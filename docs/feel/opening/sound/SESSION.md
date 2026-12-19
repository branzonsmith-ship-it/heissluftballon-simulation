# Ton · Abheben in der Stille

## Musik auf der Reise

Der [Schnittplan](album.cjs) ordnet Brian Enos *Another Green World* den drei Schauplätzen aus Flug 07 und einem eigenen Langstreckenfinale zu. Die Zuordnung zu den einzelnen Momenten ist ein Entwurf. Die Spielprobe 11 hat nur den ersten Schauplatz. Der Plan erzeugt keine zusätzlichen Flüge und lädt keine Musik ins Spiel.

Die gesungenen Stücke liegen in den Pausen. Beim Blick auf die Sonde bleibt offen, welches Wetter den Heimweg erlaubt. Beide Morgen bekommen dasselbe Stück, sobald die Entscheidung gefallen ist.

„The Big Ship“ bleibt der letzten Langstrecke vorbehalten. Vorschlag für den Einsatz ist der Moment, in dem man die letzte vertraute Wiese unter dem Korb vorbeiziehen lässt. Die Aufnahme läuft einmal. Der Flug darf länger dauern als das Stück.

## 11 · Tiefflug

Vier kurze Klänge für Zündung, Flamme, Ventil und Bodenkontakt. Bei verborgenem Tab verstummen die Quellen. Kein Klang für eine Zahl auf dem Bildschirm.

Für die private Hörprobe zum Titelstück „Another Green World“ erzeugt `export.cjs` einen eigenen lokalen Schnittplatz. Das Werkzeug prüft die gewählte Datei im Browser und speichert die Aufnahme unverändert in einer Kopie des Spiels. Keine Übertragung, keine nachträgliche Auswahl im Spiel. Die Freigabe und die Mischung sind offen.

Die Aufnahme beginnt am Anfang des Stücks, sobald das Flugmodell zum ersten Mal den Bodenkontakt verliert. Ein einziger Durchlauf trägt über kurze Versuche hinweg. M schaltet Musik und Geräusche gemeinsam stumm. Tabwechsel halten die Tonuhr an. Pegel und Blenden stehen in `PassSettings.music` in `tuning.js`. Die Tests prüfen den Signalweg mit einer stummen WAV-Datei. Sie beurteilen weder Lautheit noch musikalischen Einsatz der Originalaufnahme.

## Archiv 10 · Steigversuch

Der neue Export verwendet nur den kurzen Zündkontakt und das Brennerrauschen. Der Schnitt erfolgt im Geräusch. Der erste deutlich sichtbare Luftspalt unter dem Korb folgt in der Stille.

## Archiv 09 · Kleine Geräusche

`foley.js` erzeugt einen kurzen Metallschlag, einen tieferen Aufsetzton und gefiltertes Rauschen für Fahrt und Brenner. Kein Ton vor dem ersten Handgriff. M schaltet stumm. Nach der Flamme hört man das Steigen nicht. Beim nächsten Hörvergleich nur den Verschluss durch eine echte Nahaufnahme ersetzen und bei gleicher Lautstärke vergleichen.

## Hintergrund · 08

**Hörprobe.** Erst die Luft in der Hülle hören, dann den Brenner. Wenn sich der Korb vom Boden löst, ist das Feuer schon aus. Die Pause gibt dem Blick Zeit, den Spalt unter dem Korb zu entdecken.

| Zeit im Film | Aufnahme | Schnitt |
| --- | --- | --- |
| 0–6 s | Vorbeifahrt auf trockenem Kies, Stereo vom Wegrand | Wagen von rechts bis knapp rechts der Mitte. Letztes Einfedern bei 5,76 s. |
| 6–10 s | Zurröse am Heck, Weidenkorb auf Sand, Nylonbahn am Boden | Der Wagen steht. Die Öse fällt erst bei 6,43 s um. Einmal. Korb bei 7,16 s, Stoff ab 8,13 s nach links. |
| 10–16 s | Durchgehender Ventilator mit Anlauf und Auslauf, Stoff getrennt | Lüfter bleibt rechts. Links schlagen zwei Falten bei 11,45 und 13,71 s aus. |
| 16–21 s | Brenner aus Zuschauerperspektive mit hörbarem Ventilschluss | Kurzer Anschlag, darunter tiefes Rauschen. Bei 21 s aus. |
| 21–24 s | Stille | Beim ersten Licht unter dem Korb bleibt der Ton weg. |
| 24–30 s | Kurzes Knarzen im Korb, leiser Platzton aus der Totalen | Korbrand bei 24,26 s. Die Bodenatmosphäre entfernt sich. |

## Weiterarbeiten

Diese Sitzung besitzt nur `docs/feel/opening/sound/`. Die Zeitpunkte folgen dem 30-Sekunden-Storyboard. Sie sind keine festen Verzögerungen für die spätere Simulation. Dort soll die Brennerspur am tatsächlichen Ventilschluss enden. Der Zeitpunkt des Abhebens gehört der Physik.

Die synthetische Skizze in `study.js` startet stumm. Nach einer bewussten Tonwahl einmal `const ton = FieldSound.create()` anlegen. Mit `ton.play(t)` ab Filmsekunde t starten oder springen. Bei Pause, Verlassen oder ausgeblendetem Fenster `ton.stop()` aufrufen. Eine Instanz weiterverwenden. Der erste Aufruf von `play` berechnet die Stereospur, weitere Aufrufe verwenden denselben Puffer.

Für die erste Originalfassung alle Geräusche einzeln mit Vor- und Nachlauf in 48 kHz / 24 Bit aufnehmen. Zusätzlich eine Minute leeren Platz. Zwei exakt 30 s lange Stereomischungen mit identischem Pegel ausspielen. A behält die Stille, B lässt den Platzton über den Brennerschluss hinweg stehen. Zur Probe die gewählte lokale Datei über den Dateidialog einlesen, mit `decodeAudioData` dekodieren und anstelle des Puffers aus `render` einsetzen. Originale bleiben lokal.

**Abnahme.** Eine Person sieht den Film einmal und zeigt anschließend auf der Zeitleiste das Ende des Heizens und den Beginn des Steigens. Erkennt sie zwei verschiedene Momente? Danach dieselbe Probe ohne Ton. Die Bewegung muss auch dann lesbar bleiben.

## Lokale Arbeitskopien

Der manuelle Befehl `node docs/feel/opening/sound/references.cjs --yt-dlp` setzt ein installiertes yt-dlp voraus. Er fragt die 14 verlinkten Albumfassungen als M4A an. Nur für freigegebene Arbeitskopien verwenden. Vorhandene Aufnahmen bleiben stehen. Fehlende Aufnahmen werden am Ende gemeldet. Die Dateien landen in `dist/tonspur/album`. Nur bei vorhandenem Titelstück wird daneben eine vertonte Kopie des Tiefflugs erstellt. Keine Aufnahme gehört ins Repository oder in die Testartefakte.

Spiel, Schnittplatz und CI rufen diesen Befehl nie auf. Der Test verwendet lokale Ersatzdaten. Das Abrufen und Abhören der tatsächlichen Aufnahmen erfordert einen getrennten Durchlauf.
