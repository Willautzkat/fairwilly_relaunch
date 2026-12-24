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
         titel='Webentwicklung, Headless CMS und KI bei München | Fairwilly',
         text='Fairwilly entwickelt Websites und KI-Lösungen für Unternehmen im Raum München: mit Headless CMS, WordPress oder Weblication, dazu Hosting und Datenschutz.'),
    dict(key='leistungen', pfad='dienstleistung/', live='/de/dienstleistung/', datei='leistungen.html', name='Leistungen', eltern='start',
         titel='Leistungen: Entwicklung, KI und Hosting | Fairwilly',
         text='Headless CMS, KI-Assistenten, WordPress, Weblication, Hosting und Backup: Fairwilly aus Gröbenzell bei München entwickelt und betreibt Ihre Website.'),
    dict(key='headless', pfad='dienstleistung/headless-cms/', live='/de/dienstleistung/headless-cms.php', datei='headless-cms.html', name='Headless CMS', eltern='leistungen',
         titel='Headless CMS mit Astro und Strapi | Fairwilly',
         text='Headless CMS mit Astro und Strapi: schnelle, frei gestaltete Websites mit getrennter Redaktion. Fairwilly aus Gröbenzell bei München setzt sie um.'),
    dict(key='ki', pfad='dienstleistung/ki/', live='/de/dienstleistung/ki.php', datei='ki.html', name='KI', eltern='leistungen',
         titel='KI-Assistenten und Automatisierung | Fairwilly',
         text='KI-Assistenten für Ihre Website und automatische Abläufe: Fairwilly aus Gröbenzell bei München entwickelt KI-Lösungen mit klaren Regeln und Datenschutz.'),
    dict(key='dsgvo', pfad='dienstleistung/dsgvo-report/', live='/de/dienstleistung/dsgvo-report.php', datei='dsgvo-report.html', name='DSGVO-Report', eltern='start',
         titel='DSGVO-Report: Website auf Datenschutz prüfen | Fairwilly',
         text='Der DSGVO-Report prüft Ihre Website auf Datenschutz-Risiken und zeigt das Ergebnis als Score von A bis G. Drei Pakete ab 169 € netto.'),
    dict(key='referenzen', pfad='projektreferenzen/', live='/de/projektreferenzen/', datei='referenzen.html', name='Referenzen', eltern='start',
         titel='Websites für Facharztpraxen: Referenzen | Fairwilly',
         text='Websites von Fairwilly für Facharztpraxen: Zahnmedizin, Kieferorthopädie, Kieferchirurgie und Handchirurgie. Fünf Praxen im Überblick.'),
    dict(key='ueber', pfad='ueber-uns/', live='/de/ueber-uns/', datei='ueber-uns.html', name='Über uns', eltern='start',
         titel='Über Fairwilly: Technik-Partner in Gröbenzell',
         text='Fairwilly entwickelt Websites und KI-Lösungen in Gröbenzell bei München. Stefan Willautzkat verantwortet die Technik, feste Partner Marke und Marketing.'),
    dict(key='kontakt', pfad='kontakt/', live='/de/kontakt/', datei='kontakt.html', name='Kontakt', eltern='start',
         titel='Kontakt: Webagentur in Gröbenzell bei München | Fairwilly',
         text='Kontakt zu Fairwilly: Telefon 08142 / 3056-285, E-Mail post@fairwilly.de, Industriestraße 31 in 82194 Gröbenzell bei München. Termine auch online.'),
]
NACH_KEY = {s['key']: s for s in SEITEN}
# Seite für falsche Links. Sie steht nicht im Menü und nicht in der Sitemap und ist immer für Suchmaschinen gesperrt.
# Sie wird unter jeder beliebigen Adresse gezeigt, deshalb brauchen ihre Links den vollen Pfad ab der Domain.
FEHLT = dict(key='404', pfad='', live='/404.html', datei='404.html', name='Nicht gefunden', eltern=None,
             titel='Seite nicht gefunden | Fairwilly', text='Diese Seite haben wir nicht gefunden. Von hier aus geht es weiter.')
