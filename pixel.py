#!/usr/bin/env python3
"""Zeichnet die drei bewegten Pixel-Icons im Abschnitt „Was macht Fairwilly?“.

Aufruf: python3 pixel.py   (schreibt assets/pixel-*.svg)

Jede Datei ist ein Streifen aus BILDER Einzelbildern nebeneinander, jedes 12 x 12 Kästchen groß.
style.css schiebt den Streifen Bild für Bild weiter. Bild 0 ist immer das fertige Icon, es steht
auch dann da, wenn Bewegung ausgeschaltet ist.
"""
import os

HIER = os.path.dirname(os.path.abspath(__file__))
BILDER = 40
HELL = '#D3DFA6'
# Farbverlauf von links oben nach rechts unten, wie in den Überschriften der Seite
VON, BIS = (143, 176, 18), (20, 122, 82)


def farbe(x, y):
    t = round((x + y) / 22 * 7) / 7
    return '#%02X%02X%02X' % tuple(round(a + (b - a) * t) for a, b in zip(VON, BIS))


def entwickeln(b):
    """Browserfenster, in dem Zeile für Zeile Code entsteht."""
    p = {}
    for i in range(12):
        for j in (0, 1, 11):
            p[i, j] = 'h'
        if i > 1:
            p[0, i] = p[11, i] = 'h'
    for e in ((0, 0), (11, 0), (0, 11), (11, 11)):
        del p[e]
    for x in range(12):
        for y in (0, 1):
            if (x, y) in p and (x, y) not in ((2, 1), (4, 1), (6, 1)):
                p[x, y] = 'd'
    zeilen = [(x, 4) for x in range(2, 6)] + [(x, 6) for x in range(4, 10)] + [(x, 8) for x in range(4, 8)]
    # Bild 0 bis 9 fertig, dann kurz leer, dann tippen
    n = len(zeilen) if b < 10 else max(0, min(len(zeilen), (b - 13)))
    for z in zeilen[:n]:
        p[z] = 'd'
    if n == len(zeilen):
        marke = (2, 10) if b // 3 % 2 == 0 else None
    else:
        marke = zeilen[n] if n or b % 2 else None
    if marke and marke[1] < 11:
        p[marke] = 'd'
    return p


def ki(b):
    """Ein kleiner Assistent: schaut sich um, blinzelt, bekommt ein Signal."""
    p = {}
    for y in range(3, 12):
        for x in range(1, 11):
            p[x, y] = 'h'
    for y in (6, 7):
        p[0, y] = p[11, y] = 'd'
    signal = b in (0, 1, 2, 3, 4, 5, 6, 7, 20, 21, 24, 25, 28, 29, 32, 33, 34, 35, 36, 37, 38, 39)
    for z in ((5, 0), (6, 0), (5, 1), (6, 1)):
        p[z] = 'd' if signal else 'h'
    p[5, 2] = p[6, 2] = 'h'
    dx = -1 if 8 <= b < 14 else 1 if 14 <= b < 20 else 0
    zu = b in (4, 20, 31)
    for x in (3, 7):
        for i in (0, 1):
            for y in ((6,) if zu else (5, 6)):
                p[x + i + dx, y] = 'd'
    # Mund: beim Arbeiten läuft ein Block hin und her, sonst ein Lächeln
    if 20 <= b < 32:
        s = (b - 20) % 6
        p[4 + (s if s < 4 else 6 - s), 9] = 'd'
    else:
        for x in (4, 5, 6, 7):
            p[x, 9] = 'd'
    return p


def betreiben(b):
    """Drei Server übereinander: Lämpchen blinken, die Auslastung läuft durch."""
    p = {}
    for r in range(3):
        o = r * 4
        for y in range(o, o + 3):
            for x in range(12):
                p[x, y] = 'h'
        voll = 5
        s = (b - r * 4) % BILDER
        if 8 <= s < 28:
            voll = (1, 2, 3, 4, 5, 4, 3, 4, 5, 5)[(s - 8) // 2]
        for x in range(voll):
            p[1 + x, o + 1] = 'd'
        if not (8 <= s < 32 and s % 8 in (0, 1)):
            p[10, o + 1] = 'd'
        if not (8 <= s < 32 and s % 8 in (4, 5)):
            p[8, o + 1] = 'd'
    return p


def schreibe(name, bild):
    # Alle Kästchen gleicher Farbe in einem Pfad, das hält die Datei klein
    pfade = {}
    for b in range(BILDER):
        for (x, y), art in sorted(bild(b).items()):
            f = HELL if art == 'h' else farbe(x, y)
            pfade.setdefault(f, []).append('M%d %dh4v4h-4z' % ((b * 12 + x) * 5, y * 5))
    svg = '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="60" viewBox="0 0 %d 60">' % (BILDER * 60, BILDER * 60)
    svg += ''.join('<path fill="%s" d="%s"/>' % (f, ''.join(d)) for f, d in pfade.items()) + '</svg>\n'
    with open(os.path.join(HIER, 'assets', 'pixel-%s.svg' % name), 'w', encoding='utf-8') as datei:
        datei.write(svg)


if __name__ == '__main__':
    schreibe('entwickeln', entwickeln)
    schreibe('ki', ki)
    schreibe('betreiben', betreiben)
