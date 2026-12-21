# Heldenbuch — die Materialien des Buch-Gewands, gerechnet.
#
#   python dev/gewand-bilder.py            alle Bilder nach bilder/gewand/
#   python dev/gewand-bilder.py leder      nur eines
#
# Braucht numpy und Pillow, sonst nichts; keine fremden Vorlagen. Der Blick
# ist der einer Buchillustration: glatte, weich schattierte Flaechen, klare
# Kanten mit dunkler Kontur, dazu die kleinen Dinge — Naht, Kerben, Nieten.
# Jede Form ist ein Hoehenprofil, das von links oben beleuchtet wird. Alles
# in doppelter Aufloesung (background-size ist die Haelfte), Kacheln nahtlos.
import os, sys
import numpy as np
from PIL import Image, ImageDraw

ZIEL = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'bilder', 'gewand')
LICHT = np.array([-0.48, -0.60, 0.64]); LICHT = LICHT / np.linalg.norm(LICHT)
HALB = LICHT + np.array([0, 0, 1.0]); HALB = HALB / np.linalg.norm(HALB)

def rauschen(h, w, beta, saat, sx=1.0, sy=1.0, tief=0.0):
    """Nahtloses Rauschen, Mittel 0, Streuung 1. beta: je hoeher, desto weicher.
    sx/sy strecken es, tief schneidet lange Wellen ab."""
    r = np.random.default_rng(saat)
    fy = np.fft.fftfreq(h)[:, None] * h * sy; fx = np.fft.rfftfreq(w)[None, :] * w * sx
    f = np.sqrt(fx * fx + fy * fy); f[0, 0] = 1
    a = f ** (-beta / 2); a[0, 0] = 0
    if tief: a = a * (f > tief)
    b = np.fft.irfft2(np.fft.rfft2(r.standard_normal((h, w))) * a, s=(h, w))
    return (b - b.mean()) / b.std()

def weich(a, s):
    h, w = a.shape
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.rfftfreq(w)[None, :]
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (fx * fx + fy * fy)), s=(h, w))

def zellen(n, weite, saat, X=None, Y=None):
    """F1 und F2 eines nahtlosen Zellrauschens (Abstand zum naechsten Punkt)."""
    r = np.random.default_rng(saat); g = n // weite; s = n / g
    px = r.random((g, g)); py = r.random((g, g))
    cx = np.floor(X / s).astype(int); cy = np.floor(Y / s).astype(int)
    f1 = np.full(X.shape, 9e9); f2 = f1.copy()
    for dy in (-2, -1, 0, 1, 2):
        for dx in (-2, -1, 0, 1, 2):
            ix, iy = cx + dx, cy + dy
            d = np.hypot((ix + px[iy % g, ix % g]) * s - X, (iy + py[iy % g, ix % g]) * s - Y)
            f2 = np.where(d < f1, f1, np.minimum(f2, d)); f1 = np.minimum(f1, d)
    return f1, f2

def normalen(h, rand='wrap'):
    if rand == 'wrap':
        gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
    else:
        gy, gx = np.gradient(h)
    l = np.sqrt(gx * gx + gy * gy + 1)
    return -gx / l, -gy / l, 1 / l

