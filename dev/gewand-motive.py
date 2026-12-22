# Heldenbuch — die gemalten Bilder auf den Karten im Buch (Zauber, Merkmale).
#
#   python dev/gewand-motive.py      schreibt bilder/gewand/motiv-*.svg
#
# Alle von Hand gezeichnet, 96er Raster, dieselbe Machart: Tuschekontur,
# Verlauf von Licht zu Schatten (Licht links oben), Glanzkante, dahinter
# ein farbiger Grund mit Schein, ringsum der Goldrahmen. Welches Bild ein
# Merkmal bekommt, entscheidet merkmalMotiv in js/util.js.
import os
ZIEL = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'bilder', 'gewand')
T = '#24120a'                                                        # Tusche

def lin(i, *f, w='x1="0" y1="0" x2="0.7" y2="1"'):
    n = len(f) - 1
    return f'<linearGradient id="{i}" {w}>' + ''.join(f'<stop offset="{k/n:.2f}" stop-color="{c}"/>' for k, c in enumerate(f)) + '</linearGradient>'
def rad(i, *f, w='cx=".4" cy=".34" r=".75"'):
    n = len(f) - 1
    return f'<radialGradient id="{i}" {w}>' + ''.join(f'<stop offset="{k/n:.2f}" stop-color="{c}"/>' for k, c in enumerate(f)) + '</radialGradient>'

DEFS = (lin('stahl', '#fbfaf4', '#c9c8c4', '#7c7a7c') + lin('gold', '#fff0b0', '#e2a83c', '#85500f') + lin('leder', '#c98850', '#8a4f28', '#4a2611')
        + lin('bein', '#fffaea', '#e6cfa2', '#a27a48') + lin('rot', '#ff8f70', '#c32c22', '#6a0f10') + lin('papier', '#fff6da', '#ecd29a', '#b98d50')
        + '<filter id="weich" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2"/></filter>'
        + '<filter id="wurf" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="1" dy="2.6" stdDeviation="1.8" flood-color="#0c0402" flood-opacity=".6"/></filter>'
        + '<clipPath id="feld"><rect x="7" y="7" width="82" height="82" rx="4"/></clipPath>')