MENUE = ['leistungen', 'headless', 'ki', 'dsgvo', 'referenzen', 'ueber', 'kontakt']
FUSSMENUE = ['leistungen', 'headless', 'ki', 'dsgvo', 'referenzen', 'ueber', 'kontakt']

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
                'Dazu eigene Seiten für Leistungen, Headless CMS, KI, DSGVO-Report, Referenzen, Über uns und Kontakt.')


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
        'description': 'Webentwicklung und KI-Lösungen für kleine und mittelständische Unternehmen. Websites mit Headless CMS (Astro und Strapi), WordPress oder Weblication, dazu KI-Assistenten, Hosting und Datenschutz.',
        'url': LIVE + '/de/', 'logo': LOGO_LIVE, 'image': bild_url,
        'telephone': '+49 8142 3056285', 'email': 'post@fairwilly.de',
        'founder': {'@type': 'Person', 'name': 'Stefan Willautzkat', 'jobTitle': 'Gründer und Inhaber'},
        'address': {'@type': 'PostalAddress', 'streetAddress': 'Industriestraße 31', 'postalCode': '82194', 'addressLocality': 'Gröbenzell', 'addressRegion': 'Bayern', 'addressCountry': 'DE'},
        'geo': {'@type': 'GeoCoordinates', 'latitude': 48.18676, 'longitude': 11.38771},
        'areaServed': ['München', 'Fürstenfeldbruck', 'Dachau'],
        'knowsAbout': ['Webentwicklung', 'Headless CMS', 'Astro', 'Strapi', 'Künstliche Intelligenz', 'KI-Assistenten', 'Automatisierung', 'WordPress', 'Weblication', 'DSGVO', 'Hosting', 'E-Mail-Authentifizierung'],
        'sameAs': ['https://www.provenexpert.com/fairwilly-webservice-and-more/'],
        'hasOfferCatalog': {'@type': 'OfferCatalog', 'name': 'Leistungen', 'itemListElement': [
            angebot('Headless CMS mit Astro und Strapi', 'Websites mit getrennter Inhaltsverwaltung (Strapi) und Oberfläche (Astro) für hohe Ansprüche an Ladezeit, Gestaltung und Sicherheit.'),
            angebot('KI-Assistenten und Automatisierung', 'KI-Assistenten für Websites, Antworten aus eigenen Inhalten und automatische Abläufe.'),
            angebot('Websites mit WordPress oder Weblication', 'Umsetzung und Pflege von Websites mit WordPress oder dem deutschen CMS Weblication.'),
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


SPRITE = '<svg class="ik-sprite" width="0" height="0" aria-hidden="true" focusable="false"><symbol id="ic-layout" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect pathLength="1" x="2.6" y="4.2" width="18.8" height="15.6" rx="2.2"/><path pathLength="1" d="M2.6 8.6h18.8M6.1 12.2h6.2M6.1 15.6h3.6"/><rect pathLength="1" x="15.2" y="11.6" width="4.2" height="4.6" rx="1"/></g></symbol><symbol id="ic-chip" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect pathLength="1" x="5.6" y="5.6" width="12.8" height="12.8" rx="2.4"/><rect pathLength="1" x="9.6" y="9.6" width="4.8" height="4.8" rx="1"/><path pathLength="1" d="M9 2.8v2.8M15 2.8v2.8M9 18.4v2.8M15 18.4v2.8M2.8 9h2.8M2.8 15h2.8M18.4 9h2.8M18.4 15h2.8"/></g></symbol><symbol id="ic-stack" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect pathLength="1" x="3" y="2.8" width="18" height="4.8" rx="1.6"/><rect pathLength="1" x="3" y="9.6" width="18" height="4.8" rx="1.6"/><rect pathLength="1" x="3" y="16.4" width="18" height="4.8" rx="1.6"/></g></symbol><symbol id="ic-check" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="m4.6 12.4 4.8 4.8 10-10.4"/></g></symbol><symbol id="ic-phone" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M8.1 3.2 9.9 7 8.2 9.1a12 12 0 0 0 6.7 6.7l2.1-1.7 3.8 1.8v3.4c0 .9-.8 1.6-1.7 1.5C10.6 20.1 3.9 13.4 3.2 4.9c-.1-.9.6-1.7 1.5-1.7Z"/></g></symbol><symbol id="ic-chat" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M21 11.6c0 4.3-4 7.8-9 7.8-1 0-2-.1-2.9-.4L3.4 21l1.3-4.2A7.4 7.4 0 0 1 3 11.6C3 7.3 7 3.8 12 3.8s9 3.5 9 7.8Z"/></g></symbol><symbol id="ic-shield" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M12 2.4 20 5.1v6.2c0 4.6-3.3 8.3-8 10.3-4.7-2-8-5.7-8-10.3V5.1Z"/><path pathLength="1" d="m8.3 11.9 2.7 2.7 4.8-4.9"/></g></symbol><symbol id="ic-server" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect pathLength="1" x="2.8" y="3.4" width="18.4" height="7" rx="1.8"/><rect pathLength="1" x="2.8" y="13.6" width="18.4" height="7" rx="1.8"/><path pathLength="1" d="M6.6 6.9h.01M6.6 17.1h.01M10.6 6.9h4.2M10.6 17.1h4.2"/></g></symbol><symbol id="ic-backup" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M20.4 12a8.4 8.4 0 1 1-2.5-6"/><path pathLength="1" d="M20.7 3.8v4h-4"/><circle pathLength="1" cx="12" cy="12" r="3.1"/></g></symbol><symbol id="ic-mail" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect pathLength="1" x="2.6" y="4.6" width="18.8" height="14.8" rx="2.2"/><path pathLength="1" d="m3.6 6.4 8.4 6.2 8.4-6.2"/></g></symbol><symbol id="ic-headless" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect pathLength="1" x="2.6" y="3.4" width="8" height="7.2" rx="1.6"/><rect pathLength="1" x="13.4" y="13.4" width="8" height="7.2" rx="1.6"/><path pathLength="1" d="M10.6 7h3.2a3.6 3.6 0 0 1 3.6 3.6v2.8"/><path pathLength="1" d="M15.6 11.2 17.4 13l1.8-1.8"/></g></symbol><symbol id="ic-compass" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle pathLength="1" cx="12" cy="12" r="9"/><path pathLength="1" d="m15.4 8.6-2 5.4-5.4 2 2-5.4Z"/></g></symbol><symbol id="ic-bolt" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M13.2 2.6 5.4 13.4h5.4l-.8 8 7.8-10.8h-5.4Z"/></g></symbol><symbol id="ic-brush" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M19.3 3.4c1 1 1 2.6 0 3.6l-8.6 8.6-4.6 1 1-4.6 8.6-8.6c1-1 2.6-1 3.6 0Z"/><path pathLength="1" d="m14.2 5.6 4.2 4.2"/><path pathLength="1" d="M5.4 18.6c-.6 1.3-1.5 2-2.8 2.2 1-1 .6-2.4 1.6-3.2"/></g></symbol><symbol id="ic-split" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect pathLength="1" x="3" y="3.4" width="7.4" height="17.2" rx="1.8"/><rect pathLength="1" x="13.6" y="3.4" width="7.4" height="17.2" rx="1.8"/><path pathLength="1" d="M12 6.4v11.2"/></g></symbol><symbol id="ic-future" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M3.4 12h12.4"/><path pathLength="1" d="m11.6 7.4 4.6 4.6-4.6 4.6"/><rect pathLength="1" x="18.4" y="3.4" width="2.4" height="17.2" rx="1.2"/></g></symbol><symbol id="ic-cookie" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle pathLength="1" cx="12" cy="12" r="9"/><circle pathLength="1" cx="9" cy="9.6" r="1"/><circle pathLength="1" cx="14.6" cy="11" r="1"/><circle pathLength="1" cx="10.6" cy="15.2" r="1"/></g></symbol><symbol id="ic-consent" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect pathLength="1" x="3" y="3.4" width="18" height="17.2" rx="2.2"/><path pathLength="1" d="m7.6 12.2 2.9 2.9 5.9-6"/></g></symbol><symbol id="ic-plug" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M8.4 2.6v5.2M15.6 2.6v5.2"/><path pathLength="1" d="M5.6 7.8h12.8v3.4a6.4 6.4 0 0 1-12.8 0Z"/><path pathLength="1" d="M12 17.6v3.8"/></g></symbol><symbol id="ic-doc" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M6 2.6h7.6L19 8v13.4H6Z"/><path pathLength="1" d="M13.4 2.6V8H19"/><path pathLength="1" d="M9 12.6h7M9 16.2h5"/></g></symbol><symbol id="ic-chart" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M3.4 20.6h17.2"/><rect pathLength="1" x="5.4" y="12" width="3.4" height="6"/><rect pathLength="1" x="10.8" y="7.6" width="3.4" height="10.4"/><rect pathLength="1" x="16.2" y="4" width="3.4" height="14"/></g></symbol><symbol id="ic-globe" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle pathLength="1" cx="12" cy="12" r="9"/><path pathLength="1" d="M3.2 12h17.6"/><path pathLength="1" d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z"/></g></symbol><symbol id="ic-lock" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect pathLength="1" x="4.2" y="10.2" width="15.6" height="10.4" rx="2.2"/><path pathLength="1" d="M7.8 10.2V7.4a4.2 4.2 0 0 1 8.4 0v2.8"/><path pathLength="1" d="M12 14.2v2.6"/></g></symbol><symbol id="ic-person" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle pathLength="1" cx="12" cy="8" r="3.6"/><path pathLength="1" d="M4.6 20.4a7.4 7.4 0 0 1 14.8 0"/></g></symbol><symbol id="ic-clock" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle pathLength="1" cx="12" cy="12" r="9"/><path pathLength="1" d="M12 6.6V12l3.6 2.2"/></g></symbol><symbol id="ic-house" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="m3.2 10.2 8.8-7 8.8 7"/><path pathLength="1" d="M5.6 12v8.6h12.8V12"/><path pathLength="1" d="M9.8 20.6v-5.2h4.4v5.2"/></g></symbol><symbol id="ic-screen" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect pathLength="1" x="2.6" y="4" width="18.8" height="12.6" rx="2"/><path pathLength="1" d="M8.4 20.4h7.2M12 16.6v3.8"/></g></symbol><symbol id="ic-key" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle pathLength="1" cx="8" cy="12" r="4.4"/><path pathLength="1" d="M12.4 12h8.4"/><path pathLength="1" d="M17.6 12v3.2M20.2 12v2.4"/></g></symbol></svg>'


def css_klein(text):
    """Nimmt Kommentare und Leerraum heraus. Rechenzeichen in calc() behalten ihre Leerzeichen."""
    text = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
    text = re.sub(r'\s+', ' ', text)
    text = re.sub(r'\s*([{};,])\s*', r'\1', text)
    return text.replace(';}', '}').strip()


def stile():
    """Die Stile stehen direkt im Kopf jeder Seite. So braucht das erste Bild keine zweite Anfrage."""
    with open(os.path.join(HIER, 'css', 'style.css'), encoding='utf-8') as f:
        return css_klein(f.read()).replace('url("../assets/', 'url("{{a:assets/').replace('.woff2")', '.woff2}}")')


def skripte_klein():
    """Schreibt js/*.min.js. Mit „pip install rjsmin“ ohne Kommentare und Leerraum, sonst als Kopie.
    Zurück kommt ein kurzes Kennzeichen, damit Browser nach einer Änderung die neue Datei holen."""
    import hashlib
    try:
        from rjsmin import jsmin
    except ImportError:
        print('Hinweis: rjsmin fehlt, die Skripte werden unverkleinert übernommen (pip install rjsmin).')
        def jsmin(t):
            return t
    summe = hashlib.sha1()
    for name in SKRIPTE:
        with open(os.path.join(HIER, 'js', name + '.js'), encoding='utf-8') as f:
            klein = jsmin(f.read())
        summe.update(klein.encode())
        with open(os.path.join(HIER, 'js', name + '.min.js'), 'w', encoding='utf-8') as f:
            f.write(klein)
    return summe.hexdigest()[:8]


SKRIPTE = ('main', 'linien', 'ki')
STILE = stile()
STAND = skripte_klein()


def baue(seite, modus):
    tiefe = seite['pfad'].count('/')
    hoch = '../' * tiefe
    if seite is FEHLT and modus != 'artefakt':
        hoch = '/' if modus == 'live' else '/' + VORSCHAU.split('/', 3)[3]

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
    if seite is FEHLT:
        kopf.append('<meta name="robots" content="noindex">')
    elif modus != 'live':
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
        '<style>' + STILE + '</style>',
        "<script>document.documentElement.className='js'</script>",
        # Seitenwechsel: Der Browser bereitet die nächste Seite vor, sobald die Maus kurz auf einem Link ruht.
        '<script type="speculationrules">{"prerender":[{"where":{"selector_matches":"a[href]:not([href^=\\"http\\"]):not([href^=\\"#\\"]):not([href^=\\"mailto\\"]):not([href^=\\"tel\\"])"},"eagerness":"moderate"}]}</script>',
    ]
    for block in daten:
        kopf.append('<script type="application/ld+json">' + json.dumps(block, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + '</script>')
    if seite is FEHLT:
        kopf = [z for z in kopf if 'rel="canonical"' not in z and 'property="og:url"' not in z]
    nacht = seite['key'] == 'ki'  # die KI-Seite ist dunkel, auch der Kopf von Anfang an
    kopf += ['</head>', '<body class="nachts">' if nacht else '<body>', '']

    def punkt(key):
        s = NACH_KEY[key]
        hier = ' aria-current="page"' if s is seite else ''
        return f'<a href="{{{{u:{s["pfad"]}}}}}"{hier}>{e(s["name"])}</a>'

    logo = '<img src="{{a:assets/logo-fairwilly.svg}}" alt="Fairwilly, webservices and more" width="1247" height="226"><span class="vh">, zur Startseite</span>'
    leiste = '\n'.join([
        '<a class="skip" href="#inhalt">Zum Inhalt springen</a>', '',
        SPRITE, '',
        '<header class="head is-dark" id="head">' if nacht else '<header class="head" id="head">', '  <div class="head__bar">',
        f'    <a class="logo" href="{{{{u:}}}}">{logo}</a>',
        '    <nav class="nav" id="nav" aria-label="Hauptmenü">',
        *['      ' + punkt(k) for k in MENUE],
        '    </nav>',
        '    <a class="btn btn--green btn--sm head__cta" href="#kontakt"><svg class="btn__i" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><rect x="2.3" y="3.2" width="11.4" height="11" rx="1.8"/><path d="M2.3 6.6h11.4M5.2 1.8v2.4M10.8 1.8v2.4M5.5 9.3h1.2M9.3 9.3h1.2M5.5 11.8h1.2M9.3 11.8h1.2"/></svg>Beratungstermin</a>',
        '    <button class="burger" id="burger" type="button" aria-expanded="false" aria-controls="nav" aria-label="Menü öffnen"><span></span><span></span></button>',
        '  </div>', '</header>', '', '<main id="inhalt">', ''])

    block = lies('kontakt-block.html')
    # Das Fuß-Menü kommt aus der Liste oben, damit es zu den Seiten passt
    fuss = '<nav class="foot__col foot__col--zwei" aria-label="Seiten">\n      <p class="foot__ct">Seiten</p>\n' + '\n'.join('      ' + punkt(k) for k in FUSSMENUE) + '\n    </nav>'
    block = re.sub(r'<nav class="foot__col" aria-label="Seiten">.*?</nav>', lambda m: fuss, block, flags=re.S)

    stand = '' if modus == 'artefakt' else '?v=' + STAND
    ende = ['', '</main>', '', '<script src="{{a:js/main.min.js}}' + stand + '" defer></script>']
    if nacht:
        ende.append('<script src="{{a:js/ki.min.js}}' + stand + '" defer></script>')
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
    with open(os.path.join(ziel, '404.html'), 'w', encoding='utf-8') as f:
        f.write(baue(FEHLT, modus))
    if modus == 'live':
        with open(os.path.join(ziel, 'robots.txt'), 'w', encoding='utf-8') as f:
            f.write(f'User-agent: *\nAllow: /\n\nSitemap: {LIVE}/sitemap.xml\n')
        with open(os.path.join(ziel, 'sitemap.xml'), 'w', encoding='utf-8') as f:
            f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                    + ''.join(f'  <url><loc>{LIVE}{s["live"]}</loc></url>\n' for s in SEITEN) + '</urlset>\n')
    print(f'{len(SEITEN)} Seiten gebaut ({modus}) in {ziel}')


if __name__ == '__main__':
    main()