def licht(n): return np.clip(n[0] * LICHT[0] + n[1] * LICHT[1] + n[2] * LICHT[2], 0, 1)
def glanz(n, hart): return np.clip(n[0] * HALB[0] + n[1] * HALB[1] + n[2] * HALB[2], 0, 1) ** hart
def stufe(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def farbe(r, g, b): return np.array([r, g, b], float)[None, None, :] / 255

def sichern(name, rgb, alpha=None, guete=84):
    os.makedirs(ZIEL, exist_ok=True)
    a = np.clip(rgb * 255, 0, 255)
    if a.ndim == 2: a = np.repeat(a[:, :, None], 3, 2)
    a = a + np.random.default_rng(1).uniform(-0.5, 0.5, a.shape)
    b = np.clip(a, 0, 255).astype('uint8')
    if alpha is not None: b = np.dstack([b, np.clip(alpha * 255, 0, 255).astype('uint8')])
    p = os.path.join(ZIEL, name + '.webp')
    Image.fromarray(b).save(p, quality=guete, method=6)
    print('%-16s %4d x %-4d %5.0f KB' % (name, b.shape[1], b.shape[0], os.path.getsize(p) / 1024))

# ── Leder: glatt, mit feiner Pore und Pinselwolken ──
def feinrelief(n, saat, zelle=9):
    Y, X = np.mgrid[0:n, 0:n].astype(float)
    vx, vy = rauschen(n, n, 2.6, saat) * 4, rauschen(n, n, 2.6, saat + 1) * 4
    a1, a2 = zellen(n, zelle, saat + 2, X + vx, Y + vy)
    h = np.sin(np.clip((a2 - a1) / (zelle * 0.55), 0, 1) * np.pi / 2)
    return weich(h, 1.0) + rauschen(n, n, 1.4, saat + 3) * 0.12

def leder():
    n = 1024
    h = feinrelief(n, 11); N = normalen(h * 0.62)
    l = 1 + (licht(N) / LICHT[2] - 1) * 0.55
    wolke = rauschen(n, n, 2.8, 40) * 0.055 + rauschen(n, n, 2.2, 41, sx=0.35) * 0.035
    kratz = np.exp(-(rauschen(n, n, 2.5, 42, sx=0.5) / 0.018) ** 2) * stufe(0.4, 1.4, rauschen(n, n, 2.8, 43))
    c = farbe(98, 60, 40) * (l * (1 + wolke) - kratz * 0.10)[..., None]
    c = c + farbe(255, 205, 160) * (glanz(N, 30) * 0.035)[..., None]
    sichern('leder', c, guete=74)
    # Dieselbe Pore ohne Farbe, um Grau 50 % herum: legt sich mit
    # background-blend-mode: hard-light auf jede Lederfarbe. Flach, weil
    # Schrift darauf steht.
    m = 0.5 + (l - l.mean()) * 0.42 + rauschen(n, n, 2.4, 44) * 0.022
    sichern('narbe', np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype('uint8')).resize((512, 512), Image.LANCZOS)) / 255.0, guete=70)

# ── Pergament: warm und glatt, mit weichen Wolken und wenigen Fasern ──
def pergament():
    n = 1200; r = np.random.default_rng(7)
    b = Image.new('L', (n, n), 0); d = ImageDraw.Draw(b)
    for _ in range(420):
        x, y = r.uniform(0, n, 2); w = r.uniform(0, 2 * np.pi); k = r.normal(0, 0.06); p = []
        for _ in range(int(r.uniform(5, 20))):
            p.append((x, y)); x += 5 * np.cos(w); y += 5 * np.sin(w); w += k + r.normal(0, 0.05)
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                q = [(a + ox, c + oy) for a, c in p]
                if any(-20 < a < n + 20 and -20 < c < n + 20 for a, c in q): d.line(q, fill=int(r.uniform(50, 220)), width=1)
    faser = weich(np.asarray(b) / 255.0, 0.8)
    N = normalen(weich(rauschen(n, n, 1.3, 24), 1.0) * 0.12)
    ton = 0.020 * rauschen(n, n, 3.0, 21) + 0.009 * rauschen(n, n, 2.0, 22) + (licht(N) / LICHT[2] - 1) * 0.32 - 0.045 * faser
    c = farbe(241, 222, 184) * (1 + ton)[..., None]
    c = c - farbe(5, 14, 28) * np.clip(rauschen(n, n, 3.1, 25), 0, 3)[..., None] * 0.42
    sichern('pergament', c, guete=74)