def bild(name, hell, mitte, dunkel, inhalt, defs=''):
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><defs>{DEFS}{rad('grund', hell, mitte, dunkel, w='cx=".46" cy=".42" r=".72"')}{defs}</defs>
<rect x="1" y="1" width="94" height="94" rx="9" fill="#1c0e07"/><rect x="2.6" y="2.6" width="90.8" height="90.8" rx="7.6" fill="url(#gold)"/>
<rect x="5.4" y="5.4" width="85.2" height="85.2" rx="5.4" fill="#2a1409"/><rect x="7" y="7" width="82" height="82" rx="4" fill="url(#grund)"/>
<g clip-path="url(#feld)"><ellipse cx="46" cy="42" rx="30" ry="28" fill="{hell}" opacity=".5" filter="url(#weich)"/>
<g filter="url(#wurf)" stroke="{T}" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round">{inhalt}</g>
<path d="M7 7h82v5c-30 2-60 6-82 18z" fill="#fff" opacity=".10"/><rect x="7" y="7" width="82" height="82" rx="4" fill="none" stroke="#000" stroke-opacity=".38" stroke-width="3"/></g></svg>'''
    os.makedirs(ZIEL, exist_ok=True)
    open(os.path.join(ZIEL, f'motiv-{name}.svg'), 'w', encoding='utf-8', newline='\n').write(svg)

def n(d, f, extra=''): return f'<path d="{d}" fill="{f}" {extra}/>'
def o(d, f, a=1): return f'<path d="{d}" fill="{f}" opacity="{a}" stroke="none"/>'      # ohne Kontur
def s(d, c, w=1.4, a=1): return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" opacity="{a}"/>'
def k(x, y, r, f, extra=''): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}" {extra}/>'
def funke(x, y, r, c='#fff3c0', a=1): return o(f'M{x} {y-r}Q{x+r*.16} {y-r*.16} {x+r} {y}Q{x+r*.16} {y+r*.16} {x} {y+r}Q{x-r*.16} {y+r*.16} {x-r} {y}Q{x-r*.16} {y-r*.16} {x} {y-r}Z', c, a)

# ── Klasse: gekreuzte Schwerter ──
schwert = (n('M48 9l5.6 8-1.2 42h-8.8l-1.2-42z', 'url(#stahl)') + o('M48 10.5l4.6 7-1.1 40.5H48z', '#4a4650', .42) + s('M48 18v38', '#fff', 1.3, .75)
           + n('M32.5 58.5c5-3.6 26-3.6 31 0l1.2 5c-7-3-26.400-3-33.400 0z', 'url(#gold)') + n('M44.600 63h6.800l-.6 13h-5.600z', 'url(#leder)')
           + s('M44.800 66.500l6.200 2M44.900 70l6 2', '#f0c890', 1.1, .8) + k(48, 79.5, 4.4, 'url(#gold)') + k(46.8, 78.2, 1.2, '#fff6cf', 'stroke="none"'))
bild('klasse', '#e8644a', '#a82b20', '#4d0d0b', f'<g transform="rotate(43 48 49)">{schwert}</g><g transform="rotate(-43 48 49)">{schwert}</g>')

# ── Hervorrufung: Flamme ──
bild('hervorrufung', '#ff9c4a', '#8f2c12', '#2c0a07',
     n('M51 11c3 14 22 21 21 42-.8 18-11 30-25 30S23 73 24 57c.8-11 9-15 10-28 7 4 10 10 10 16 6-9 8-21 7-34z', 'url(#fl)')
     + o('M50 36c2 9 13 14 12 27-.7 11-7 17-15 17s-14-6-13-16c.8-7 6-10 7-17 4 3 6 7 6 11 3-6 4-14 3-22z', 'url(#gl)')
     + o('M47 57c7 6 8 10 7 15-1 5-4 7-7 7s-7-3-6-8 5-7 6-14z', '#fffbe0') + s('M31 48c-3 5-4 9-3 14', '#ffd98a', 1.8, .7)
     + funke(20, 32, 4, '#ffd27a') + funke(77, 28, 5, '#ffd27a') + funke(74, 74, 3, '#ffb24a') + funke(17, 66, 3, '#ffb24a'),
     lin('fl', '#ffb347', '#ee5a1c', '#9c1a0c') + lin('gl', '#fff0a0', '#ffc13a', '#f57e1a', w='x1=".5" y1="1" x2=".5" y2="0"'))

# ── Bann: Schild mit Stern ──
bild('bann', '#ffe08a', '#a67a1e', '#3b2608',
     n('M48 11c10 7 20 9 31 9 1 30-9 53-31 66C26 73 16 50 17 20c11 0 21-2 31-9z', 'url(#gold)')
     + n('M48 19c8 5 15 7 23 7.500 0 24-7 41-23 51.500C32 67.500 25 50.500 25 26.500 33 26 40 24 48 19z', 'url(#sb)', 'stroke-width="1.500"')
     + o('M48 20c8 5 14 6.500 22 7 0 23-7 39.500-22 49.500z', '#0b1838', .34) + s('M28.500 30c0 14 3 26 9 34', '#cfe2ff', 1.8, .6)
     + funke(48, 46, 17, 'url(#gold)') + f'<g transform="rotate(45 48 46)">{funke(48, 46, 10, "#fff1b8")}</g>' + k(48, 46, 3.2, '#fffbe6', 'stroke-width="1.200"'),
     lin('sb', '#7fa9ea', '#345a9e', '#162a5a'))

# ── Erkenntnis: Auge ──
strahl = ''.join(f'<path d="M48 47m0-26l2.400-11-2.400-3.500-2.400 3.500z" fill="url(#gold)" stroke-width="1.200" transform="rotate({w} 48 47)"/>' for w in (-52, -26, 0, 26, 52))
bild('erkenntnis', '#7fe0d4', '#1d6f74', '#07292f',
     strahl + n('M10 51c14-23 62-23 76 0-14 21-62 21-76 0z', 'url(#bein)') + o('M12 50c14-20 58-20 72 0-16-12-56-12-72 0z', '#5a3418', .42)
     + k(48, 50, 14.5, 'url(#ir)') + ''.join(f'<path d="M48 41v-4" stroke="#d9fff4" stroke-width="1.100" opacity=".7" transform="rotate({w} 48 50)"/>' for w in range(0, 360, 24))
     + k(48, 50, 6.600, '#0d0a14') + k(43.500, 45, 3.200, '#fff', 'stroke="none"') + k(52, 55, 1.500, '#fff', 'stroke="none" opacity=".7"')
     + s('M10 51c14-23 62-23 76 0', T, 3.2) + s('M22 72c8 5 14 6 26 6s18-1 26-6', '#f0c55a', 2.2, .9) + k(48, 81, 2.6, 'url(#gold)', 'stroke-width="1.200"'),
     rad('ir', '#a8fff0', '#23a596', '#084a55'))

# ── Illusion: Maske ──
bild('illusion', '#c3a0f0', '#5b3a94', '#1c0f3a',
     n('M17 34C6 40 8 60 16 72c0-10 4-18 9-22zM79 34c11 6 9 26 1 38 0-10-4-18-9-22z', 'url(#rot)')
     + n('M18 24c16-8 44-8 60 0 4 26-5 50-30 61C23 74 14 50 18 24z', 'url(#bein)') + o('M48 18.500c11 0 22 2 29.500 6 3.500 25-5 48-29.500 59.500z', '#5b3a94', .40)
     + n('M26 42c4-9 15-9 18 1-5 6-13 6-18-1zM70 42c-4-9-15-9-18 1 5 6 13 6 18-1z', '#1b0c1e') + s('M25 35c5-6 13-7 19-2M71 35c-5-6-13-7-19-2', '#8a5a2a', 2.2)
     + n('M31 61c10 7 24 7 34 0-2 12-8 17-17 17s-15-5-17-17z', '#1b0c1e') + s('M36 64.500c8 3.500 16 3.500 24 0', '#fff6de', 2)
     + n('M48 21l4 6-4 7-4-7z', 'url(#rot)', 'stroke-width="1.300"') + s('M24 28c-1 14 1 26 6 35', '#fff', 2, .8))

# ── Nekromantie: Schaedel ──
bild('nekromantie', '#9fd48a', '#3d5a3c', '#10190f',
     n('M48 11c22 0 33 15 32 33-.6 9-5 13-9 17l-1 12c-8 8-36 8-44 0l-1-12c-4-4-8.400-8-9-17-1-18 10-33 32-33z', 'url(#bein)')
     + o('M50 12c20 1 30 15 29 32-.6 9-5 13-9 17l-1 12c-4 4-11 6-19 6 14-18 14-48 0-67z', '#4a3418', .36)
     + n('M25 47c0-9 7-12 13-10s8 8 5 14-18 6-18-4zM71 47c0-9-7-12-13-10s-8 8-5 14 18 6 18-4z', '#140d0c')
     + k(35, 47.500, 3.4, '#8dff7a', 'stroke="none" filter="url(#weich)"') + k(61, 47.500, 3.4, '#8dff7a', 'stroke="none" filter="url(#weich)"')
     + k(35, 47.500, 2, '#e4ffd8', 'stroke="none"') + k(61, 47.500, 2, '#e4ffd8', 'stroke="none"')
     + n('M48 53l4.500 9c-3 2-6 2-9 0z', '#140d0c', 'stroke-width="1"') + s('M33 69v7M40.500 70.500v7.500M48 71v8M55.500 70.500v7.500M63 69v7M27 69c12 4 30 4 42 0', T, 1.700)
     + s('M56 13l-4 8 5 5-3 7', '#6b4a28', 1.600) + s('M26 26c4-6 9-9 15-10', '#fff', 2.4, .85))

# ── Beschwoerung: Tor aus Runen ──
rune = ''.join(f'<path d="M48 14.500v5m-1.800-3.500l3.600 2" stroke="#fff3bf" stroke-width="1.500" transform="rotate({w} 48 48)"/>' for w in range(0, 360, 45))
bild('beschwoerung', '#8fd0ff', '#2a5ea0', '#0a1c3e',
     k(48, 48, 36, 'url(#gold)') + k(48, 48, 27, 'url(#tor)') + rune
     + s('M48 48c4-6 12-2 10 5-3 9-18 8-20-3-2-13 14-20 24-11 10 10 4 27-11 29', '#dff4ff', 3, .95) + s('M48 48c-4 6-12 2-10-5', '#9ad4ff', 2.200, .9)
     + k(48, 48, 5, '#ffffff', 'stroke="none" filter="url(#weich)"') + k(48, 48, 2.800, '#fff', 'stroke="none"')
     + funke(33, 34, 4) + funke(63, 61, 5) + funke(36, 64, 3) + s('M17 36a33 33 0 0 1 18-18', '#fff8d8', 2, .8),
     rad('tor', '#d4f3ff', '#3a86d8', '#0c1f52', w='cx=".5" cy=".5" r=".6"'))

# ── Verwandlung: Falter ──
fl = (n('M46 45C40 20 18 10 11 21c-6 13 8 30 34 30z', 'url(#fa)') + n('M45 50c-16 1-27 11-22 23 7 11 20-1 24-17z', 'url(#fb)')
      + o('M40 41C34 27 23 20 17 25c-3 8 8 18 23 20z', '#f6ffd0', .55) + s('M44 46C36 34 27 27 18 25M43 49c-10-2-19-7-27-15', '#1d4a2c', 1.200, .7)
      + k(21, 32, 3.600, '#ffcf5a', 'stroke-width="1.200"') + k(32, 66, 3.200, '#ffcf5a', 'stroke-width="1.200"'))
bild('verwandlung', '#b6ef9a', '#2f7a48', '#0b2c1a',
     fl + f'<g transform="matrix(-1 0 0 1 96 0)">{fl}</g>' + s('M46 34c-3-9-8-14-14-16M50 34c3-9 8-14 14-16', T, 2) + k(32, 18, 1.800, T) + k(64, 18, 1.800, T)
     + n('M48 32c4.500 0 5 6 4.400 14S50 74 48 78c-2-4-3.800-24-4.400-32S43.500 32 48 32z', 'url(#leder)') + s('M45 46h6M45.400 53h5.200M46 60h4', '#f3c78f', 1.300, .8),
     lin('fa', '#d8f77a', '#3fae5c', '#14603c') + lin('fb', '#ffd774', '#e08a2c', '#8a3c10'))

# ── Verzauberung: Herz mit Ranke ──
bild('verzauberung', '#ff9ad2', '#8c2566', '#300a24',
     n('M48 84C17 63 11 43 18 29c8-14 24-11 30 3 6-14 22-17 30-3 7 14 1 34-30 55z', 'url(#hz)') + o('M49 34c7-14 21-15 28-4 7 14 0 32-28 52 16-16 14-34 0-48z', '#3d0420', .34)
     + o('M23 32c4-8 13-9 18-2-7-1-13 3-15 12-4-3-5-6-3-10z', '#fff', .72)
     + s('M20 66c12 8 22-2 28-12s16-18 28-12M76 42c4 3 1 8-3 6', '#ffe08a', 3) + s('M20 66c12 8 22-2 28-12s16-18 28-12', '#fffbe0', 1.100)
     + funke(76, 20, 6) + funke(17, 20, 4) + funke(80, 70, 4), lin('hz', '#ffa3b8', '#e02a58', '#7a0a30'))

# ── Volk: Stammbaum ──
bild('volk', '#ffe6a0', '#5f8a4a', '#16301c',
     o('M7 80c20-9 60-9 82 0v10H7z', '#24401f') + n('M36 86c6-6 8-14 6-24-2-7-7-10-13-13l3-4c7 2 11 5 14 10 2-7 7-11 15-14l3 5c-9 4-12 10-12 18 0 9 2 16 8 22-8-3-17-3-24 0z', 'url(#leder)')
     + s('M45 80c2-8 1-14 0-20', '#e8b27a', 1.600, .7)
     + n('M20 50c-9-3-9-15 0-17-1-10 9-15 16-10 4-10 20-10 24 0 9-4 17 3 15 12 9 3 8 15-1 17-6 6-14 5-18 1-6 5-14 5-19 0-6 3-13 2-17-3z', 'url(#laub)')
     + o('M27 34c2-7 8-9 13-6-6 1-9 5-9 10-3 0-5-2-4-4zM50 24c5-3 10-1 12 4-5-2-9 0-11 3-2-2-3-5-1-7z', '#f4ffc0', .65)
     + s('M34 44c4 4 10 3 12-1M56 42c4 4 9 3 11-1', '#12401c', 1.600, .8) + k(38, 50, 2.400, '#ff8a5a', 'stroke-width="1"') + k(62, 49, 2.400, '#ff8a5a', 'stroke-width="1"') + k(49, 36, 2.400, '#ffd25a', 'stroke-width="1"'),
     lin('laub', '#c8ee74', '#4f9a3e', '#1c5228'))

# ── Hintergrund: Schriftrolle mit Siegel ──
bild('hintergrund', '#ffd98a', '#9a6420', '#371c06',
     n('M24 20h46c5 0 6 5 3 9l-2 41H26z', 'url(#papier)') + n('M20 13h52c7 0 7 12 0 12H20c-7 0-7-12 0-12z', 'url(#papier)') + n('M24 68h52c7 0 7 13 0 13H24c-7 0-7-13 0-13z', 'url(#papier)')
     + o('M20 20h54c3 0 4 2 0 4H20c-3 0-4-3 0-4zM24 75h54c2 0 3 4-1 5H24c-3 0-4-4 0-5z', '#7a4c1c', .45)
     + s('M33 34h28M33 41h31M33 48h24M33 55h15', '#6a4420', 2.200, .85) + s('M29 22v44', '#fff', 1.600, .7)
     + n('M57 60l-3 20 7-4 5 6 2-21z', 'url(#rot)', 'stroke-width="1.600"')
     + n('M62 45c3-2 5 1 8 1s4 3 4 6 3 4 2 7-4 4-6 6-5 1-8 1-4-3-6-4-4-3-3-6 0-5 2-7 4-3 7-4z', 'url(#rot)') + funke(64.500, 56, 6, '#ffb9a0') + s('M57 52c2-3 4-4 7-4', '#ffd0c0', 1.600, .9))

# ── Talent: Orden ──
bild('talent', '#e6b0ff', '#6a3290', '#220b38',
     n('M27 9l15 2 9 36-14 3zM69 9l-15 2-9 36 14 3z', 'url(#rot)') + o('M33 10l4 .5 10 36-5 2z', '#ffd9b0', .8) + o('M63 10l-4 .5-10 36 5 2z', '#ffd9b0', .5)
     + k(48, 60, 23, 'url(#gold)') + k(48, 60, 17.500, 'url(#sch)', 'stroke-width="1.300"')
     + n('M48 45.500l4.300 9.400 10.200 1.200-7.500 7 2 10.100-9-5-9 5 2-10.100-7.500-7 10.200-1.200z', 'url(#gold)', 'stroke-width="1.600"') + o('M48 47l3.700 8.500 9 1.200-12.700 5.800z', '#fff8cc', .75)
     + s('M30 52a20 20 0 0 1 11-10.500', '#fffbe0', 2.200, .9) + funke(78, 34, 5), lin('sch', '#a4561c', '#7a3a10', '#4d2008'))

# ── Chronik: Sanduhr ──
bild('chronik', '#a8d4ff', '#35588c', '#101f3c',
     n('M31 22h34c0 14-9 18-13 26 4 8 13 12 13 26H31c0-14 9-18 13-26-4-8-13-12-13-26z', 'url(#glas)')
     + o('M35 32c7-3 19-2 26-1-2 7-7 10-11 15h-4c-4-5-9-8-11-14z', 'url(#sand)') + o('M47.200 46h1.600v18h-1.600z', '#ffe08a') + o('M34 72.500c2-8 9-9 14-13 5 4 12 5 14 13z', 'url(#sand)')
     + s('M35.500 27c.5 6 4 10 7.500 14', '#fff', 2.200, .9) + n('M26 12h44c4 0 4 10 0 10H26c-4 0-4-10 0-10zM26 74h44c4 0 4 11 0 11H26c-4 0-4-11 0-11z', 'url(#leder)')
     + s('M27 15h40M27 77.500h40', '#f2c690', 1.600, .8) + s('M25.500 23v50M70.500 23v50', T, 5) + s('M25.500 23v50M70.500 23v50', '#d9a042', 2.200),
     lin('glas', '#f2fbff', '#a9cfe6', '#5f8fb4') + lin('sand', '#ffeaa0', '#e8b04a', '#b06c1a'))

# ── Sonstiges: Truhe ──
bild('sonst', '#ffcf86', '#83501f', '#2c1606',
     n('M14 44c0-20 12-26 34-26s34 6 34 26z', 'url(#leder)') + n('M14 44h68v34c0 3-2 4-4 4H18c-2 0-4-1-4-4z', 'url(#leder)') + o('M50 44h31v36H50z', '#200c04', .30)
     + s('M16 56h64M16 69h64M20 34c14-5 42-5 56 0', '#2f1508', 1.700, .8) + n('M22 21c-3 5-4 12-4 23v38h9V44c0-11 1-20 4-26zM74 21c3 5 4 12 4 23v38h-9V44c0-11-1-20-4-26z', 'url(#gold)', 'stroke-width="1.700"')
     + n('M12 42h72v6H12z', 'url(#gold)', 'stroke-width="1.700"') + n('M41 40h14v12c0 5-3 8-7 8s-7-3-7-8z', 'url(#gold)') + k(48, 48, 2.400, '#1a0a04', 'stroke="none"') + o('M47 48h2l1 7h-4z', '#1a0a04')
     + s('M30 24c6-3 14-3.500 20-3.500', '#ffdca8', 2, .7) + funke(72, 16, 6) + funke(20, 13, 4))

# ── Bewegung: Stiefel ──
stiefel = (n('M34 14h22l-1 34c2 8 12 9 21 13 5 3 6 9 5 15H33c-2-20 2-34 1-62z', 'url(#leder)') + o('M48 15h7l-1 34c2 8 12 9 21 13 4 2 5 7 4 11-14 0-22-4-28-14-4-10-4-26-3-44z', '#220d04', .36)
           + n('M32 76h50c1 4 0 7-2 7H33c-2 0-2-4-1-7z', '#3a1c0c') + n('M31 12h27l1 9c-9 3-20 3-29 0z', 'url(#papier)') + s('M52 30l-9 3M52 37l-9 3M52 44l-8 3', '#f6d9a0', 2)
           + s('M38 24c0 16 0 30-1 46', '#f1b67c', 2, .75))
bild('stiefel', '#bfe3a0', '#4c7a3c', '#152a14', o('M7 78c24-6 58-6 82 0v12H7z', '#223d1a') + f'<g transform="translate(-14 -5) scale(.96)" opacity=".92">{stiefel}</g><g transform="translate(4 3) scale(.98)">{stiefel}</g>')
print(len([f for f in os.listdir(ZIEL) if f.startswith('motiv-')]), 'Motive')
