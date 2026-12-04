# sagome.py: the hair silhouettes of his drawings in metres (front: ren.png; back: ren_retro.png; profile and front of
# the head panels), with the tips (sharp convex corners) and the notches between the locks (sharp concave corners),
# and the visible crescent of every lock: its centre line from the notches to the tip and its width.
import numpy as np, json, os
from PIL import Image
import scipy.ndimage as ndi
from skimage import measure
S = '/tmp/claude-0/-home-user-HiggsfieldDev/e05d4f0f-04fb-5faf-93b7-38d83c8f1992/scratchpad'
HERE = os.path.dirname(os.path.abspath(__file__))
EYE_Y, CHIN_Y, EYE_FRONT_Z = 1.6154, 1.54, 0.1424
A, SOLE, CX = 0.00122, 1490, 507

def maschera(file, bg=None, thr=38, crop=None):
    im = np.asarray(Image.open(file).convert('RGB')).astype(float)
    if crop is not None: im = im[crop[1]:crop[3], crop[0]:crop[2]]
    if bg is None: bg = np.median(np.r_[im[:4].reshape(-1, 3), im[:, :4].reshape(-1, 3), im[:, -4:].reshape(-1, 3)], 0)
    m = np.abs(im - bg).sum(2) > thr
    m = ndi.binary_opening(m, iterations=1); lab, n = ndi.label(m)
    big = np.argmax(np.bincount(lab.ravel())[1:]) + 1; m = ndi.binary_fill_holes(lab == big)
    return m, im

def contorno_px(m):
    c = measure.find_contours(np.pad(m.astype(float), 1), 0.5)
    c = max(c, key=len)[:, ::-1] - 1           # (x, y) px
    return c

def ricampiona_chiuso(P, passo):
    Q = np.vstack([P, P[:1]]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
    t = np.arange(0, L[-1], passo); return np.stack([np.interp(t, L, Q[:, k]) for k in range(2)], -1)

def vista(nome):
    """the silhouette contour in metres, as (u, y): u = model x for the front/back, model z for the profile"""
    if nome == 'fronte':
        m, im = maschera(S + '/ren/lab/ref/ren.png', crop=(300, 0, 720, 330))
        c = contorno_px(m); u = (c[:, 0] + 300 - CX) * A; y = (SOLE - c[:, 1]) * A
    elif nome == 'retro':
        m, im = maschera(S + '/ren/lab/ref/ren_retro.png', crop=(300, 0, 720, 330))
        c = contorno_px(m); u = -(c[:, 0] + 300 - CX) * A; y = (SOLE - c[:, 1]) * A   # mirrored to front coordinates
    elif nome == 'pfronte':
        m, im = maschera(os.path.join(HERE, 'rif_fronte.png'))
        s = (EYE_Y - CHIN_Y) / (628 - 425); c = contorno_px(m); u = (c[:, 0] - 398) * s; y = EYE_Y - (c[:, 1] - 425) * s
    elif nome == 'profilo':
        m, im = maschera(os.path.join(HERE, 'rif_profilo.png'))
        s = (EYE_Y - CHIN_Y) / (620 - 395); c = contorno_px(m); u = EYE_FRONT_Z - (c[:, 0] - 225) * s; y = EYE_Y - (c[:, 1] - 395) * s
    P = np.stack([u, y], -1)
    P = ricampiona_chiuso(P, 0.0008)
    # counter-clockwise in (u, y)
    area = 0.5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
    if area < 0: P = P[::-1]
    return P

def angoli(P, k=8):
    """turning at every point: the angle between the chords to the k-th neighbours (deg) and convex/concave"""
    a = np.roll(P, k, 0) - P; b = np.roll(P, -k, 0) - P
    cosv = (a * b).sum(1) / (np.linalg.norm(a, axis=1) * np.linalg.norm(b, axis=1) + 1e-12)
    ang = np.degrees(np.arccos(np.clip(cosv, -1, 1)))
    cr = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]      # ccw contour: convex corners have cr < 0
    return ang, cr < 0

