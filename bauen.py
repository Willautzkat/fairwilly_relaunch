#!/usr/bin/env python3
"""Baut die Seiten der Fairwilly-Website aus den Quelldateien im Ordner quelle/.

    python3 bauen.py                    Vorschau (GitHub Pages): schreibt die Seiten in diesen Ordner, mit Suchmaschinen-Sperre
    python3 bauen.py --live ORDNER      Fassung für den Livegang: ohne Sperre, mit robots.txt und sitemap.xml
    python3 bauen.py --artefakt ORDNER  Fassung für die Vorschau in Claude

Geändert wird nur in quelle/, css/, js/ und in der Liste SEITEN hier. Die fertigen HTML-Dateien
(index.html und die Unterordner) entstehen durch dieses Skript und werden nicht von Hand bearbeitet.
Das Skript braucht nur Python 3, keine weiteren Pakete.
"""
import argparse
import html
import json
import os
import re
import shutil

HIER = os.path.dirname(os.path.abspath(__file__))
QUELLE = os.path.join(HIER, 'quelle')

# Adressen. LIVE ist die Domain nach dem Livegang, VORSCHAU die Adresse bei GitHub Pages.
LIVE = 'https://www.fairwilly.de'
VORSCHAU = 'https://willautzkat.github.io/fairwilly_relaunch/'
LOGO_LIVE = 'https://www.fairwilly.de/default-wAssets/img/layout/logo-fairwilly.svg'
BILD = 'assets/og-fairwilly.jpg'  # Vorschaubild für geteilte Links, 1200 x 630

# Jede Seite: Ordner in der Vorschau (pfad), geplante Adresse nach dem Livegang (live), Titel, Beschreibung.
# Die Live-Adressen folgen der Tabelle aus dem SEO-Bericht vom 18.12.2026 und sind ein Vorschlag.
SEITEN = [
    dict(key='start', pfad='', live='/de/', datei='start.html', name='Startseite', eltern=None,
         titel='Webdesign bei München, 100 % DSGVO-konform | Fairwilly',
         text='Fairwilly baut Websites für kleine und mittelständische Unternehmen im Raum München: mit WordPress, Weblication oder Headless CMS, 100 % DSGVO-konform.'),
    dict(key='leistungen', pfad='dienstleistung/', live='/de/dienstleistung/', datei='leistungen.html', name='Leistungen', eltern='start',
         titel='Webdesign, WordPress & Hosting bei München | Fairwilly',
         text='Webdesign, Programmierung, Hosting, Backup und E-Mail aus einem Haus. Fairwilly betreut Ihre Website mit WordPress, Weblication oder Headless CMS.'),
    dict(key='headless', pfad='dienstleistung/headless-cms/', live='/de/dienstleistung/headless-cms.php', datei='headless-cms.html', name='Headless CMS', eltern='leistungen',
         titel='Headless CMS mit Astro und Strapi | Fairwilly',
         text='Headless CMS mit Astro und Strapi: schnelle, frei gestaltete Websites mit getrennter Redaktion. Fairwilly aus Gröbenzell bei München setzt sie um.'),
    dict(key='dsgvo', pfad='dienstleistung/dsgvo-report/', live='/de/dienstleistung/dsgvo-report.php', datei='dsgvo-report.html', name='DSGVO-Report', eltern='start',
         titel='DSGVO-Report: Website auf Datenschutz prüfen | Fairwilly',
         text='Der DSGVO-Report prüft Ihre Website auf Datenschutz-Risiken und zeigt das Ergebnis als Score von A bis G. Drei Pakete ab 169 € netto.'),
    dict(key='referenzen', pfad='projektreferenzen/', live='/de/projektreferenzen/', datei='referenzen.html', name='Referenzen', eltern='start',
         titel='Webdesign-Referenzen: Praxen, Bau, Immobilien | Fairwilly',
         text='Websites von Fairwilly für Praxen, Bauunternehmen, Immobilienbüros und weitere Unternehmen im Raum München. Sehen Sie eine Auswahl.'),
    dict(key='ueber', pfad='ueber-uns/', live='/de/ueber-uns/', datei='ueber-uns.html', name='Über uns', eltern='start',
         titel='Über Fairwilly: Webagentur in Gröbenzell bei München',
         text='Fairwilly ist eine Webagentur in Gröbenzell bei München. Gründer Stefan Willautzkat begleitet Unternehmen seit 19 Jahren im Netz.'),
    dict(key='kontakt', pfad='kontakt/', live='/de/kontakt/', datei='kontakt.html', name='Kontakt', eltern='start',
         titel='Kontakt: Webagentur in Gröbenzell bei München | Fairwilly',
         text='Kontakt zu Fairwilly: Telefon 08142 / 3056-285, E-Mail post@fairwilly.de, Industriestraße 31 in 82194 Gröbenzell bei München. Termine auch online.'),
]
NACH_KEY = {s['key']: s for s in SEITEN}
MENUE = ['leistungen', 'headless', 'dsgvo', 'referenzen', 'ueber', 'kontakt']
FUSSMENUE = ['leistungen', 'headless', 'dsgvo', 'referenzen', 'ueber', 'kontakt']

