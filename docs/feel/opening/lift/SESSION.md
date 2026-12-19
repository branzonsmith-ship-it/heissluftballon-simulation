# Auftrieb · Was trägt der Boden noch?

Hier weiterarbeiten, wenn sich die Frage um Beladung, Brenndauer oder die Waage dreht. Nur diesen Ordner bearbeiten. Das Spiel, die gemeinsame Physik und die Bildgestaltung bleiben unverändert.

Der Versuch beginnt draußen mit vollständig gefüllter, aufgerichteter Hülle. Volumen, Besatzung und 8 °C Außenluft stammen aus dem Modell von Prototyp D. Bei 59 °C Starttemperatur trägt die Hülle rund 540 kg. Mit drei Säcken muss sie 545 kg heben. Die Waage unter dem Korb zeigt zunächst nur 5,2 kg an. Den Rest trägt bereits die Luft.

**Erste Gegenprobe.** Einen Sack ausladen. Mit derselben Anfangstemperatur und ausgeschaltetem Brenner steigt der Korb 2,18 m hoch und setzt nach 40,55 Modellsekunden auf. Mit nur einem Sack steigt er nach 30 s durch 13,76 m und nach 60 s durch 28,90 m. Er steigt dann noch immer. Die Luft kühlt während aller drei Versuche ab.

**Nächste Probe.** Mit drei Säcken 1,5 s heizen. Die Anzeige fällt, noch während der Korb am Boden steht. Die größte Höhe von 0,93 m erreicht er lange nach Brennschluss. Können Spieler beim nächsten Anlauf abschätzen, wann sie das Feuer löschen müssen?

## Prüfen

Im Projektstamm `node docs/feel/opening/lift/model.test.cjs` ausführen. Die Ladereihenfolge steht im Test. `LiftStudy.run({bags: 3, celsius: 59, burn: 0})` beginnt für jeden Versuch neu. Keine Höhenhilfe. Die Physik läuft mit 60 Schritten pro Modellsekunde. Die Messreihe enthält zehn Punkte pro Sekunde und endet beim ersten Aufsetzen oder nach 60 s. Bei einer Landung zwischen Messpunkten kommt das letzte Bild hinzu.

Die Probe ist bestanden, wenn sich bei gleicher Ausgangstemperatur allein durch die Masse die Abhebegrenze verschiebt. Beim Ausladen ändert sich die Kraft sofort. Die Geschwindigkeit bleibt im Moment der Änderung gleich. `peak` gilt nur für den beobachteten Zeitraum. `ground` gibt die Stützkraft als Waagenanzeige in kg wieder.
