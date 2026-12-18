# Albuquerque · Flugbuch

[Albuquerque.zip](Albuquerque.zip) auspacken und `d-albuquerque.html` doppelklicken. [16 Sekunden mit Spielton](Albuquerque.mp4) · [Steuerung und Tests](../../prototypes/d-albuquerque/README.md) · [Spielgefühl einstellen](../../prototypes/d-albuquerque/game/tuning.js)

![Der Ballon am Start. Auf der Fahrkarte und im Tal stehen Kreuz, Schlüssel und Fahne.](Start.jpg)

Ausgangspunkt ist [0b1af4d](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/commit/0b1af4de9fc5be8a8cc6821fdcb0e117d5b68bc9). [Erster Chromium-Flug](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/actions/runs/50334664229), 960 × 540. Im Test erst P, dann Leertaste für 1,84 s, loslassen, S und R. Zusätzlich habe ich Tastenfolgen direkt durch die Simulation laufen lassen.

## Die fünf größten Hürden, nach Dringlichkeit

1. **Der Startzettel verdeckt den Spieler und das Ziel.** Nach dem Start liegt „Hier landen“ quer über der Hülle. Der Knopf zum Abheben wechselt nur die Ansicht. Ein kurzer Druck lässt den Korb am Boden.
2. **Der Brenner quittiert einen gefährlich langen Impuls kaum.** Nach 2,2 s Dauerfeuer war ich nach fünf Sekunden bei 70 m und nach zehn bei 202 m. Schon vor dem Kreuz fuhr ich rückwärts. Den Nachlauf sieht man erst zu spät.
3. **Wind, Bewegung und Ziel sind drei getrennte Suchaufgaben.** Der Zielpfeil liegt über der Windleiter, der Steigmesser am anderen Rand. Beim Sofortstart bleibt die Leiter leer. Die Striche im Himmel haben keine Pfeilspitzen.
4. **Das Zeitfenster passt zum Computer.** Der Musterflug braucht 98,5 s. Das Kreuz erlaubt bei voller Fahrt knapp eine Sekunde, der Schlüssel etwa 0,3 s und nur vier Höhenmeter. Wer verfehlt, hat kaum eine Chance auf Korrektur.
5. **Treffer, Bruchlandung und Neustart hängen zeitlich auseinander.** Ein winziger Lichtpunkt steht für den Schlüssel. Die Effekte laufen im Zeitraffer, die Ergebniskarte wartet 2,6 s und alte Schlagzeilen überleben R. Beim Anflug fehlt die Vorwarnung.

Die Messungen sind technische Spieltests. Wie schnell jemand ohne Vorwissen die Route versteht, muss am Menschen geprüft werden.

## 1 · Ein Druck hebt ab

[Vorher und nachher](01.mp4) · [Änderung](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/commit/41c061c295ebd28de18cfee48de0afd49ed7a876) · [Playwright](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/actions/runs/50335809106)

Vier Sekunden vor und vier nach dem Umbau. P nach 0,4 s, die Leertaste von 2 bis 3 s. Die Titelseite ist jetzt schon das Spielfeld. Der Marker fällt als kleine Schleife zum Kreuz. Die drei Symbole ersetzen die doppelte Aufgabenliste. Die Bergketten haben eigene Schnittränder, Schatten und Tiefen. Auch bei 390 × 844 bleiben Korb, Ziel und Knöpfe getrennt.

Die erste Sonde steigt nach 0,55 s von selbst, P schickt weitere. Kein Zwangsstart. Der Startknopf heizt für 8,6 simulierte Sekunden, ein geöffnetes Ventil bricht den Stoß ab. Der Korb bekommt keinen künstlichen Schubs.

Die sieben Vergleiche sind stumme Playwright-Aufnahmen mit 10 Bildern pro Sekunde, von 960 × 540 auf 768 × 432 verkleinert. Zuerst läuft der alte Stand, dann der neue. Die Vergleiche 1 bis 3, 6 und 7 verwenden dieselben Tastenfolgen. Für 4 und 5 sind die Vorführungen am selben Ereignis geschnitten. Jeder Stand läuft im eigenen Spieltempo.

## 2 · Nachlauf sichtbar machen

[Vorher und nachher](02.mp4) · [Änderung](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/commit/1f6f2aba13d816c14e4c2ce72297fcb0cf32f321) · [Playwright](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/actions/runs/50336267973)

