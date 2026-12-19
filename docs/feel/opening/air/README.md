# Ein Instrument bis 33 km

Die Spielaufgabe ist eine Messung bei 33 km über Meer. Eine Eingabe verändert die Menge Helium. Die schwere, kleine Sonde bleibt liegen. Eine mittlere Füllung kann die Höhe rechtzeitig erreichen. Viel Gas bringt anfangs Tempo, aber der Ballon erreicht seine Dehngrenze weiter unten. Der Zeitpunkt der Messung entscheidet. Ein späterer Hüllenriss löscht die Daten nicht.

## Modell und Geltung

- `Column.air(z)` akzeptiert geometrische Meter über mittlerem Meeresspiegel von 0 bis 86 000. Die sieben Gradienten gelten in **geopotentieller** Höhe. Der Druck wird von jeder Grenze stetig weitergerechnet. Für 80 bis 86 km korrigiert Tabelle 8 die kinetische Temperatur. Die Dichte folgt aus der Molekularskalentemperatur. Wind ist kein Ergebnis der Standardatmosphäre.
- Der Start bezieht sich auf die Geländehöhe von Albuquerque International Sunport. Die Vorlage ist ein idealisiertes trockenes Profil. Es liegen weder Beobachtungen für diesen Morgen noch eine Freigabe zur Flugplanung zugrunde.
- Die geschlossene Sonde verdrängt Luft, während ihr Volumen mit T/p wächst. Der Gasinhalt bleibt erhalten. Außenluft und Helium haben im Modell dieselbe Temperatur und denselben Druck. Eigenmasse einschließlich Instrument und Hülle, Widerstand, Zusatzmasse, Batteriedauer und Reißdurchmesser sind Spielparameter. Strahlung, endliche Wärmeleitung, Latexspannung, Leckage, Niederschlag und Vertikalwind fehlen.
- `Sonde.ceiling` errechnet für die Heißlufthülle bei konstantem Volumen die erste Höhe ohne statischen Auftriebsüberschuss. Für 2.800 m³, 520 kg und durchgehend 120 °C sind das etwa 9,54 km über Meer. Das ist eine Vergleichsgröße unter Modellannahmen. Brennstoffvorrat, Brennerleistung, Sauerstoffversorgung und Betriebsgrenzen lassen sich daraus nicht ableiten.
- `node docs/feel/opening/air/column.test.cjs` vergleicht veröffentlichte Schichtgrenzen, die hydrostatische Ableitung, Halbierung des Zeitschritts, Hüllenriss und vier Versuchsausgänge. Die Rechenprobe belegt keine Vorhersagegüte in realem Wetter.

## Quellen

- [NOAA, NASA und USAF, U.S. Standard Atmosphere 1976, Teil 1, besonders Tabelle 8](https://www.ngdc.noaa.gov/stp/space-weather/online-publications/miscellaneous/us-standard-atmosphere-1976/us-standard-atmosphere_st76-1562_noaa.pdf)
- [NASA/TM-2005-213659, Anhang A, Tabelle A1](https://ntrs.nasa.gov/api/citations/20050207438/downloads/20050207438.pdf#page=39)
- [NWS, Radiosonde Observations](https://www.weather.gov/upperair/factsheet) beschreibt die Expansion und typische Maße. Das Versuchsgerät ist fiktiv.
- [NWS, TAF Sites, KABQ, 5.354,9 Fuß](https://www.weather.gov/media/aviation/NWS%20TAF%20Sites.pdf#page=5)

Die Zusatzansicht nimmt an jeder Höhe ein gleich großes Probenvolumen von (20 nm)³. Der Schätzwert N = pV/(kT) verwendet die [Boltzmann-Konstante von NIST](https://physics.nist.gov/cuu/Constants/Value/k.html). Die Punkte geben den gerundeten Mittelwert an. Sie verfolgen keine Moleküle. Im idealen Grenzfall mit T innen = T außen und p innen = p außen kürzt sich der Faktor p/T aus der verdrängten Masse der Heliumsonde. Die Heißlufthülle hat dagegen ein begrenztes Volumen.
