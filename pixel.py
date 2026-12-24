#!/usr/bin/env python3
"""Zeichnet alle bewegten Pixel-Icons der Seite (Übersicht ganz unten in der Datei).

Aufruf: python3 pixel.py   (schreibt assets/pixel-*.svg)

Jede Datei ist ein Streifen aus BILDER Einzelbildern nebeneinander, jedes 12 x 12 Kästchen groß.
style.css schiebt den Streifen Bild für Bild weiter. Bild 0 ist immer das fertige Icon, es steht
auch dann da, wenn Bewegung ausgeschaltet ist.
"""
import os

HIER = os.path.dirname(os.path.abspath(__file__))
BILDER = 40
# Farben für helle und dunkle Abschnitte: h = blasses Kästchen, k = dunkles Werkzeug,
# d = Farbverlauf von links oben nach rechts unten, wie in den Überschriften der Seite.
# 1, 2, 3 sind drei feste Grüntöne.
TAG = dict(h='#D3DFA6', k='#1C3B2B', von=(143, 176, 18), bis=(20, 122, 82))
NACHT = dict(h='#3B4A35', k='#EAF6B4', von=(203, 228, 76), bis=(99, 209, 152))
FEST = {'1': '#A9C216', '2': '#5C9F33', '3': '#147A52'}


def farbe(art, x, y, satz):
    if art in FEST:
        return FEST[art]
    if art != 'd':
        return satz[art]
    t = round((x + y) / 22 * 7) / 7
    return '#%02X%02X%02X' % tuple(round(a + (b - a) * t) for a, b in zip(satz['von'], satz['bis']))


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


def technik(b):
    """Ein Zahnrad, das sich langsam dreht: zwei Stellungen im Wechsel."""
    a = ['.....dd.....', '.dd.dddd.dd.', '.dddddddddd.', '..ddd..ddd..', '.ddd....ddd.', 'ddd......ddd']
    z = ['...dd..dd...', '...dddddd...', '..dddddddd..', 'dddd....dddd', 'dddd....dddd', '..d......d..']
    halb = a if b // 4 % 2 == 0 else z
    p = {(x, y): 'd' for y, reihe in enumerate(halb + halb[::-1]) for x, c in enumerate(reihe) if c == 'd'}
    for q in ((5, 5), (6, 5), (5, 6), (6, 6)):
        p[q] = 'h'
    return p


def marke(b):
    """Ein Pinsel malt drei Farbstreifen."""
    p = {}
    schritt = 18 if b < 9 else 0 if b < 13 else min(18, b - 12)
    for band in range(3):
        for x in range(12):
            for y in (band * 3 + 4, band * 3 + 5):
                p[x, y] = str(band + 1) if schritt > band * 6 + x // 2 else 'h'
    if 0 < schritt < 18:
        band, sp = divmod(schritt - 1, 6)
        x, y = sp * 2 + 1, band * 3 + 4
    else:
        x, y = 6, 4  # der Pinsel ruht oben rechts
    for i in range(5):
        for z in ((x + i, y - i), (x + i + 1, y - i)):
            if z[0] < 12 and z[1] >= 0:
                p[z] = 'k'
    return p


def sichtbarkeit(b):
    """Eine Lupe wandert über Suchergebnisse und findet das richtige."""
    p = {}
    for y, n in ((0, 9), (3, 11), (6, 8), (9, 10)):
        for x in range(n):
            p[x, y] = p[x, y + 1] = 'h'
    weg = [(5, 5)] * 10 + [(4, 5), (3, 5), (2, 5), (1, 5), (0, 4), (0, 3), (0, 2), (0, 1), (0, 0), (0, 0), (1, 0), (2, 0), (3, 0), (4, 0), (5, 0), (5, 0), (5, 1), (5, 2), (5, 3), (5, 4)]
    x0, y0 = weg[b] if b < len(weg) else (5, 5)
    if b < 9 or b >= len(weg):
        for x in range(8):
            p[x, 6] = p[x, 7] = 'd'
    for i in range(5):
        for j in range(5):
            if (i in (0, 4)) != (j in (0, 4)):
                p[x0 + i, y0 + j] = 'k'
            elif i in (0, 4):
                p.pop((x0 + i, y0 + j), None)
    for i in (4, 5, 6):
        if x0 + i < 12 and y0 + i < 12:
            p[x0 + i, y0 + i] = 'k'
    return p


def kopf(p, x0, y0, b=8, h=7, dx=0, zu=False, mund='froh', wach=True):
    """Der kleine Assistent in klein, damit daneben noch Platz ist."""
    for x in range(x0, x0 + b):
        for y in range(y0, y0 + h):
            p[x, y] = 'h'
    for x in (x0 + 2, x0 + b - 3):
        for y in ((y0 + 2,) if zu else (y0 + 1, y0 + 2)):
            p[x + dx, y] = 'd' if wach else 'h'
    if mund == 'froh':
        for x in range(x0 + 2, x0 + b - 2):
            p[x, y0 + h - 2] = 'd'
    for y in (y0 + 2, y0 + 3):
        p[x0 - 1, y] = p[x0 + b, y] = 'd'