def symbol():
    """Das @-Zeichen aus der Logo-Datei als Browser-Symbol."""
    from urllib.parse import quote
    with open(os.path.join(HIER, 'assets', 'logo-fairwilly.svg'), encoding='utf-8') as f:
        svg = f.read()
    wege = re.findall(r'<path class="(cls-\d)" d="([^"]+)"', svg)
    flaeche = next(d for c, d in wege if c == 'cls-1' and d.startswith('M0,42.54'))
    zeichen = next(d for c, d in wege if c == 'cls-5')
    bild = ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 2.63 223.62 223.61'><path fill='#a8c115' d='" + flaeche
            + "'/><path fill='#fff' fill-rule='evenodd' d='" + zeichen + "'/></svg>")
    return 'data:image/svg+xml,' + quote(bild, safe="/:=,' ")


SYMBOL = symbol()

# Nur für die Vorschau in Claude: Formularfelder überstehen dort ein Neuladen der Seite.
CLAUDE_FELDER = '''<script type="module">const h=self.claude?.hot,$=i=>document.getElementById(i),v=e=>/checkbox|radio/.test(e.type)?e.checked:e.value,was={},t={},L=new Promise(r=>addEventListener('DOMContentLoaded',r)).then(()=>document.querySelectorAll('input,textarea,select').forEach(e=>{if(/^[cr]|-o/.test(e.type)||!/[^a-z](file|select-m.*|pass(wd|words?|code|phrase|port)?|pwd|[a-z]*(secret|token)|(api|private)[\\W_]*keys?|cc(n.*)?|(credit|debit)?card(n.*)?|cv[vc]|security[\\W_]*(code|num.*)|ssn|iban|pin(code)?|t?otp|(account|routing)[\\W_]*n(um(ber)?|o)|one-time)[^a-z]/i.test(['',e.type,e.id,e.name,e.autocomplete,e.ariaLabel,e.placeholder,e.labels?.[0]?.textContent,''].join().replace(/[A-Z]+/g,c=>' '+c)))was[e.id]=v(e)}));let n=0;for(const x of['keydown','pointerdown'])addEventListener(x,e=>e.isTrusted&&(n=0),true);addEventListener('input',e=>{t[e.target.id]=1;h?.snapshot(()=>({_:Object.keys(t).filter(i=>i in was&&$(i)).map(i=>[i,was[i],v($(i))]),n:n+1}))},true);h?.ready(async d=>{await L;if((n=d.n|0)<9)d._?.forEach(([i,a,b])=>{const e=$(i),c=e&&v(e);if(e&&was[i]===a&&c!==b)if(b===!!b)e.click();else if(e.value=b,e.value!==b)e.value=c;else for(const x of['input','change'])e.dispatchEvent(new Event(x,{bubbles:true}))})})</script>'''
CLAUDE_SUCHE = ('Entwurf der neuen Website für den Webservice Fairwilly aus Gröbenzell bei München. Startseite mit bewegten grünen Linien, '
                'einem Wort, das sich neu eintippt, drei Referenzen, Leistungen, einer Scroll-Szene zum DSGVO-Report, Bewertungen, Fragen und Kontakt. '
                'Dazu eigene Seiten für Leistungen, Headless CMS, DSGVO-Report, Referenzen, Über uns und Kontakt.')


