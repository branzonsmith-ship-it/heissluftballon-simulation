# Übergaben an andere KI-Sitzungen

Jede Datei hier ist ein **in sich geschlossener Auftrag**. Ihr kopiert ihn ganz in eine neue Sitzung
(Claude Code, ein anderes Modell, egal welches Konto) und gebt ihr Zugriff auf dieses Repo bzw. die
Screenshots. Die Sitzung braucht sonst keinen Kontext.

| Auftrag | Für wen | Ergebnis |
|---|---|---|
| [A – Kupferstich-Grafik](a-grafik-kupferstich.md) | starkes Coding-Modell mit viel Budget | PR mit Code |
| [B – Physik prüfen](b-physik-pruefen.md) | Coding-Modell mit Websuche | PR mit Code, Tests, Quellen |
| [C – UX-Review](c-ux-review.md) | multimodales Modell, das Bilder gut liest | Bericht als Issue, **kein Code** |

A und B berühren getrennte Dateien und können parallel laufen. C kann jederzeit laufen und liefert
Futter für A und für neue Tafeln.

Regel für alle: **jede Änderung sofort committen und pushen** (auf den eigenen Branch), damit nichts
in einer Sitzung verloren geht und die anderen den Stand sehen.