def finden(b):
    """Der Assistent schaut sich drei Aufgaben an und wählt eine aus."""
    p = {}
    wahl = 2 if b < 10 or b >= 31 else (0, 1, 2, 1, 0, 1, 1)[(b - 10) // 3]
    kopf(p, 2, 5, dx=wahl - 1, zu=b in (5, 22))
    for n, x in enumerate((0, 4, 8)):
        an = n == wahl and not (31 <= b < 39 and (b - 31) // 2 % 2 == 0)
        for i in range(4 if n == 1 else 3):
            for y in (0, 1, 2):
                p[x + i + (n == 2), y] = 'd' if an else 'h'
    return p


def bauen(b):
    """Der Assistent wird Reihe für Reihe zusammengesetzt und dann geprüft."""
    ganz = ki(1)
    if b < 9 or b >= 38:
        return ki(4) if b == 5 else ganz
    if b < 11:
        return {z: a for z, a in ganz.items() if z[1] == 11}
    reihen = min(12, b - 10)
    p = {}
    for (x, y), a in ganz.items():
        if y > 11 - reihen:
            p[x, y] = 'h' if b < 36 and 5 <= y <= 6 and 0 < x < 11 else a
    # nächste Reihe schwebt schon darüber
    if b < 22:
        ziel = 11 - reihen
        for (x, y), a in ganz.items():
            if y == ziel and y - 2 >= 0:
                p[x, y - 2] = a
    # Prüfen: eine helle Linie läuft einmal von oben nach unten
    if 23 <= b < 35:
        for x in range(12):
            p[x, b - 23] = 'k'
    return p


def einsetzen(b):
    """Der Assistent arbeitet: Nachrichten kommen blass an und gehen fertig weiter."""
    p = {}
    kopf(p, 2, 1, zu=b in (7, 27), mund='')
    p[5, 0] = p[6, 0] = 'd' if b // 5 % 2 == 0 else 'h'
    s = b // 2 % 6
    p[4 + (s if s < 4 else 6 - s), 6] = 'd'
    for n in range(-1, 4):
        x0 = n * 4 + b // 2 % 4
        for x in range(x0, x0 + 3):
            if 0 <= x < 12:
                p[x, 10] = p[x, 11] = 'd' if x0 >= 5 else 'h'
    return p


def praxis(b):
    """Eine Praxis entsteht Kästchen für Kästchen."""
    plan = ['.....dd.....', '....dddd....', '.....dd.....', '............', 'dddddddddddd', 'hhhhhhhhhhhh',
            'hddhhhhhhddh', 'hddhhddhhddh', 'hhhhhddhhhhh', 'hhhhhddhhhhh', 'hhhhhddhhhhh', 'dddddddddddd']
    zellen = [(x, y, plan[y][x]) for y in range(11, -1, -1) for x in range(12) if plan[y][x] != '.']
    n = len(zellen) if b < 12 or b >= 38 else min(len(zellen), (b - 12) * 4)
    p = {(x, y): a for x, y, a in zellen[:n]}
    # Das Licht in den Fenstern geht kurz aus und wieder an
    if b in (4, 5):
        for z in ((1, 6), (2, 6), (1, 7), (2, 7)):
            p[z] = 'h'
    return p


def ratlos(b):
    """Der Assistent sucht: für die Seite „nicht gefunden“."""
    p = {}
    dx = 0 if b < 8 else -1 if b < 18 else 1 if b < 30 else 0
    kopf(p, 1, 5, dx=dx, zu=b in (4, 17, 18, 30), mund='')
    p[4, 10] = p[5, 10] = 'd'
    if b < 32 or b % 4 < 2:
        for x, y in ((9, 0), (10, 0), (11, 1), (10, 2), (10, 4)):
            p[x, y] = 'd'
    return p


def schreibe(name, bild, satz=TAG):
    # Alle Kästchen gleicher Farbe in einem Pfad, das hält die Datei klein
    pfade = {}
    for b in range(BILDER):
        for (x, y), art in sorted(bild(b).items()):
            f = farbe(art, x, y, satz)
            pfade.setdefault(f, []).append('M%d %dh4v4h-4z' % ((b * 12 + x) * 5, y * 5))
    svg = '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="60" viewBox="0 0 %d 60">' % (BILDER * 60, BILDER * 60)
    svg += ''.join('<path fill="%s" d="%s"/>' % (f, ''.join(d)) for f, d in pfade.items()) + '</svg>\n'
    with open(os.path.join(HIER, 'assets', 'pixel-%s.svg' % name), 'w', encoding='utf-8') as datei:
        datei.write(svg)


if __name__ == '__main__':
    # Startseite, „Was macht Fairwilly?“
    schreibe('entwickeln', entwickeln)
    schreibe('ki', ki)
    schreibe('betreiben', betreiben)
    # Über uns, „Jeder macht das, was er am besten kann“
    schreibe('technik', technik)
    schreibe('marke', marke)
    schreibe('sichtbarkeit', sichtbarkeit)
    # KI-Seite (dunkel), „So fangen wir an“
    schreibe('finden', finden, NACHT)
    schreibe('bauen', bauen, NACHT)
    schreibe('einsetzen', einsetzen, NACHT)
    # Referenzen, „Und Ihre Praxis?“
    schreibe('praxis', praxis)
    # Seite „nicht gefunden“
    schreibe('ratlos', ratlos)
