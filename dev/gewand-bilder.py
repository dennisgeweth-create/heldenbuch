# Heldenbuch — die Materialien des Buch-Gewands, gerechnet statt gemalt.
#
#   python dev/gewand-bilder.py            alle Bilder nach bilder/gewand/
#   python dev/gewand-bilder.py leder      nur eines
#
# Braucht numpy und Pillow, sonst nichts; keine fremden Vorlagen. Jedes
# Material ist ein Hoehenprofil, das von links oben beleuchtet wird: aus der
# Neigung kommt das Streulicht, aus dem Winkel zum Betrachter der Glanz, aus
# den Tiefen der Schatten. Alles in doppelter Aufloesung (background-size
# ist die Haelfte), die Kacheln sind nahtlos.
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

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

# ── Leder: grobe Narbung aus zwei Zellgroessen, dazwischen Falten ──
def lederrelief(n, saat):
    Y, X = np.mgrid[0:n, 0:n].astype(float)
    vx, vy = rauschen(n, n, 3.0, saat) * 5, rauschen(n, n, 3.0, saat + 1) * 5
    a1, a2 = zellen(n, 16, saat + 2, X + vx, Y + vy); b1, b2 = zellen(n, 8, saat + 3, X + vx, Y + vy)
    gross = np.sin(np.clip((a2 - a1) / 9, 0, 1) * np.pi / 2); klein = np.sin(np.clip((b2 - b1) / 5, 0, 1) * np.pi / 2)
    druck = stufe(-1.2, 1.4, rauschen(n, n, 2.6, saat + 4))      # wo es abgegriffen ist, liegt die Narbe flacher
    h = gross * (0.9 + 1.7 * druck) + klein * 0.45 + rauschen(n, n, 1.2, saat + 5) * 0.10
    h += -np.exp(-(rauschen(n, n, 2.8, saat + 6) / 0.03) ** 2) * 0.9
    return weich(h, 1.25), druck

def leder():
    n = 1024
    h, druck = lederrelief(n, 11)
    N = normalen(h * 1.25); tiefe = np.clip((h - weich(h, 7)) * 0.26 + 0.92, 0.45, 1.10)
    fleck = rauschen(n, n, 3.0, 40)
    grund = farbe(112, 65, 37) * (1 + 0.10 * fleck[..., None]) * (1 + 0.07 * (1 - druck))[..., None]
    c = grund * (0.20 + 1.12 * licht(N))[..., None] * tiefe[..., None]
    c = c + farbe(255, 214, 170) * (glanz(N, 22) * 0.17 * (0.5 + 0.7 * (1 - druck)))[..., None]
    sichern('leder', c, guete=80)
    # Dieselbe Narbe ohne Farbe, um Grau 50 % herum: legt sich mit
    # background-blend-mode: hard-light auf jede Lederfarbe. Flach, weil
    # Schrift darauf steht.
    m = (0.20 + 1.12 * licht(N)) * tiefe + glanz(N, 26) * 0.2
    m = 0.5 + (m - m.mean()) * 0.34
    sichern('narbe', np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype('uint8')).resize((640, 640), Image.LANCZOS)) / 255.0, guete=76)