def lies(name):
    with open(os.path.join(QUELLE, name), encoding='utf-8') as f:
        return f.read()


def klartext(s):
    """HTML zu reinem Text, für die strukturierten Daten."""
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s))).replace('\xa0', ' ').strip()


def unternehmen(bild_url):
    def angebot(name, text, preis=None):
        a = {'@type': 'Offer', 'itemOffered': {'@type': 'Service', 'name': name, 'description': text}}
        if preis:
            a['priceSpecification'] = {'@type': 'PriceSpecification', 'price': preis, 'priceCurrency': 'EUR', 'valueAddedTaxIncluded': False}
        return a
    return {
        '@context': 'https://schema.org', '@type': 'ProfessionalService', '@id': LIVE + '/#unternehmen',
        'name': 'Fairwilly', 'alternateName': 'fairwilly webservices and more',
        'description': 'Webdesign und Webprogrammierung für kleine und mittelständische Unternehmen. Websites mit WordPress, Weblication oder Headless CMS (Astro und Strapi), 100 % DSGVO-konform.',
        'url': LIVE + '/de/', 'logo': LOGO_LIVE, 'image': bild_url,
        'telephone': '+49 8142 3056285', 'email': 'post@fairwilly.de',
        'founder': {'@type': 'Person', 'name': 'Stefan Willautzkat', 'jobTitle': 'Gründer und Inhaber'},
        'address': {'@type': 'PostalAddress', 'streetAddress': 'Industriestraße 31', 'postalCode': '82194', 'addressLocality': 'Gröbenzell', 'addressRegion': 'Bayern', 'addressCountry': 'DE'},
        'geo': {'@type': 'GeoCoordinates', 'latitude': 48.18676, 'longitude': 11.38771},
        'areaServed': ['München', 'Fürstenfeldbruck', 'Dachau'],
        'knowsAbout': ['Webdesign', 'Webprogrammierung', 'WordPress', 'Weblication', 'Headless CMS', 'Astro', 'Strapi', 'DSGVO', 'Hosting', 'E-Mail-Authentifizierung'],
        'sameAs': ['https://www.provenexpert.com/fairwilly-webservice-and-more/'],
        'hasOfferCatalog': {'@type': 'OfferCatalog', 'name': 'Leistungen', 'itemListElement': [
            angebot('Webdesign nach Maß', 'Eigens entworfene Websites, von der Web-Visitenkarte bis zur Firmenpräsenz mit Log-in-Bereich und Standortsuche.'),
            angebot('Websites mit WordPress oder Weblication', 'Umsetzung und Pflege von Websites mit WordPress oder dem deutschen CMS Weblication.'),
            angebot('Headless CMS mit Astro und Strapi', 'Websites mit getrennter Inhaltsverwaltung (Strapi) und Oberfläche (Astro) für hohe Ansprüche an Ladezeit, Gestaltung und Sicherheit.'),
            angebot('DSGVO-Report', 'Prüfung einer Website auf Datenschutz-Risiken mit Ergebnis als Score von A bis G, als PDF mit persönlichem Gespräch.', '169'),
            angebot('Hosting, Backup und Support', 'Premium-Hosting, Sicherungen auf externen Servern, Updates und Hilfe bei E-Mail-Problemen.'),
        ]},
    }