def punte_tacche(P, k=8, amax=95, sep=10, ymin=None):
    ang, conv = angoli(P, k); n = len(P)
    def picchi(mask):
        idx = [i for i in range(n) if mask[i] and all(ang[i] <= ang[(i + j) % n] for j in range(-sep, sep + 1))]
        return np.array(idx, int)
    tips = picchi(conv & (ang < amax)); notch = picchi(~conv & (ang < amax + 40))
    if ymin is not None: tips = tips[P[tips, 1] > ymin]
    return tips, notch, ang

def mezzaluna(P, ti, na, nb, nf=24):
    """the visible crescent of the lock with its tip at ti, between the notches na (before) and nb (after):
    centre line from the tip (f=0) to the notches (f=1) and the width"""
    n = len(P)
    def tratto(i0, i1):           # contour points from i0 to i1 going forward
        L = (i1 - i0) % n; return P[(i0 + np.arange(L + 1)) % n]
    s1 = tratto(na, ti)[::-1]; s2 = tratto(ti, nb)   # both start at the tip
    def per_frazione(s):
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(s, axis=0), axis=1))]; f = np.linspace(0, 1, nf)
        return np.stack([np.interp(f * L[-1], L, s[:, k]) for k in range(2)], -1)
    a, b = per_frazione(s1), per_frazione(s2)
    return (a + b) / 2, np.linalg.norm(a - b, axis=1), a, b

def ciocche_vista(P, tips, notch):
    """for each tip, the nearest notch before and after it along the contour"""
    n = len(P); out = []
    for t in tips:
        before = [(t - q) % n for q in notch]; after = [(q - t) % n for q in notch]
        na = notch[int(np.argmin(before))]; nb = notch[int(np.argmin(after))]
        out.append((t, na, nb))
    return out

class Tela:
    """a PIL canvas in metres: u to the right, y up"""
    def __init__(self, u0, u1, y0, y1, px=2400):
        from PIL import ImageDraw
        self.u0, self.y1, self.k = u0, y1, px / (u1 - u0)
        self.im = Image.new('RGB', (px, int((y1 - y0) * self.k)), 'white'); self.d = ImageDraw.Draw(self.im)
    def xy(self, P): P = np.asarray(P).reshape(-1, 2); return [((u - self.u0) * self.k, (self.y1 - y) * self.k) for u, y in P]
    def linea(self, P, col=(0, 0, 0), w=1): self.d.line(self.xy(P), fill=col, width=w)
    def punto(self, p, col=(255, 0, 0), r=4):
        x, y = self.xy(p)[0]; self.d.ellipse((x - r, y - r, x + r, y + r), fill=col)
    def testo(self, p, t, col=(0, 0, 0)):
        x, y = self.xy(p)[0]; self.d.text((x + 5, y - 5), t, fill=col)

def disegna(nome, P, tips, notch, out):
    T = Tela(P[:, 0].min() - 0.01, P[:, 0].max() + 0.01, 1.49, P[:, 1].max() + 0.01, px=900)
    T.linea(np.vstack([P, P[:1]]), (0, 0, 0), 1)
    for j, (t, na, nb) in enumerate(ciocche_vista(P, tips, notch)):
        sp, w, a, b = mezzaluna(P, t, na, nb); T.linea(sp, (0, 160, 0), 2); T.testo(P[t], str(j), (200, 0, 0))
    for t in tips: T.punto(P[t], (255, 0, 0), 4)
    for q in notch: T.punto(P[q], (0, 0, 255), 3)
    T.im.save(out); return T.im

if __name__ == '__main__':
    R = {}; ims = []
    for nome in ('fronte', 'retro', 'pfronte', 'profilo'):
        P = vista(nome); tips, notch, ang = punte_tacche(P, ymin=1.555)
        ims.append(disegna(nome, P, tips, notch, '_s_%s.png' % nome))
        R[nome] = dict(P=P.tolist(), tips=tips.tolist(), notch=notch.tolist())
        print(nome, len(P), 'tips', len(tips), 'notches', len(notch))
    W = sum(i.size[0] for i in ims); H = max(i.size[1] for i in ims); c = Image.new('RGB', (W, H), 'white'); x = 0
    for i in ims: c.paste(i, (x, 0)); x += i.size[0]
    c.save('sagome_prova.png')
    json.dump(R, open('sagome2.json', 'w'))