# ── Pergament: Wolken, Fasern, feines Korn ──
def pergament():
    n = 1200; r = np.random.default_rng(7)
    def fasern(zahl, lang, dick):
        b = Image.new('L', (n, n), 0); d = ImageDraw.Draw(b)
        for _ in range(zahl):
            x, y = r.uniform(0, n, 2); w = r.uniform(0, 2 * np.pi); k = r.normal(0, 0.05); p = []
            for _ in range(int(r.uniform(0.4, 1) * lang / 5)):
                p.append((x, y)); x += 5 * np.cos(w); y += 5 * np.sin(w); w += k + r.normal(0, 0.05)
            t = int(r.uniform(60, 255))
            for ox in (-n, 0, n):
                for oy in (-n, 0, n):
                    q = [(a + ox, b2 + oy) for a, b2 in p]
                    if any(-20 < a < n + 20 and -20 < b2 < n + 20 for a, b2 in q): d.line(q, fill=t, width=dick)
        return weich(np.asarray(b) / 255.0, 0.8)
    hell, dunkel = fasern(900, 150, 1), fasern(620, 90, 1)
    wolke = rauschen(n, n, 2.9, 21); fein = rauschen(n, n, 1.7, 22); korn = rauschen(n, n, 0.7, 23, tief=60)
    N = normalen(weich(rauschen(n, n, 1.25, 24), 0.9) * 0.23 + (hell - dunkel) * 0.30)
    l = (licht(N) / LICHT[2] - 1) * 0.42
    ton = 0.022 * wolke + 0.010 * fein + 0.006 * korn + l + 0.020 * hell - 0.055 * dunkel
    c = farbe(240, 226, 194) * (1 + ton)[..., None]
    c = c - farbe(4, 12, 26) * np.clip(rauschen(n, n, 3.1, 25), 0, 3)[..., None] * 0.36      # Vergilbung
    stock = stufe(2.55, 3.4, rauschen(n, n, 1.9, 26))                                         # Stockflecken
    c = c * (1 - stock[..., None] * farbe(20, 42, 70))
    sichern('pergament', c, guete=78)

# ── Der Tisch: Nussbaumbretter ──
def tisch():
    h, w, zahl = 1250, 2000, 5; bh = h // zahl
    raus = np.zeros((h, w, 3)); r = np.random.default_rng(3)
    for i in range(zahl):
        Y, X = np.mgrid[0:bh, 0:w].astype(float); s = 100 + i * 17
        biege = rauschen(bh, w, 3.4, s, sx=5, sy=0.6) * 34 + rauschen(bh, w, 2.4, s + 1, sx=9, sy=1) * 5
        mitte = r.uniform(-120, bh + 120)
        ring = np.abs(Y - mitte + biege)
        lage = ring / 15 + 0.55 * np.sin(ring / 43)
        jahr = (lage % 1.0); jahr = stufe(0, 0.72, jahr) * (1 - stufe(0.86, 1.0, jahr))
        strich = rauschen(bh, w, 1.3, s + 2, sx=70, sy=1)
        poren = stufe(1.15, 2.4, rauschen(bh, w, 0.75, s + 3, sx=42, sy=1))
        ton = 0.62 + 0.40 * jahr + 0.085 * strich - 0.34 * poren + 0.05 * rauschen(bh, w, 3, s + 4, sx=3)
        ton *= r.uniform(0.84, 1.12)
        N = normalen(strich * 0.10 - poren * 0.85 + jahr * 0.5)
        rand = np.minimum(Y, bh - 1 - Y); fuge = stufe(0, 9, rand)
        kante = np.where(Y < 11, 0.10 * np.exp(-((Y - 6) / 2.6) ** 2), 0)
        b = farbe(88, 55, 34) * ton[..., None] * (0.35 + 0.95 * licht(N) / 1.0)[..., None]
        b = b * (0.14 + 0.86 * fuge)[..., None] + farbe(255, 215, 165) * (glanz(N, 18) * 0.035 + kante * 0.5)[..., None]
        raus[i * bh:(i + 1) * bh] = b
    sichern('tisch', raus, guete=68)

# ── Messing: Umgebung spiegeln statt nur beleuchten ──
def messing(h, mask, patina=1.0, saat=5, kratzer=0.05, grund=(196, 150, 72)):
    k = rauschen(*h.shape, 1.0, saat) * kratzer
    N = normalen(h + k, 'rand')
    oben = -N[1] * 0.80 - N[0] * 0.58
    # Heller Himmel links oben, dunkler Horizont, warmer Abglanz vom Tisch.
    um = 0.40 + 0.75 * stufe(0.02, 0.62, oben) - 0.33 * np.exp(-((oben + 0.12) / 0.16) ** 2) * (N[2] < 0.985) + 0.16 * stufe(0.35, 0.9, -oben)
    c = farbe(*grund) * um[..., None]
    c = c + farbe(255, 236, 190) * (glanz(N, 70) * 0.75 + stufe(0.55, 0.8, oben) * 0.18)[..., None]
    tief = np.clip((weich(h, 5) - h) * 0.22, 0, 1) * patina
    fleck = np.clip(rauschen(*h.shape, 2.2, saat + 1) * 0.10 + 0.08, 0, 0.4) * patina
    return c * (1 - tief[..., None] * farbe(205, 215, 225)) * (1 - fleck[..., None] * farbe(120, 140, 170))