# ── Der Grund unter dem Buch: Schiefer, kaum mehr als ein Hauch ──
def grund():
    n = 1024
    N = normalen(weich(rauschen(n, n, 1.5, 50), 1.2) * 0.35)
    ton = 0.035 * rauschen(n, n, 2.8, 51) + 0.02 * rauschen(n, n, 2.2, 52, sx=4) + (licht(N) / LICHT[2] - 1) * 0.35
    sichern('grund', farbe(56, 62, 72) * (1 + ton)[..., None], guete=70)

# ── Metall: matte, warme Bronze mit dunkler Kontur ──
def bezier(p0, p1, p2, p3, n=14):
    t = np.linspace(0, 1, n)[:, None]; p0, p1, p2, p3 = map(np.array, (p0, p1, p2, p3))
    return list(map(tuple, (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3))

def abstand(X, Y, pts):
    """Abstand zum geschlossenen Linienzug, innen positiv."""
    f = np.full(X.shape, 9e9); innen = np.zeros(X.shape, bool)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
        vx, vy = x1 - x0, y1 - y0; l = vx * vx + vy * vy
        if l < 1e-9: continue
        t = np.clip(((X - x0) * vx + (Y - y0) * vy) / l, 0, 1)
        f = np.minimum(f, np.hypot(X - x0 - t * vx, Y - y0 - t * vy))
        if y0 != y1: innen ^= ((y0 > Y) != (y1 > Y)) & (X < (x1 - x0) * (Y - y0) / (y1 - y0) + x0)
    return np.where(innen, f, -f)

def metall(h, d, saat, grund=(133, 110, 88)):
    N = normalen(h, 'rand')
    L = licht(N)
    fleck = rauschen(*h.shape, 2.4, saat) * 0.05 + rauschen(*h.shape, 1.6, saat + 1) * 0.025
    kratz = np.exp(-(rauschen(*h.shape, 2.4, saat + 2, sx=0.4, sy=1.4) / 0.02) ** 2) * 0.10
    c = farbe(*grund) * ((0.30 + 1.05 * L) * (1 + fleck) - kratz)[..., None]
    c = c + farbe(255, 240, 214) * (glanz(N, 16) * 0.22 + glanz(N, 60) * 0.34)[..., None] * stufe(0.62, 0.95, L)[..., None]
    tief = np.clip((weich(h, 7) - h) * 0.10, 0, 0.55)
    c = c * (1 - tief[..., None] * farbe(200, 215, 230))
    return c * (0.34 + 0.66 * stufe(0.4, 3.4, d))[..., None]                    # die Kontur

def mit_schatten(c, a, dx, dy, s, staerke):
    p = np.zeros_like(a); p[dy:, dx:] = a[:a.shape[0] - dy, :a.shape[1] - dx]
    sch = np.clip(weich(p, s), 0, 1) * staerke
    al = a + sch * (1 - a)
    return c * (a / np.maximum(al, 1e-6))[..., None], al

def verkleinern(a, n): return np.asarray(Image.fromarray(a.astype('float32')).resize((n, n), Image.BOX))

def knauf(h, X, Y, x, y, r, hoch, ring):
    q = np.hypot(X - x, Y - y)
    h = h - 2.2 * np.exp(-((q - r - ring) / 1.8) ** 2)                          # eingelassene Rille
    k = hoch * np.sqrt(np.clip(1 - (q / r) ** 2, 0, 1)) ** 0.9
    return np.where(q < r, 8 + k, h), q

def ecken():
    n = 224; U = 3
    Y, X = np.mgrid[0:n * U, 0:n * U].astype(float) / U
    x, y = X - 12, Y - 12
    lang, breit = 178, 56
    bogen = bezier((0, 30), (0, 10), (10, 0), (30, 0), 12)
    ende = bezier((lang - 8, 0), (lang + 3, 0), (lang + 2, 10), (lang - 2, 18), 7)
    zunge = bezier((lang - 2, 18), (lang - 8, 36), (lang - 18, 40), (lang - 34, 42), 10)
    kehle = bezier((lang - 34, 42), (breit + 44, 44), (breit + 34, breit + 4), (breit + 16, breit + 16), 14)
    halb = ende + zunge + kehle
    pts = bogen + halb + [(b, a) for a, b in reversed(halb)]
    d = abstand(x, y, pts)
    h = 8 * np.sqrt(np.clip(1 - (1 - np.clip(d / 8, 0, 1)) ** 2, 0, 1))         # gerundete Kante
    h = h - 1.9 * np.exp(-((d - 14) / 1.5) ** 2) + 0.9 * np.exp(-((d - 17.5) / 1.6) ** 2)   # Zierrille
    # Ranke auf beiden Armen: gravierte Welle mit Tropfen
    for a, b in ((x, y), (y, x)):
        im = stufe(82, 90, a) * stufe(lang - 26, lang - 34, a) * stufe(19, 22, d)
        welle = np.abs(b - 25 - 4.2 * np.sin((a - 82) / 9.2))
        h = h - 1.7 * np.exp(-(welle / 1.5) ** 2) * im
    h, q = knauf(h, x, y, 46, 46, 21, 16, 5)
    for px, py in ((lang - 17, 17), (17, lang - 17)):
        h, _ = knauf(h, x, y, px, py, 5.6, 4.5, 2.6)
    h = h + rauschen(*h.shape, 3.0, 60, tief=5) * 0.22
    mask = stufe(-0.5, 0.5, d)
    for name, fx, fy in (('lo', 0, 0), ('ro', 1, 0), ('lu', 0, 1), ('ru', 1, 1)):
        dreh = lambda a: (a[:, ::-1] if fx else a)[::-1 if fy else 1]
        kontur = np.minimum(d, np.abs(q - 21) * 1.3 + 0.9)
        c = metall(dreh(h) * U * 0.40, dreh(kontur), 70)
        c = np.dstack([verkleinern(np.clip(c[..., i], 0, 1.2), n) for i in range(3)]); a = np.clip(verkleinern(dreh(mask), n), 0, 1)
        c, al = mit_schatten(c, a, 2, 5, 4, 0.60)
        sichern('ecke-' + name, c, al, guete=88)

def medaille():
    n = 176; U = 3; Y, X = np.mgrid[0:n * U, 0:n * U].astype(float) / U
    x, y = X - n / 2, Y - n / 2 + 1; q = np.hypot(x, y); w = np.arctan2(y, x); r = n / 2 - 8
    band_ = 15.0
    t = np.clip((r - q) / band_, 0, 1); ring = 7 * np.sqrt(np.clip(1 - (2 * t - 1) ** 2, 0, 1))
    seil = np.sin(w * 40 + (r - q) * 0.42)                                       # gedrehte Kordel im Reif
    ring = ring + 0.9 * seil * stufe(0.12, 0.3, t) * stufe(0.88, 0.7, t)
    steg = 2.6 * np.sqrt(np.clip(1 - ((q - (r - band_ - 3)) / 2.4) ** 2, 0, 1))
    d = np.minimum(r - q, np.abs(q - (r - band_)) + 0.6)
    c = metall((ring + steg) * U * 0.55, np.where(q > r - band_ - 5, d, 9), 90, grund=(150, 118, 74))
    ri = r - band_ - 5
    elf = farbe(249, 236, 205) * (1.02 - 0.10 * np.clip((x + y) / (2 * ri) + 0.3, 0, 1))[..., None]
    sch = np.exp(-np.clip(ri - np.hypot(x - 2.5, y - 3.5), 0, 99) / 6.0) * 0.50 + np.exp(-np.clip(ri - q, 0, 99) / 2.0) * 0.40
    elf = elf * (1 - np.clip(sch, 0, 0.85)[..., None] * farbe(140, 185, 230))
    m = stufe(ri - 0.6, ri + 0.6, q)[..., None]; c = elf * (1 - m) + c * m
    a = np.clip(verkleinern(stufe(r + 0.6, r - 0.6, q), n), 0, 1); c = np.dstack([verkleinern(np.clip(c[..., i], 0, 1.2), n) for i in range(3)])
    c, al = mit_schatten(c, a, 1, 3, 2.2, 0.50)
    sichern('medaille', c, al, guete=90)

# ── Das Lesebaendchen: Satin mit abgesteppten Kanten ──
def band():
    h, w = 768, 56; Y, X = np.mgrid[0:h, 0:w].astype(float); u = (X + 0.5) / w
    zug = rauschen(h, 1, 3.4, 31)[:, 0][:, None] * 0.030
    hell = np.exp(-((u - 0.34 - zug) / 0.115) ** 2) * 0.62 + np.exp(-((u - 0.74 + zug * 0.7) / 0.075) ** 2) * 0.20
    form = 0.52 + 0.50 * np.sin(np.pi * np.clip(u, 0, 1)) ** 0.7
    faden = 1 + 0.020 * np.sin(Y * np.pi * 2 / 4) + 0.018 * np.random.default_rng(4).standard_normal((h, 1))
    c = farbe(150, 14, 30) * (form * faden)[..., None] + farbe(236, 60, 72) * (hell * faden)[..., None] * 0.55
    for kx in (6.5, w - 6.5):                                                      # Steppnaht
        an = ((Y % 12) < 7.5) * np.exp(-((X - kx) / 1.1) ** 2)
        c = c * (1 - 0.40 * np.exp(-((X - kx) / 2.0) ** 2))[..., None] + farbe(214, 70, 74) * (an * 0.55)[..., None]
    rand = np.minimum(X, w - 1 - X); c = c * (0.40 + 0.60 * stufe(0, 3.4, rand))[..., None]
    sichern('band', c, guete=86)

# ── Die Naht: Zwirn in einer gedrueckten Rille, fuer border-image (32 je Seite) ──
def naht():
    n = 96; U = 4; Y, X = np.mgrid[0:n * U, 0:n * U].astype(float) / U
    rgb = np.zeros((n * U, n * U, 3)); al = np.zeros((n * U, n * U))
    def dazu(farbe_, a):
        nonlocal rgb, al
        neu = a + al * (1 - a)
        rgb = (farbe_ * a[..., None] + rgb * (al * (1 - a))[..., None]) / np.maximum(neu, 1e-6)[..., None]; al = neu
    for m, quer, vor in ((16, 0, 1), (80, 0, -1), (16, 1, 1), (80, 1, -1)):
        A, B = (X, Y) if not quer else (Y, X)
        # Die Rille laeuft als Rahmen durch, in den Ecken schliesst sie sich
        innen = stufe(14.5, 16, A) * stufe(81.5, 80, A)
        dazu(farbe(24, 12, 6), np.exp(-((B - m) / 2.6) ** 2) * 0.55 * innen)
        dazu(farbe(255, 214, 170), np.exp(-((B - m - 3.6) / 1.1) ** 2) * 0.16 * innen)
    for m, quer in ((16, 0), (80, 0), (16, 1), (80, 1)):
        A, B = (X, Y) if not quer else (Y, X)
        d = np.hypot(np.maximum(np.abs(A - 48) - 8.2, 0), B - m); r = 1.9
        ho = np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1))
        ton = 0.62 + 0.42 * ho - 0.20 * (B - m) / r + 0.10 * np.sin((A + B * 1.4) * 1.9)
        dazu(farbe(188, 132, 88) * ton[..., None], stufe(r + 0.4, r - 0.4, d))
    a = verkleinern(al, n); c = np.dstack([verkleinern(rgb[..., i] * al, n) for i in range(3)]) / np.maximum(a, 1e-6)[..., None]
    sichern('naht', c, a, guete=90)

ALLE = dict(leder=leder, pergament=pergament, grund=grund, ecken=ecken, medaille=medaille, band=band, naht=naht)
if __name__ == '__main__':
    for n in (sys.argv[1:] or ALLE): ALLE[n]()