Der zweite Brennerstoß beginnt nach 1,6 s und endet bei 2,24 s. Dann fallen ein Sack und kurz darauf öffnet das Ventil. Die Flamme zündet mit einem kurzen tiefen Ton, zwei gefilterten Rauschanteilen, Licht und einer sich spannenden Hülle. Beim Ablassen steigen helle Streifen aus der Krone auf. Das Geräusch und der Rückstoß des abgeworfenen Sacks kommen sofort.

Der gepunktete Pfeil ist die Korbposition in 3,25 s, wenn man jetzt loslässt. Eine Kopie des Zustands durchläuft dieselbe Ballonphysik samt Wind und restlichem Startstoß bis zum Aufsetzen. Ein Regressionstest prüft Vorhersage, unveränderten Originalzustand und das sofort reduzierte Gewicht bei stetiger Geschwindigkeit.

## 3 · Wind und Fahrt auseinanderhalten

[Vorher und nachher](03.mp4) · [Änderung](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/commit/f1a4bdb328b1d6dd5b1bcb31c0be0e31978bedf9) · [Playwright](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/actions/runs/50336775231)

P, dann ein bewusst zu langer Brennerstoß. Die helle Lasche zeigt den Wind am Korb, die farbigen Sprossen bewahren die Messungen der Sonde. Im Bild markieren gefiederte Striche die Strömung. Die gelbe Waagrechte am Korb wird in der ruhigen Schicht zum Strich. Der senkrechte Pfeil zeigt Steigen und Sinken, die Punktspur die tatsächliche Weiterfahrt. Beide können beim Schichtwechsel sichtbar vom Wind abweichen. Ein Intervall steigt oder fällt beim Wechsel. Das Ziel bleibt neben der Leiter sichtbar.

## 4 · Die Box in einer guten Minute

[Vorher und nachher](04.mp4) · [Änderung](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/commit/b4d0b195968cdd01d06038b6383f48ac0f45fad4) · [Playwright](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/actions/runs/50337659466)

Der Film vergleicht dieselbe Aufgabe in der Vorführung, jeweils am Abwurf ausgerichtet. Wegen der unterschiedlichen Zeiten und Manöver unterscheiden sich hier die Tastenfolgen. Der Musterflug braucht jetzt 73,2 s einschließlich der Erkundung. Die Physik rechnet in festen Schritten, die Uhr läuft sechsfach. Das Kreuz ist ein breites Stoffband, der Schlüssel hängt in einem sichtbaren Fangring. Die neue Wiese erlaubt eine Korrektur im unteren Wind.

Mit Flughilfe blinkt der Marker kurz vor dem berechneten Abwurf. Der Spieler wirft selbst. Brenner und Ventil dosieren einen Stoß, wenn man beim Aufleuchten drückt. Die Hilfe bedient keine Taste von selbst. Ein weiterer Druck übernimmt die Steuerung. „Freie Fahrt“ schaltet die Dosierung nach dem Start und die Hinweise ab. In beiden Fällen muss der Ballon mit dem Höhenwind umkehren. Die Vorführung benutzt dieselben Signale mit 0,54 s Reaktionszeit. Die Tests prüfen das Ergebnis bei verschiedenen Bildraten.

## 5 · Ein Schlüssel im Korb

[Vorher und nachher](05.mp4) · [Änderung](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/commit/60c18547f7548dabde0beb4122b178d2964f2ed5) · [Playwright](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/actions/runs/50338765574)

Die beiden Fahrten zeigen denselben Moment am Pfahl. Die Kamera folgt mit getrennten Zeitkonstanten für Bewegung und Zoom. Beim Abwurf holt sie den Boden mit ins Bild. Der Schlüssel dreht sich aus dem Ring in den Korb. Ein aufsteigender Dreiklang, ein heller Kreis und Papierschnipsel markieren den Fang. Die Effekte laufen in Bildschirmzeit.

Nahe an Fluss, Leitung oder Flugzeug und beim zu schnellen Sinken kurz vor dem Boden setzen ein Puls und eine rote Randtönung ein. Der Korb ruckt je nach Aufprall, bei Bruchlandungen fliegt der Hut weiter. Bei reduzierter Bewegung bleibt die Kamera erschütterungsfrei. Die Ergebniskarte unterscheidet beim Kreuz und beim Pfahl Randtreffer von mittigen und bewertet die Landung. R löscht auch ausstehende Töne und Meldungen. Die Karte kommt nach 1,42 s, der Neustart funktioniert sofort.

## 6 · Nachprüfung des Starts