def mit_schatten(c, a, dx, dy, s, staerke):
    p = np.zeros_like(a); p[dy:, dx:] = a[:a.shape[0] - dy, :a.shape[1] - dx]
    sch = np.clip(weich(p, s), 0, 1) * staerke
    al = a + sch * (1 - a)
    return c * (a / np.maximum(al, 1e-6))[..., None], al

def kuppel(X, Y, x, y, r, hoch): return hoch * np.sqrt(np.clip(1 - ((X - x) ** 2 + (Y - y) ** 2) / r ** 2, 0, 1))

def ecken():
    n = 232; U = 3
    Y, X = np.mgrid[0:n * U, 0:n * U].astype(float) / U
    x, y = X - 10, Y - 10                                        # Ecke aussen links oben
    w = np.arctan2(y, x)
    bogen = 176 + 13 * np.cos((w - np.pi / 4) * 8) - 34 * np.cos((w - np.pi / 4) * 2) ** 6
    innen = bogen - np.hypot(np.maximum(x, 0), np.maximum(y, 0)) # > 0 innerhalb
    R = 22; eck = R - np.hypot(np.minimum(x - R, 0), np.minimum(y - R, 0))
    aussen = np.where((x < R) & (y < R), eck, np.minimum(x, y))
    d = np.minimum(innen, aussen)
    mask = stufe(-0.4, 0.6, d)
    h = 7 * np.sqrt(np.clip(d / 6, 0, 1)) + 3.2 * np.exp(-((d - 10) / 3.0) ** 2) - 2.0 * np.exp(-((d - 17) / 1.7) ** 2)
    # Getriebenes Rankenwerk: Schnoerkel laengs der Diagonale, gespiegelt
    feld = np.full(X.shape, 99.0)
    def linie(pts):
        nonlocal feld
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            vx, vy = x1 - x0, y1 - y0; t = np.clip(((x - x0) * vx + (y - y0) * vy) / (vx * vx + vy * vy + 1e-9), 0, 1)
            feld = np.minimum(feld, np.hypot(x - x0 - t * vx, y - y0 - t * vy))
    t = np.linspace(0, 1, 26)
    for sp in (0, 1):
        ran = [(62 + 66 * a, 30 + 9 * np.sin(a * 5.2)) for a in t]
        sch = [(128 - 15 * np.sin(a * 5.6) * (1 - a * 0.62), 36 + 15 * (1 - np.cos(a * 5.6)) * (1 - a * 0.62) * 0.62) for a in t]
        blatt = [(66 + 26 * a, 58 + 13 * np.sin(a * 3.1)) for a in t]
        for p in (ran, sch, blatt): linie([(b, a) for a, b in p] if sp else p)
    h += 3.6 * np.exp(-(feld / 3.1) ** 2) * stufe(12, 24, d)
    for px, py, r, ho in ((46, 46, 19, 13), (150, 20, 8, 6), (20, 150, 8, 6)):
        q = np.hypot(x - px, y - py)
        h += 2.6 * np.exp(-((q - r - 4) / 2.2) ** 2)
        k = kuppel(x, y, px, py, r, ho); h = np.where(q < r, h * 0.25 + k + 3, h)
    # Hammerschlag
    h += rauschen(*h.shape, 3.2, 60, tief=5) * 0.42
    klein = lambda a: np.asarray(Image.fromarray(a.astype('float32')).resize((n, n), Image.BOX))
    for name, fx, fy in (('lo', 0, 0), ('ro', 1, 0), ('lu', 0, 1), ('ru', 1, 1)):
        dreh = lambda a: (a[:, ::-1] if fx else a)[::-1 if fy else 1]
        c = messing(dreh(h) * U * 0.62, None, saat=70 + fx + 2 * fy, kratzer=0.022)
        c = np.dstack([klein(np.clip(c[..., i], 0, 1.2)) for i in range(3)]); a = np.clip(klein(dreh(mask)), 0, 1)
        c, al = mit_schatten(c, a, 3, 5, 4, 0.62)
        sichern('ecke-' + name, c, al, guete=86)

