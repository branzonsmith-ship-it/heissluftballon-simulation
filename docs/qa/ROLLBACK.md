# Veröffentlichen und Zurückrollen

Nichts hier läuft von selbst. Diese Sitzung hat nichts veröffentlicht und `pages.yml` nicht verändert.

## Grundsatz

Veröffentlicht wird nie ein frischer Bau, sondern genau der Ordner, den der Workflow **Freigabekandidat** geprüft und als Artefakt `kandidat-<Version>` abgelegt hat. Die Version ist Commit-Datum plus Kurzhash, zum Beispiel `20261219-9ae4acc`, und steht in jeder HTML-Datei (`<meta name="hb-build">`) sowie in `manifest.json` mit Prüfsummen aller Dateien.

## Veröffentlichen (Vorschlag, noch nicht eingerichtet)

1. Actions → **Freigabekandidat** von Hand starten. Er scheitert, solange ein Mangel mit `blocks_release: true` offen ist (heute D-001, D-002, D-004).
2. Bericht `bericht-<Version>/report.html` lesen. Artefakt `kandidat-<Version>` herunterladen und ausprobieren.
3. Ein Mensch gibt frei: Tag `release-<Version>` auf den Commit setzen und den Kandidaten als ZIP an ein GitHub-Release hängen.
4. Ein eigener Workflow `publish.yml` (noch zu schreiben, nur `workflow_dispatch`, Eingabe = Version, die man abtippen muss) lädt genau dieses ZIP, vergleicht `SHA256SUMS` und übergibt den Ordner an `actions/deploy-pages`. Zusätzlich in Settings → Environments → `github-pages` einen Pflichtprüfer eintragen. Ohne diesen Eintrag schützt die Umgebung nichts.

`pages.yml` veröffentlicht heute bei jedem Push auf `main` ungeprüft und unvollständig (D-002). Vorschlag: durch Schritt 4 ersetzen. Das ist eine Entscheidung für Schnack.

## Zurückrollen

1. Letzte gute Version bestimmen: jüngstes `release-*`-Tag, dessen Bericht grün war.
2. `publish.yml` mit dieser Version starten. Es wird das damals geprüfte ZIP veröffentlicht, nichts wird neu gebaut. Dauer: ein Workflow-Lauf.
3. Gegenprobe: veröffentlichte Seite öffnen, `document.querySelector('meta[name=hb-build]').content` muss die alte Version zeigen.
4. Ursache auf einem Zweig beheben, neue Prüfung dazu, neuer Kandidat. Den fehlerhaften Stand nicht durch Zurücksetzen von `main` verstecken.

Solange `publish.yml` fehlt, geht derselbe Weg von Hand: ZIP des Release entpacken, `sha256sum -c SHA256SUMS`, Ordner weitergeben. Artefakte verfallen nach 90 Tagen, Release-Anhänge nicht. Deshalb gehört jeder freigegebene Kandidat an ein Release.