[Vorher und nachher](06.mp4) · [Änderung](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/commit/1e1ff623cf6799ca1a3d4e8d02bd667c20228672) · [Playwright](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/actions/runs/50339788146)

Im ersten Bild war der Ring noch leer. Jetzt finden sich Kreuz, Schlüssel und Fahne schon vor dem Abheben in der Landschaft wieder. Der nächste Schritt ist auf der Fahrkarte farbig hinterlegt. Nach einem Treffer am Kreuz bleibt der Boden noch 0,69 s im Bild.

Die beiden vollständigen Chromium-Flüge mit Tastatur (1280 × 720) und Touch (390 × 844) verwenden die sichtbaren Hinweise, ohne den Spielzustand auszulesen. Beide erreichten nach 69,16 s ab Abheben die Karte mit drei Sternen. Die Version auf dem schmalen Bildschirm ist die eigenständige HTML-Datei. Geprüft wurden auch der nächste Start und das Nachfüllen der drei Säcke.

## 7 · Zwei Fassungen derselben Strecke

[Vorher und nachher](07.mp4) · [Integration](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/commit/0723fd0ac63dfe4a99290a25234dbe553bfeac2c) · [Playwright](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/actions/runs/50352694637)

Die Serverfassung der Ausgangsbranche kam während der Arbeit hinzu. [6d9ff8e](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/commit/6d9ff8eb9a6ec5c603b62c5df44de2a3bbfed15f) ist als zweiter Elternstand in den neuen Zweig eingeflossen. Beide Varianten verwenden dieselben Flugregeln und dieselbe Kamera. Beim Doppelklick läuft die gezeichnete Kulisse mit dem ruhigen Windprofil. Über HTTP stehen die vorhandenen Bildplatten, das Parallaxemodul und das orts- und zeitabhängige Albuquerque-Profil zur Verfügung. Eine laufende Fahrt behält ihr Windfeld.

![Anflug aufs Kreuz in der Serverfassung](Anflug.jpg)

## Was die Tests zeigen

[Offline und beide Eingabearten](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/actions/runs/50352694637) · [Server und Tonspur](https://github.com/branzonsmith-ship-it/heissluftballon-simulation/actions/runs/50353111541)

Der Zusammenschnitt zeigt sechs Ausschnitte aus einer Tastaturfahrt mit Flughilfe in der Offline-Fassung. Playwright zeichnet 25 Bilder pro Sekunde auf. Die Web-Audio-Knoten laufen für die Aufnahme auf derselben Uhr wie das Bild. Der fertige Film enthält die Klänge des Spiels. Die Vergleichsfilme sind stumm.

| Prüfung | Beobachtung |
| --- | --- |
| Unterschiedliche Reaktionszeiten in der Offline-Fassung | 14 von 15 Läufen mit drei Sternen. Bei 50 Hz wurde auf jedes Signal mit derselben Verzögerung von 0 bis 1,4 s reagiert, in Schritten von 0,1 s. Bei 1,4 s blieben zwei Sterne. |
| Freie Fahrt | Ein Flug mit festgehaltenen Druckzeiten und ohne Hilfe trifft beide Ziele mittig und landet nach 67,7 s sanft auf der Wiese. |
| Fehlversuch | Nach sechs Sekunden das Ventil dauerhaft geöffnet, beim Aufprall die Karte abgebrochen. Nach R bleiben Startfeld und alle drei Säcke erhalten. |
| Windprofil mit Böen | In der Vorführung bei 25, 30, 50, 60 und 120 Hz jeweils drei Sterne in 76,32 bis 76,43 s einschließlich der Erkundung. Die fünf Startwerte ändern den Verkehr, das Windprofil bleibt gleich. |
| Serverfassung im Browser | Eine vollständige Tastaturfahrt anhand der sichtbaren Knöpfe. Nach 72,04 s ab Abheben stehen drei Sterne auf der Karte. Der Test zeichnet auf dem Server nur einzelne Bilder und ist keine Messung der Bildrate auf echten Geräten. |
| Allgemeine Tests | Struktur, Physik, Lektionen, Wind und Parallaxe laufen durch. |

Als Nächstes fünf Erstspieler ohne Einweisung beobachten. Nach zehn Sekunden sollen sie zeigen, wohin der Marker muss. Pro Person den ersten Dreier, freiwillige weitere Starts und die Präzision in der fünften Runde festhalten. Ein fester Reaktionszeitversuch misst weder Verständnis noch Lust auf eine weitere Runde.