def medaille():
    n = 176; U = 3; Y, X = np.mgrid[0:n * U, 0:n * U].astype(float) / U
    m = n / 2 - 3; x, y = X - n / 2, Y - n / 2 + 1; q = np.hypot(x, y); w = np.arctan2(y, x)
    r = m - 5
    ring = 6.5 * np.sqrt(np.clip(1 - ((q - (r - 9)) / 9.5) ** 2, 0, 1))
    k = 44; wk = (w / (2 * np.pi) * k) % 1 - 0.5
    perl = np.hypot(wk * 2 * np.pi * (r - 9) / k, q - (r - 9)); ring = np.where(np.abs(q - (r - 9)) < 5.6, 3.4 + 5.2 * np.sqrt(np.clip(1 - (perl / 4.9) ** 2, 0, 1)), ring)
    steg = 3.4 * np.sqrt(np.clip(1 - ((q - (r - 21)) / 2.6) ** 2, 0, 1))
    c = messing((ring + steg) * U * 0.7, None, saat=90, kratzer=0.05)
    # Innen: Elfenbein, leicht gewoelbt, mit dem Schatten des Rings
    ri = r - 23; hi = 7 * np.sqrt(np.clip(1 - (q / (ri * 1.9)) ** 2, 0, 1)) * 4
    Ni = normalen(hi * U * 0.55 + rauschen(n * U, n * U, 1.6, 95) * 0.05, 'rand')
    elf = farbe(250, 239, 212) * (0.60 + 0.58 * licht(Ni))[..., None]
    sch = np.exp(-np.clip(ri - np.hypot(x - 2.5, y - 3.5), 0, 99) / 5.0) * 0.55 + np.exp(-np.clip(ri - q, 0, 99) / 2.2) * 0.35
    elf = elf * (1 - np.clip(sch, 0, 0.8)[..., None] * farbe(150, 190, 235))
    t = stufe(ri - 0.5, ri + 0.5, q)[..., None]; c = elf * (1 - t) + c * t
    kl = lambda a: np.asarray(Image.fromarray(a.astype('float32')).resize((n, n), Image.BOX))
    a = np.clip(kl(stufe(r + 0.6, r - 0.6, q)), 0, 1); c = np.dstack([kl(np.clip(c[..., i], 0, 1.2)) for i in range(3)])
    c, al = mit_schatten(c, a, 1, 3, 2.2, 0.55)
    sichern('medaille', c, al, guete=88)

# ── Das Lesebaendchen: Seidensatin mit weichen Falten ──
def band():
    h, w = 768, 48; Y, X = np.mgrid[0:h, 0:w].astype(float)
    zug = rauschen(h, 1, 3.0, 31)[:, 0]; zug2 = rauschen(h, 1, 3.0, 32)[:, 0]
    u = (X + 0.5) / w
    woelb = 9 * np.sin(np.pi * u) ** 0.8 + 2.6 * np.sin(2 * np.pi * (u * 1.35 + 0.10 * zug[:, None])) + 1.4 * np.sin(2 * np.pi * (u * 2.4 + 0.16 * zug2[:, None]))
    gy = (np.roll(woelb, -1, 0) - np.roll(woelb, 1, 0)) / 2; gx = np.gradient(woelb, axis=1)
    l = np.sqrt(gx ** 2 + gy ** 2 + 1); N = (-gx / l, -gy / l, 1 / l)
    faden = 1 + 0.055 * np.sin(Y * np.pi * 2 / 3) + 0.035 * np.random.default_rng(4).standard_normal((h, 1)) + 0.03 * np.random.default_rng(5).standard_normal((h, w))
    # Satin glaenzt quer zum Faden: der Glanz haengt nur an der Neigung in x
    satin = np.exp(-((N[0] - 0.22 * -1) / 0.20) ** 2)
    c = farbe(158, 20, 24) * ((0.30 + 0.92 * licht(N)) * faden)[..., None] + farbe(255, 120, 100) * (satin * faden * 0.34)[..., None]
    kante = stufe(0, 3.2, np.minimum(X, w - 1 - X)); c = c * (0.42 + 0.58 * kante)[..., None]
    sichern('band', c, guete=86)

