"""Attrezzi per fare texture ripetibili con numpy: rumore periodico, lettura delle fonti CC0, normali da altezze in metri, salvataggio in .webp.
Tutte le immagini sono array float32 fra 0 e 1; i colori si mescolano in luce lineare e si salvano in sRGB. Ogni filtro «gira» sui bordi: niente cuciture."""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

QUI = os.path.dirname(os.path.abspath(__file__)); GIOCO = os.path.dirname(os.path.dirname(QUI)); USCITA = os.path.join(GIOCO, 'assets', 'materiali')
FONTI = '/opt/asset/guscio'; Image.MAX_IMAGE_PIXELS = None
sys.path.insert(0, os.path.dirname(QUI)); import esporta  # noqa: E402

lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4).astype(np.float32)
srgb = lambda l: np.where(l <= .0031308, l * 12.92, 1.055 * np.maximum(l, 1e-8) ** (1 / 2.4) - .055).astype(np.float32)
rgb = lambda r, g, b: lin(np.array([r, g, b], np.float32) / 255)
fra = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1).astype(np.float32)      # 0 sotto a, 1 sopra b
dolce = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(fra(x, a, b))


def mix(a, b, t):
    """Da a verso b quanto dice t (0..1); t puo' essere una maschera a un canale anche se a e b sono colori."""
    if np.ndim(t) == 2 and (np.ndim(a) in (1, 3) or np.ndim(b) in (1, 3)): t = t[..., None]
    return a + (b - a) * t



def rumore(n, seme, lungo, corto=None, beta=1.0, stiro=(1, 1)):
    """Rumore periodico, media 0 e scarto 1. `lungo` e `corto`: lunghezze d'onda (in frazioni del lato) fra cui sta l'energia. stiro=(sx, sy) allunga le macchie."""
    n = (n, n) if np.isscalar(n) else n; g = np.random.default_rng(seme); F = np.fft.rfft2(g.standard_normal(n).astype(np.float32))
    fy = np.fft.fftfreq(n[0]) * n[0] * stiro[1]; fx = np.fft.rfftfreq(n[1]) * n[1] * stiro[0]; f = np.sqrt(fy[:, None] ** 2 + fx[None] ** 2); basso = 1 / lungo; alto = 1 / corto if corto else n[0]
    with np.errstate(divide='ignore'): H = np.where(f > 0, f ** -beta, 0) * np.exp(-(np.minimum(f / basso, 1) - 1) ** 2 * 8) * np.exp(-np.maximum(f / alto - 1, 0) ** 2 * 6)
    a = np.fft.irfft2(F * H, s=n).astype(np.float32); return (a - a.mean()) / (a.std() + 1e-9)


sfuma = lambda a, s: nd.gaussian_filter(a, (s, s, 0) if np.ndim(a) == 3 else s, mode='wrap') if s > 0 else a
gira = lambda a, dx, dy: np.roll(a, (int(dy), int(dx)), (0, 1))


def leggi(f, lato=None, colore=False, canale=None):
    """Legge una fonte. colore=True: da sRGB a lineare (3 canali); altrimenti un canale solo."""
    im = Image.open(f if f.startswith('/') else os.path.join(FONTI, f))
    if im.mode.startswith('I') or im.mode == 'F': a = np.asarray(im, np.float32); a = a / (65535 if a.max() > 255 else 255); im = None
    else: im = im.convert('RGB' if colore or canale is not None else 'L'); a = np.asarray(im, np.float32) / 255
    if canale is not None: a = a[..., canale]
    if colore: a = lin(a)
    return ridim(a, lato) if lato else a


