# Fairwilly Relaunch

Entwurf für die neue Website von Fairwilly (fairwilly.de). Reines HTML, CSS und JavaScript, ohne Framework.

Vorschau: https://willautzkat.github.io/fairwilly_relaunch/

## Aufbau

| Ort | Inhalt |
|---|---|
| `quelle/` | der Inhalt jeder Seite als eigene Datei, dazu `kontakt-block.html` (Kontakt und Fuß, steht auf jeder Seite) |
| `bauen.py` | setzt die Seiten zusammen: Kopf, Menü, Inhalt, Kontakt. Hier stehen auch Titel, Beschreibung und Adresse jeder Seite. |
| `css/style.css` | alle Stile, Design-Werte als Custom Properties in `:root`. `bauen.py` schreibt sie verkleinert direkt in jede Seite. |
| `js/main.js` | DSGVO-Szene, Menü, Formular, Einblenden |
| `js/linien.js` | zeichnet alle bewegten Linien, möglichst in einem eigenen Rechenstrang neben der Seite |
| `js/ki.js` | die Vorführungen der KI-Seite |
| `pixel.py` | zeichnet alle bewegten Pixel-Icons (`assets/pixel-*.svg`) |
| `js/*.min.js` | verkleinerte Fassungen, entstehen durch `bauen.py`. Nicht von Hand bearbeiten. |
| `quelle/logo.svg` | das Logo im Menü, mit den Teilen für die Animation. Einzeln liegt es als `assets/logo-fairwilly.svg`, `…-dunkel.svg` und `symbol-fairwilly.svg`. |
| `assets/` | Logo, Bilder (WebP in mehreren Größen), Schriften (lokal, kein Abruf bei Google), Vorschaubild |
| `index.html` und die Ordner `dienstleistung/`, `projektreferenzen/`, `ueber-uns/`, `kontakt/` | die fertigen Seiten. Sie entstehen durch `bauen.py` und werden nicht von Hand bearbeitet. |
| `llms.txt` | Kurzprofil für KI-Suchen |

## Ändern

1. Text oder Aufbau in `quelle/` ändern, Stile in `css/`, Verhalten in `js/`.
2. `python3 bauen.py` ausführen, auch nach Änderungen an `css/` und `js/`. Das Skript braucht nur Python 3. Mit `pip install rjsmin` werden die Skripte zusätzlich verkleinert.
3. Lokal ansehen: `python3 -m http.server 8000`, dann `http://localhost:8000` öffnen.

In den Quelldateien stehen Links als `{{u:ordner/}}` und Dateien als `{{a:assets/…}}`. Das Skript macht daraus die passende Adresse für jede Seite.

## Seiten und geplante Adressen

| Seite | Ordner in der Vorschau | geplante Adresse auf fairwilly.de |
|---|---|---|
| Start | `/` | `/de/` |
| Leistungen | `/dienstleistung/` | `/de/dienstleistung/` |
| Headless CMS | `/dienstleistung/headless-cms/` | `/de/dienstleistung/headless-cms.php` |
| DSGVO-Report | `/dienstleistung/dsgvo-report/` | `/de/dienstleistung/dsgvo-report.php` |
| Referenzen | `/projektreferenzen/` | `/de/projektreferenzen/` |
| Über uns | `/ueber-uns/` | `/de/ueber-uns/` |
| Kontakt | `/kontakt/` | `/de/kontakt/` |

Die geplanten Adressen stehen als `canonical` in jeder Seite. Sie sind ein Vorschlag und richten sich nach den Adressen der heutigen Website, damit deren Platzierung bei Google erhalten bleibt.

## Livegang

- `python3 bauen.py --live ORDNER` baut die Fassung ohne Suchmaschinen-Sperre, mit `robots.txt` und `sitemap.xml`.
- Die Vorschau bei GitHub Pages bleibt für Suchmaschinen gesperrt (`noindex`).
- Vor dem Livegang nötig: Weiterleitungen für alle alten Adressen, Anschluss des Rückruf-Formulars, Freigabe von Texten, Preisen und Zahlen.