def fragen(inhalt):
    """Liest die sichtbaren Fragen der Seite aus, damit die strukturierten Daten immer zum Text passen."""
    paare = re.findall(r'<details class="qa"[^>]*>\s*<summary><h[34]>(.*?)</h[34]></summary>\s*<p>(.*?)</p>', inhalt, flags=re.S)
    if not paare:
        return None
    return {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
        {'@type': 'Question', 'name': klartext(f), 'acceptedAnswer': {'@type': 'Answer', 'text': klartext(a)}} for f, a in paare]}


def krumen(seite):
    kette = []
    s = seite
    while s:
        kette.insert(0, s)
        s = NACH_KEY.get(s['eltern'])
    if len(kette) < 2:
        return None
    return {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': i + 1, 'name': s['name'], 'item': LIVE + s['live']} for i, s in enumerate(kette)]}


def baue(seite, modus):
    tiefe = seite['pfad'].count('/')
    hoch = '../' * tiefe

    def adresse(pfad):
        ziel = hoch + pfad
        if modus == 'artefakt':
            return ziel + 'index.html'
        return ziel or './'

    def ersetze(text):
        text = re.sub(r'\{\{u:([^}]*)\}\}', lambda m: adresse(m.group(1)), text)
        return re.sub(r'\{\{a:([^}]*)\}\}', lambda m: hoch + m.group(1), text)

    inhalt = lies(seite['datei'])
    kanonisch = LIVE + seite['live']
    bild_url = (LIVE + '/' if modus == 'live' else VORSCHAU) + BILD
    daten = []
    if seite['key'] in ('start', 'kontakt'):
        daten.append(unternehmen(bild_url))
    for block in (krumen(seite), fragen(inhalt)):
        if block:
            daten.append(block)
    e = html.escape

    kopf = ['<!DOCTYPE html>', '<html lang="de">', '<head>', '<meta charset="utf-8">',
            '<meta name="viewport" content="width=device-width, initial-scale=1">',
            f'<title>{e(seite["titel"])}</title>']
    if modus == 'artefakt':
        kopf.append(f'<meta name="claude:search" content="{e(CLAUDE_SUCHE)}">')
    if modus != 'live':
        kopf.append('<!-- Vorschau: für Suchmaschinen gesperrt. Die Fassung für den Livegang baut „python3 bauen.py --live ORDNER“ ohne diese Zeile. -->')
        kopf.append('<meta name="robots" content="noindex, nofollow, noarchive">')
    kopf += [
        f'<meta name="description" content="{e(seite["text"])}">',
        f'<link rel="canonical" href="{kanonisch}">',
        '<meta property="og:type" content="website">', '<meta property="og:locale" content="de_DE">', '<meta property="og:site_name" content="Fairwilly">',
        f'<meta property="og:title" content="{e(seite["titel"])}">', f'<meta property="og:description" content="{e(seite["text"])}">',
        f'<meta property="og:url" content="{kanonisch}">', f'<meta property="og:image" content="{bild_url}">',
        '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">',
        '<meta name="theme-color" content="#FFFFFF">', f'<link rel="icon" href="{SYMBOL}">',
        '<link rel="preload" href="{{a:assets/fonts/ibm-plex-sans-latin-wght-normal.woff2}}" as="font" type="font/woff2" crossorigin>',
    ]
    if seite['key'] == 'start':
        kopf.append('<link rel="preload" href="{{a:assets/fonts/ibm-plex-mono-latin-500-normal.woff2}}" as="font" type="font/woff2" crossorigin>')
    kopf += [
        '<link rel="stylesheet" href="{{a:css/style.css}}">',
        "<script>document.documentElement.className='js'</script>",
        # Seitenwechsel: Der Browser bereitet die nächste Seite vor, sobald die Maus kurz auf einem Link ruht.
        '<script type="speculationrules">{"prerender":[{"where":{"selector_matches":"a[href]:not([href^=\\"http\\"]):not([href^=\\"#\\"]):not([href^=\\"mailto\\"]):not([href^=\\"tel\\"])"},"eagerness":"moderate"}]}</script>',
    ]
    for block in daten:
        kopf.append('<script type="application/ld+json">' + json.dumps(block, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + '</script>')
    kopf += ['</head>', '<body>', '']

    def punkt(key):
        s = NACH_KEY[key]
        hier = ' aria-current="page"' if s is seite else ''
        return f'<a href="{{{{u:{s["pfad"]}}}}}"{hier}>{e(s["name"])}</a>'

    logo = '<img src="{{a:assets/logo-fairwilly.svg}}" alt="Fairwilly, webservices and more" width="1247" height="226"><span class="vh">, zur Startseite</span>'
    leiste = '\n'.join([
        '<a class="skip" href="#inhalt">Zum Inhalt springen</a>', '',
        '<header class="head" id="head">', '  <div class="head__bar">',
        f'    <a class="logo" href="{{{{u:}}}}">{logo}</a>',
        '    <nav class="nav" id="nav" aria-label="Hauptmenü">',
        *['      ' + punkt(k) for k in MENUE],
        '    </nav>',
        '    <a class="btn btn--green btn--sm head__cta" href="#kontakt">Beratungstermin</a>',
        '    <button class="burger" id="burger" type="button" aria-expanded="false" aria-controls="nav" aria-label="Menü öffnen"><span></span><span></span></button>',
        '  </div>', '</header>', '', '<main id="inhalt">', ''])

    block = lies('kontakt-block.html')
    # Das Fuß-Menü kommt aus der Liste oben, damit es zu den Seiten passt
    fuss = '<nav class="foot__nav" aria-label="Seiten">\n' + '\n'.join('      ' + punkt(k) for k in FUSSMENUE) + '\n    </nav>'
    block = re.sub(r'<nav class="foot__nav" aria-label="Seiten">.*?</nav>', lambda m: fuss, block, flags=re.S)

    ende = ['', '</main>', '', '<script src="{{a:js/main.js}}" defer></script>']
    if modus == 'artefakt':
        ende.append(CLAUDE_FELDER)
    ende += ['</body>', '</html>', '']
    return ersetze('\n'.join(kopf) + leiste + inhalt.rstrip() + '\n\n' + block.rstrip() + '\n' + '\n'.join(ende))


def main():
    p = argparse.ArgumentParser(description='Baut die Fairwilly-Seiten aus quelle/.')
    p.add_argument('--live', metavar='ORDNER', help='Fassung für den Livegang in diesen Ordner schreiben')
    p.add_argument('--artefakt', metavar='ORDNER', help='Fassung für die Vorschau in Claude in diesen Ordner schreiben')
    a = p.parse_args()
    modus = 'live' if a.live else 'artefakt' if a.artefakt else 'vorschau'
    ziel = os.path.abspath(a.live or a.artefakt or HIER)
    os.makedirs(ziel, exist_ok=True)
    if ziel != HIER:
        for ordner in ('assets', 'css', 'js'):
            shutil.copytree(os.path.join(HIER, ordner), os.path.join(ziel, ordner), dirs_exist_ok=True)
        shutil.copy(os.path.join(HIER, 'llms.txt'), ziel)
    for seite in SEITEN:
        ordner = os.path.join(ziel, seite['pfad'])
        os.makedirs(ordner, exist_ok=True)
        with open(os.path.join(ordner, 'index.html'), 'w', encoding='utf-8') as f:
            f.write(baue(seite, modus))
    if modus == 'live':
        with open(os.path.join(ziel, 'robots.txt'), 'w', encoding='utf-8') as f:
            f.write(f'User-agent: *\nAllow: /\n\nSitemap: {LIVE}/sitemap.xml\n')
        with open(os.path.join(ziel, 'sitemap.xml'), 'w', encoding='utf-8') as f:
            f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                    + ''.join(f'  <url><loc>{LIVE}{s["live"]}</loc></url>\n' for s in SEITEN) + '</urlset>\n')
    print(f'{len(SEITEN)} Seiten gebaut ({modus}) in {ziel}')


if __name__ == '__main__':
    main()