def ridim(a, w, h=None):
    """Ridimensiona tenendo i bordi continui (lato w, o w x h)."""
    h = h or w
    if a.shape[:2] == (h, w): return a
    def un(c):
        p = max(8, c.shape[0] // 32), max(8, c.shape[1] // 32); c = np.pad(c, ((p[0],) * 2, (p[1],) * 2), 'wrap'); kx, ky = w / (c.shape[1] - 2 * p[1]), h / (c.shape[0] - 2 * p[0])
        W, H = round(c.shape[1] * kx), round(c.shape[0] * ky); r = np.asarray(Image.fromarray(c.astype(np.float32)).resize((W, H), Image.LANCZOS)); x, y = round(p[1] * kx), round(p[0] * ky); return r[y:y + h, x:x + w]
    return np.stack([un(a[..., k]) for k in range(a.shape[2])], -1) if a.ndim == 3 else un(a)


def ripeti(a, volte, lato):
    """Mette `volte` copie della fonte sul lato e porta a `lato` punti."""
    p = max(1, lato // volte); return np.tile(ridim(a, p), (volte, volte) + (1,) * (a.ndim - 2))[:lato, :lato]


def piatto(a, s):
    """Toglie le macchie larghe (che farebbero vedere la ripetizione): resta il dettaglio fine attorno alla media."""
    return a - sfuma(a, s) + a.mean((0, 1), keepdims=a.ndim == 3)


def normale(h, passo, forza=1.0, passo_y=None):
    """Altezze in metri -> normale OpenGL (+Y in su). passo: metri coperti dall'immagine."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * h.shape[1] / passo * forza; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5 * h.shape[0] / (passo_y or passo) * forza
    v = np.stack([-dx, dy, np.ones_like(dx)], -1); v /= np.linalg.norm(v, axis=-1, keepdims=True); return (v * .5 + .5).astype(np.float32)


def cavita(h, s, forza):
    """Ombra nelle cavita': 1 in piano, meno di 1 nei punti piu' bassi dei dintorni (h in metri, s in punti)."""
    return np.clip(1 - np.maximum(sfuma(h, s) - h, 0) * forza, 0, 1).astype(np.float32)


def segno(C, cx, cy, L, W, ang, forza, g, curva=0.0, righe=.6):
    """Aggiunge su C una strisciata (gomma, graffio, straccio): lunga L e larga W punti, inclinata di `ang`, fatta di righe parallele spezzate. Gira sui bordi."""
    n, m = C.shape; R = int(L / 2 + W) + 3; y, x = np.mgrid[-R:R + 1, -R:R + 1].astype(np.float32); c, s = np.cos(ang), np.sin(ang); u = x * c + y * s; v = -x * s + y * c + curva * u * u / max(L, 1)
    f = np.clip(1 - np.abs(u / (L / 2)) ** 3, 0, 1) * np.exp(-(v / (W / 2)) ** 2 * 1.4); k = max(8, int(W * 1.5)); r = nd.gaussian_filter1d(g.random(k * 4), .7, mode='wrap'); r = np.clip((r - r.min()) / (np.ptp(r) + 1e-6) * 1.5 - .25, 0, 1)
    t = nd.gaussian_filter1d(g.random(int(L) + 8), max(1, L / 24), mode='wrap'); t = (t - t.min()) / (np.ptp(t) + 1e-6)
    f *= (1 - righe) + righe * np.interp(v + k * 2, np.arange(k * 4), r); f *= .35 + .65 * np.interp(u + L / 2, np.arange(len(t)), t)
    i, j = np.ix_((np.arange(-R, R + 1) + int(cy)) % n, (np.arange(-R, R + 1) + int(cx)) % m); np.maximum.at(C, (i, j), f * forza) if 2 * R + 1 > min(n, m) else C.__setitem__((i, j), np.maximum(C[i, j], f * forza))


def linee(n, seme, quante, lung, spesso=1.0, giri=.15, m=None):
    """Graffi sottili: linee curve casuali (per i segni delle ruote e i tagli). Ritorna una maschera 0..1."""
    import cv2
    m = m or n; g = np.random.default_rng(seme); C = np.zeros((n, m), np.float32)
    for _ in range(quante):
        L = lung * g.uniform(.3, 1.6); a = g.uniform(0, 2 * np.pi); da = g.normal(0, giri) / 12; p = [np.array([g.uniform(0, m), g.uniform(0, n)])]
        for _ in range(24): p.append(p[-1] + np.array([np.cos(a), np.sin(a)]) * L / 24); a += da
        p = np.array(p); f = float(g.uniform(.25, 1)); w = max(1, int(round(spesso * g.uniform(.6, 1.6))))
        for dx in (-m, 0, m):
            for dy in (-n, 0, n):
                q = p + (dx, dy)
                if q[:, 0].max() < 0 or q[:, 0].min() > m or q[:, 1].max() < 0 or q[:, 1].min() > n: continue
                T = np.zeros_like(C); cv2.polylines(T, [np.round(q * 16).astype(np.int32)], False, f, w, cv2.LINE_AA, 4); np.maximum(C, T, out=C)
    return C


def salva_colore(a, nome, q=84, lato=None, alfa=None):
    im = np.clip(srgb(np.clip(a, 0, 1)), 0, 1)
    if alfa is not None: im = np.concatenate([im, alfa[..., None]], -1)
    f = os.path.join(USCITA, nome); esporta.texture(im, f, lato, q); print(f'{nome}: {os.path.getsize(f) / 1e3:.0f} KB', flush=True)


def salva_normale(a, nome, q=88, lato=None):
    f = os.path.join(USCITA, nome); esporta.texture(ridim(a, lato) if lato else a, f, None, q); print(f'{nome}: {os.path.getsize(f) / 1e3:.0f} KB', flush=True)


def salva_orm(ao, ruv, met, nome, q=84, lato=None):
    n = next(x.shape for x in (ruv, ao, met) if isinstance(x, np.ndarray)); P = [x if isinstance(x, np.ndarray) else np.full(n, x, np.float32) for x in (ao, ruv, met)]; f = os.path.join(USCITA, nome); a = np.stack(P, -1)
    esporta.texture(np.clip(ridim(a, lato) if lato else a, 0, 1), f, None, q); print(f'{nome}: {os.path.getsize(f) / 1e3:.0f} KB', flush=True)