# ── Die Naht: gewachster Faden, als Rahmen fuer border-image (32 je Seite) ──
def naht():
    n = 96; U = 4; Y, X = np.mgrid[0:n * U, 0:n * U].astype(float) / U
    rgb = np.zeros((n * U, n * U, 3)); al = np.zeros((n * U, n * U))
    def stich(cx, cy, quer):
        nonlocal rgb, al
        u, v = (X - cx, Y - cy) if not quer else (Y - cy, X - cx)
        v = v - 0.10 * u; lang, r = 9.0, 3.1
        d = np.hypot(np.maximum(np.abs(u) - lang, 0), v)
        rille = np.exp(-(np.hypot(np.maximum(np.abs(u) - lang - 2, 0), v) / 4.8) ** 2) * 0.55
        loch = np.exp(-((np.hypot(np.abs(u) - lang - 3.6, v)) / 2.2) ** 2) * 0.9
        a = np.maximum(rille, loch); al = np.maximum(al, a)
        m = stufe(r + 0.4, r - 0.4, d); ho = np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1))
        dreh = 0.5 + 0.5 * np.sin((u * 1.0 + v * 1.5) * 2.1)
        lage = -v / r * (0.75 if not quer else 0.6)
        ton = 0.42 + 0.42 * ho + 0.30 * lage * ho + 0.16 * dreh * ho - 0.32 * stufe(lang - 3.5, lang + 2.5, np.abs(u))
        c = farbe(226, 198, 146) * ton[..., None]
        rgb = rgb * (1 - m[..., None]) + c * m[..., None]; al = al * (1 - m) + m
    for q in (48,): stich(q, 16, False); stich(q, 80, False); stich(16, q, True); stich(80, q, True)
    kl = lambda a: np.asarray(Image.fromarray(a.astype('float32')).resize((n, n), Image.BOX))
    a = kl(al); c = np.dstack([kl(rgb[..., i] * al) for i in range(3)]) / np.maximum(a, 1e-6)[..., None]
    sichern('naht', c, a, guete=90)

# ── Der Buchschnitt: Blatt auf Blatt ──
def schnitt():
    r = np.random.default_rng(9); h, w = 28, 1024
    blatt = np.repeat(r.uniform(0.62, 1.06, 40), 2)[:h + 8]
    wog = rauschen(1, w, 2.6, 33)[0] * 1.1; zeile = np.arange(h)[:, None] + wog[None, :]
    i = np.clip(zeile, 0, h + 5); lo = np.floor(i).astype(int); t = i - lo
    ton = blatt[lo] * (1 - t) + blatt[lo + 1] * t
    ton = ton * (1 + 0.05 * rauschen(h, w, 1.2, 34, sx=8)) * (1 - 0.50 * (np.arange(h) / h) ** 1.4)[:, None]
    c = farbe(232, 212, 170) * ton[..., None]
    sichern('schnitt-unten', c, guete=82)
    sichern('schnitt-seite', c.transpose(1, 0, 2), guete=82)

ALLE = dict(leder=leder, pergament=pergament, tisch=tisch, ecken=ecken, medaille=medaille, band=band, naht=naht, schnitt=schnitt)
if __name__ == '__main__':
    for n in (sys.argv[1:] or ALLE): ALLE[n]()
