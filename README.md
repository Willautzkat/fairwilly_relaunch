# Fairwilly Relaunch

Entwurf für die neue Website von Fairwilly (fairwilly.de). Reines HTML, CSS und JavaScript, ohne Framework und ohne Build-Schritt.

## Aufbau

| Datei | Inhalt |
|---|---|
| `index.html` | Startseite und Unterseiten |
| `css/style.css` | alle Stile, Design-Werte als Custom Properties in `:root` |
| `js/main.js` | Linien im Hero, DSGVO-Szene, Seitenwechsel, Menü, Formular |
| `assets/` | Logo, Bilder, Schriften (lokal, kein Abruf bei Google) |
| `llms.txt` | Kurzprofil für KI-Suchen |

## Seiten

Startseite und Unterseiten liegen im Entwurf als Ansichten in einer Datei (`data-view` in `index.html`). Der Anker in der Adresse wählt die Seite: `#leistungen`, `#headless-cms`, `#dsgvo-report`, `#referenzen`, `#ueber-uns`. Für den Livegang wird jede Ansicht eine eigene Seite.

## Stand

- Die Seite ist für Suchmaschinen gesperrt (`noindex` im `head`), bis sie offiziell live geht.
- Das Rückruf-Formular ist nicht angeschlossen.
- Texte, Preise und Zahlen sind noch nicht freigegeben.

## Lokal ansehen

Im Ordner einen Webserver starten, zum Beispiel `python3 -m http.server 8000`, und `http://localhost:8000` öffnen.
