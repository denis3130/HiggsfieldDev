"""Foglie vere ritagliate dalle foto (ambientCG, CC0) e ricomposte in rametti e siepi: immagini (colore e trasparenza 0..1, altezza 0..1)."""
import math, random
import numpy as np, cv2
from PIL import Image
from scipy.ndimage import distance_transform_edt
import pittura

LAURO = [('LeafSet003', .18, .01, .37, .51), ('LeafSet003', .62, .01, .80, .49), ('LeafSet003', .17, .50, .39, .98), ('LeafSet003', .62, .48, .83, .98)]
SECCHE = [('LeafSet011', .05, .01, .29, .52), ('LeafSet011', .38, .01, .61, .53), ('LeafSet011', .70, .01, .93, .53), ('LeafSet011', .39, .57, .60, .98), ('LeafSet011', .71, .56, .91, .98)]


def ritagli(elenco, alto):
    """Foglie dritte (gambo in basso) alte `alto` pixel, col margine tolto."""
    R = []
    for nome, x0, y0, x1, y1 in elenco:
        c = pittura.leggi_foto(nome, 'Color')[0]; a = pittura.leggi_foto(nome, 'Opacity')[0][..., :1]; h, w = c.shape[:2]
        f = np.dstack([c, a])[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]; y, x = np.where(f[..., 3] > .5); f = f[y.min():y.max() + 1, x.min():x.max() + 1]
        R.append(Image.fromarray((f * 255).astype(np.uint8), 'RGBA').resize((max(2, int(f.shape[1] * alto / f.shape[0])), alto), Image.LANCZOS))
    return R


def posa(T, Z, f, x, y, giro, luce, z, ombra=.5, perno=.5):
    """Mette una foglia (perno 0 = centro, .5 = gambo) scurendo quello che ha sotto; Z tiene l'altezza."""
    a, d, m = math.radians(giro), f.height * perno, int(f.height * .16) + 2; q = np.pad(np.asarray(f.rotate(giro, Image.BICUBIC, expand=True), np.float32) / 255, ((m, m), (m, m), (0, 0))); h, w = q.shape[:2]
    s = cv2.GaussianBlur(q[..., 3], (0, 0), max(.6, f.height * .04)); s = np.roll(s, (int(f.height * .06), int(f.height * .03)), (0, 1)); px, py = int(x - w / 2 - d * math.sin(a)), int(y - h / 2 - d * math.cos(a))
    x0, y0, x1, y1 = max(0, px), max(0, py), min(T.shape[1], px + w), min(T.shape[0], py + h)
    if x0 >= x1 or y0 >= y1: return
    q, s = (v[y0 - py:y1 - py, x0 - px:x1 - px] for v in (q, s)); k, t = q[..., 3:], T[y0:y1, x0:x1]; sotto = t[..., 3:] * (1 - k); piena = k + sotto
    t[..., :3] = (np.clip(q[..., :3] * luce, 0, 1) * k + t[..., :3] * (1 - ombra * s[..., None]) * sotto) / np.maximum(piena, 1e-4); t[..., 3:] = piena; Z[y0:y1, x0:x1][k[..., 0] > .5] = z


def siepe_piena(w, h, n, alto, seme=0, elenco=LAURO):
    """Parete di foglie fitte, ripetibile nei due versi."""
    R = random.Random(seme); F = ritagli(elenco, alto); T = np.zeros((h, w, 4), np.float32); T[:] = (.045, .06, .03, 1); Z = np.zeros((h, w), np.float32)
    for i in range(n):
        x, y, g, f, l, k = R.uniform(0, w), R.uniform(0, h), R.gauss(0, 60), R.choice(F), .26 + .80 * (i / n) ** 1.4 * R.uniform(.7, 1.2), R.uniform(.7, 1.1); f = f.resize((max(2, int(f.width * k)), int(f.height * k))); c = np.array([l * R.uniform(.88, 1.15), l, l * .85])
        for dx in (-w, 0, w):
            for dy in (-h, 0, h):
                if -alto < x + dx < w + alto and -alto < y + dy < h + alto: posa(T, Z, f, x + dx, y + dy, g, c, i / n, .55, 0)
    return T, Z


def rametto(w, h, n, alto, seme=0, elenco=LAURO, legno=(.27, .22, .15), apre=56, luce=1.):
    """Rametto col gambo in basso al centro e foglie alternate."""
    R = random.Random(seme); F = ritagli(elenco, alto); T = np.zeros((h, w, 4), np.float32); Z = np.zeros((h, w), np.float32); b = R.uniform(-.12, .12); P = [(w * (.5 + b * math.sin(t * 2.6)), h * (.99 - .84 * t)) for t in np.linspace(0, 1, 30)]
    g = np.zeros((h, w), np.uint8); cv2.polylines(g, [np.array(P, np.int32)], False, 255, max(2, int(w * .014)), cv2.LINE_AA); T[..., :3] = legno; T[..., 3] = g / 255
    for i in range(n):
        t = .10 + .90 * i / max(1, n - 1); x, y = P[min(29, int(t * 29))]; s = 1 if i % 2 else -1; g = -s * (apre * (1 - t * .7) + R.uniform(-16, 16)) if i < n - 1 else R.uniform(-8, 8); f = R.choice(F); k = (1 - .35 * abs(t - .45)) * R.uniform(.8, 1.05); l = luce * R.uniform(.62, 1.12)
        posa(T, Z, f.resize((max(2, int(f.width * k)), max(2, int(f.height * k)))), x, y, g, np.array([l * R.uniform(.92, 1.1), l, l * .9]), .3 + .7 * R.random(), .4)
    return T, Z


def stampa_foglie(t, i, coppia, **k):
    """Stende sui pixel i colore, trasparenza e altezza di un'immagine fatta qui; attorno alle foglie continua il colore del bordo, cosi' non resta l'alone."""
    T, Z = coppia; a = T[..., 3]; y, x = distance_transform_edt(a < .6, return_distances=False, return_indices=True); im = lambda v: Image.fromarray((np.clip(np.dstack([v] * 3) if v.ndim == 2 else v, 0, 1) * 255).astype(np.uint8))
    t.velatura(i, 0.); j = t.stampa(i, im(Z), **k); alt = t.C[j][:, 0].copy(); t.stampa(j, im(a), **k); t.T[j] = t.C[j][:, 0]; t.stampa(j, im(T[y, x, :3]), **k); return j, alt
