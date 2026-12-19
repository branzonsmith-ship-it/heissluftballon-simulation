# Auftrag C: UX-Review für Laien (Bericht, kein Code)

> Diesen ganzen Text zusammen mit den Screenshots an ein multimodales Modell geben. Die Screenshots
> erzeugt jemand aus dem Team mit `node tools/screenshots.js` (Ordner `screenshots/`, je 12 Bilder für
> Laptop und Handy). Wenn das Modell selbst einen Browser bedienen kann: Link zur Seite statt Screenshots.

## Worum es geht
Ein Lehrspiel zur Wissenschaftskommunikation: **Menschen ohne Physik- oder Chemiekenntnisse** sollen
verstehen, warum ein Heißluftballon fliegt. Die Kernidee: Warme Luft hat weniger Teilchen pro Kubikmeter,
ist also leichter. Die Hülle voll warmer Luft wiegt weniger als die kalte Luft, die sie verdrängt, deshalb
steigt sie. Oben ist auch die Außenluft dünner, deshalb gibt es eine Gipfelhöhe.

Das Spiel besteht aus sieben Tafeln (Levels) im Stil eines alten Kupferstichs. Jede führt eine Idee und
höchstens ein neues Werkzeug ein. Die nächste öffnet sich erst nach gemeisterter Aufgabe:

| Tafel | Idee | neues Werkzeug / neue Anzeige | Aufgabe |
|---|---|---|---|
| I Warme Luft | warme Luft ist dünner | Flamme (gedrückt halten), Luftteilchen, Luft-Waage (Fig. 2) | abheben |
| II Gleichgewicht | Auftrieb gegen Gewicht, Trägheit | Kraftpfeile A und B, Zielband | 20 s zwischen 150 und 250 m schweben |
| III Ventil | Luft ablassen | Ventil (V) | sanft landen (< 1,5 m/s) |
| IV Last | mehr Gewicht braucht mehr Hitze | Regler „Menschen an Bord“ | mit 5 Menschen abheben |
| V Wetter | der Unterschied innen/außen zählt | Regler „Wetter“, Thermometer (Fig. 3) | bei 34 °C unmöglich, Wetter ändern |
| VI Höhe | oben ist die Luft dünner | Höhenskala, Zeitraffer 10× | Gipfelhöhe erreichen |
| VII Freie Fahrt | alles zusammen | Wind, Hüllengröße, Zeit | keine |

Gestaltungsziele des Teams: **wenig Text, wenig Knöpfe, Schritt für Schritt, nichts zeigen, was noch nicht
dran ist.** Ein Erzähler-Satz unten („Fig. 1. …“) beschreibt live, was passiert und warum.

## Deine Aufgabe
Spiel die Tafeln in Gedanken (oder im Browser) als **neugierige Person ohne Vorwissen** durch, etwa
16 Jahre alt oder 70, ungeduldig, auf einem Laptop und auf einem Handy. Beurteile jede Tafel:

1. **Erster Blick (3 Sekunden):** Wohin schaut man zuerst? Ist klar, was man tun soll?
2. **Verstehen:** Wird die Idee der Tafel klar, *ohne* die Texte zu lesen? Mit Texten? Welche Wörter oder
   Anzeigen verwirren (z. B. „Auftrieb“, kg-Angaben, die Waage)?
3. **Überforderung:** Was ist zu viel auf einmal? Was lenkt ab?
4. **Rückmeldung:** Merkt man, dass die Eingabe wirkt? Merkt man Fortschritt und Erfolg?
5. **Lesbarkeit:** Kontrast, Schriftgröße, überlappende Elemente, Handy-Ansicht.
6. **Stil:** Trägt der Kupferstich-Look, oder wirkt er stellenweise modern, billig oder unleserlich?

## Was du ablieferst
Einen Bericht in Markdown, **keinen Code**, gegliedert so:

```
## Die drei wichtigsten Probleme
(je: was, wo (Tafel + Screenshot-Name), warum es Laien stört, konkreter Vorschlag)

## Tafel für Tafel
### Tafel I …
- Beobachtung → Vorschlag   (Schweregrad: hoch / mittel / niedrig)

## Was gut funktioniert und bleiben sollte

## Ideen für spätere Tafeln oder Aha-Momente
```

Vorschläge bitte **konkret und umsetzbar** („Die Luft-Waage erst nach 5 s Heizen einblenden, damit der
Blick zuerst auf den Ballon geht“), nicht allgemein („mehr Klarheit“). Wo du unsicher bist, weil man es nur
bewegt sieht, sag das. Halte dich an die Gestaltungsziele oben; wenn du einem widersprichst, begründe es.

Der Bericht kommt als GitHub-Issue mit dem Label `idee` ins Repo
https://github.com/branzonsmith-ship-it/heissluftballon-simulation – das Team leitet daraus Aufgaben ab.
