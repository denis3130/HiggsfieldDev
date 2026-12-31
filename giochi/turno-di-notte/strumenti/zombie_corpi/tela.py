"""La tela: un atlante di texture dove ogni punto sa in che posto del corpo sta. Si dipinge su vettori (un valore per punto) e alla fine si torna all'immagine."""
import numpy as np, cv2
from numba import njit, prange
from scipy import ndimage
from scipy.spatial import cKDTree
import atlante, base
from maglia import unita

GRUPPI = dict(testa=('Head', 'MJaw'), collo=('Neck',), braccio=('UpperArm',), avambraccio=('Forearm',), mano=('Hand', 'Finger'), coscia=('Thigh',), gamba=('Calf',), piede=('Foot', 'Toe0'))


def in_lineare(c): c = np.asarray(c, np.float32); return np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4).astype(np.float32)
def in_srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055).astype(np.float32)
def rgb(r, g, b): return in_lineare(np.array([r, g, b], np.float32) / 255)
def lab(c): return cv2.cvtColor(np.ascontiguousarray(c[None], np.float32), cv2.COLOR_LRGB2LAB)[0]
def da_lab(c): return np.clip(cv2.cvtColor(np.ascontiguousarray(c[None], np.float32), cv2.COLOR_LAB2LRGB)[0], 0, 1)


@njit(parallel=True, fastmath=True, cache=True)
def _campiona(img, U):
    H, W, C = img.shape; n = U.shape[0]; r = np.empty((n, C), np.float32)
    for i in prange(n):
        x, y = U[i, 0] * W - .5, (1 - U[i, 1]) * H - .5; a, b = int(np.floor(x)), int(np.floor(y)); u, v = x - a, y - b; x0, x1, y0, y1 = min(max(a, 0), W - 1), min(max(a + 1, 0), W - 1), min(max(b, 0), H - 1), min(max(b + 1, 0), H - 1)
        for c in range(C): r[i, c] = (img[y0, x0, c] * (1 - u) + img[y0, x1, c] * u) * (1 - v) + (img[y1, x0, c] * (1 - u) + img[y1, x1, c] * u) * v
    return r


def leggi(f, L):
    """Texture originale in 0..1, ridotta (media) se la tela e' piu' piccola."""
    a = cv2.imread(f, cv2.IMREAD_UNCHANGED) if not f.endswith('.tga') else None
    if a is None: from PIL import Image; a = np.asarray(Image.open(f)); a = a if a.ndim == 3 else np.repeat(a[..., None], 3, 2)
    k = max(1, a.shape[1] // L) if a.shape[1] > L else 1
    if k > 1: a = cv2.resize(a, (a.shape[1] // k, a.shape[0] // k), interpolation=cv2.INTER_AREA)
    return a.astype(np.float32) / 255


class Tela:
    def __init__(s, m, nome, L):
        s.m, s.nome, s.L = m, nome, L; k = m.quali(nome); s.T = T = m.tri[k]; ng = [base.OSSA.index(o) for o in base.OSSA]
        G = np.stack([m.W[:, [i for i, o in enumerate(base.OSSA) if any(x in o for x in v)]].sum(1) for v in GRUPPI.values()], 1)
        A = np.concatenate([m.co[T], m.no[k], m.uv0[k], G[T]], 2); f, chi, s.doppi = atlante.stendi(m.uv[k], A, L); s.pieni = chi >= 0; s.ix = np.flatnonzero(s.pieni); q = f.reshape(-1, f.shape[-1])[s.ix]
        s.P, s.N, s.U = q[:, :3].copy(), unita(q[:, 3:6]).astype(np.float32), q[:, 6:8].copy(); s.G = {n: q[:, 8 + i].copy() for i, n in enumerate(GRUPPI)}; s.t = chi.reshape(-1)[s.ix]; s.src = m.src[k][s.t]; s.occhio = m.occhio[k][s.t]; s.n = len(s.ix)
        c, u = m.co[T], m.uv[k]; e1, e2, d1, d2 = c[:, 1] - c[:, 0], c[:, 2] - c[:, 0], u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]; det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det = np.where(np.abs(det) < 1e-14, 1e-14, det)[:, None]
        Pu, Pv = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det / L, (e2 * d1[:, :1] - e1 * d2[:, :1]) / det / L; s.su, s.sv = (np.clip(np.linalg.norm(x, axis=1), 1e-5, .02).astype(np.float32)[s.t] for x in (Pu, Pv)); s.Pu, s.Pv = Pu, Pv

    def originale(s, tipo, canali=3, manca=None):
        """Texture di partenza («color», «normal», «specular») letta nel punto giusto anche dove le isole sono state spostate."""
        r = np.zeros((s.n, canali), np.float32) + (0 if manca is None else np.asarray(manca, np.float32))
        for i, n in enumerate(s.m.sorgenti):
            k = s.src == i; f = s.m.texture.get(f'{n}_{tipo}')
            if k.any() and f: a = leggi(f, s.L)[..., :canali]; r[k] = _campiona(np.ascontiguousarray(a), s.U[k])
        return r

    def immagine(s, v, quanto=None, vuoto=0.):
        """Da valori per punto a immagine, allargata oltre i bordi delle isole."""
        v = np.asarray(v, np.float32); a = np.full((s.L * s.L,) + v.shape[1:], vuoto, np.float32); a[s.ix] = v; a = a.reshape((s.L, s.L) + v.shape[1:]); return atlante.riempi(a, s.pieni, quanto)

    def leggi_da(s, img): img = np.ascontiguousarray(img if img.ndim == 3 else img[..., None], np.float32); q = s.ix; y, x = np.divmod(q, s.L); r = _campiona(img, np.stack([(x + .5) / s.L, 1 - (y + .5) / s.L], 1).astype(np.float32)); return r if r.shape[1] > 1 else r[:, 0]

    def sfoca(s, v, sigma, peso=None):
        """Media attorno a ogni punto dentro la tela (sigma in punti a 2048), senza sporcarsi col vuoto."""
        w = np.zeros(s.L * s.L, np.float32); w[s.ix] = 1 if peso is None else peso; w = w.reshape(s.L, s.L); g = sigma * s.L / 2048; v = np.asarray(v, np.float32); f = v if v.ndim == 2 else v[:, None]; r = np.empty_like(f); d = np.maximum(cv2.GaussianBlur(w, (0, 0), g), 1e-4)
        for k in range(f.shape[1]): a = np.zeros(s.L * s.L, np.float32); a[s.ix] = f[:, k] * w.reshape(-1)[s.ix]; r[:, k] = (cv2.GaussianBlur(a.reshape(s.L, s.L), (0, 0), g) / d).reshape(-1)[s.ix]
        return r if v.ndim == 2 else r[:, 0]

    def pendenza(s, h):
        """Da un rilievo (metri) alla normale nel piano della texture: (x verso destra, y verso l'alto)."""
        a = s.immagine(h, 6); gx = (np.roll(a, -1, 1) - np.roll(a, 1, 1)).reshape(-1)[s.ix] / 2; gy = -(np.roll(a, -1, 0) - np.roll(a, 1, 0)).reshape(-1)[s.ix] / 2; return -gx / s.su, -gy / s.sv


def solidi(m, tele):
    """Triangoli (n,3,3) che fanno ombra e fermano le gocce: niente capelli e niente parti trasparenti (la stoffa tagliata si divide in pezzetti)."""
    k = ~m.quali('capelli'); R = []
    for t in tele:
        if t.alfa is None: continue
        q = m.quali(t.nome); k &= ~q; T = np.concatenate([m.co[m.tri[q]], m.uv[q]], 2)
        for _ in range(4): a, b, c = T.transpose(1, 0, 2); d, e, f = (a + b) / 2, (b + c) / 2, (c + a) / 2; T = np.concatenate([np.stack(x, 1) for x in ((a, d, f), (d, b, e), (f, e, c), (d, e, f))])
        R.append(T[_campiona(np.ascontiguousarray(t.immagine(t.alfa)[..., None]), T[:, :, 3:].mean(1).astype(np.float32))[:, 0] > .5, :, :3])
    return np.concatenate([m.co[m.tri[k]], *R]).astype(np.float32)


def occlusione(m, tele, forme, L, raggi=48, portata=.3, seme=1):
    """Ombra di contatto per ogni tela, calcolata a risoluzione L e riportata sui punti."""
    R = []
    for t in tele:
        q = m.quali(t.nome); f, chi, _ = atlante.stendi(m.uv[q], np.concatenate([m.co[m.tri[q]], m.no[q]], 2), L); pieni = chi >= 0; P, N = f[pieni][:, :3], unita(f[pieni][:, 3:6]).astype(np.float32); a = atlante.occlusione(forme, P, N, raggi, portata, seme)
        img = np.zeros((L, L), np.float32); img[pieni] = a; img = atlante.riempi(img, pieni); img = cv2.GaussianBlur(cv2.medianBlur(img, 3), (0, 0), .8); R.append(t.leggi_da(img))
    return R


class Superficie:
    """Tutto il corpo come nuvola fitta di punti: serve a far scorrere gocce e crescere vene passando da un atlante all'altro."""

    def __init__(s, m, tele, forme, ogni=3):
        s.m = m; K = [np.arange(0, t.n, ogni) for t in tele]; K = [k if t.alfa is None else k[t.alfa[k] > .5] for k, t in zip(K, tele)]; s.P, s.N, s.giu, s.stoffa = (np.concatenate([f(t)[k] for k, t in zip(K, tele)]) for f in (lambda t: t.P, lambda t: t.N, giu, lambda t: t.stoffa)); s.albero = cKDTree(s.P)
        from embreex import rtcore_scene as rs
        from embreex.mesh_construction import TriangleMesh
        s.scena = rs.EmbreeScene(); TriangleMesh(s.scena, forme)

    def vicino(s, p): return s.albero.query(p, workers=2)[1]

    def cade(s, p, d=(0, 0, -1), massimo=.9):
        """Dove arriva una goccia che si stacca in p. Ritorna (punto, toccato)."""
        o = np.atleast_2d(p).astype(np.float32); D = np.tile(np.asarray(d, np.float32), (len(o), 1)); r = s.scena.run(o + D * .004, D, output=True); t = np.asarray(r['tfar']); k = (np.asarray(r['primID']) >= 0) & (t < massimo); return o + D * (np.where(k, t, 0) + .004)[:, None], k

    def scorri(s, partenze, lunghezze, raggi, seme=0, passo=.0014, onda=.35, inerzia=.72, cadute=True):
        """Gocce che scendono lungo la superficie. Ritorna (punti, normali, raggio, eta' 0..1, quale goccia)."""
        g = np.random.default_rng(seme); p = np.atleast_2d(partenze).astype(np.float64); n = len(p); L = np.broadcast_to(lunghezze, n).astype(float).copy(); R = np.broadcast_to(raggi, n).astype(float).copy(); viva = np.ones(n, bool); strada = np.zeros(n); i = s.vicino(p); p = s.P[i].astype(float); v = s.giu[i].astype(float); lato = g.normal(0, 1, n); fuori = []
        for k in range(int(L.max() / passo) + 2):
            a = np.flatnonzero(viva)
            if not len(a): break
            i = s.vicino(p[a]); N = s.N[i].astype(float); q = s.P[i]; x = p[a] - N * ((p[a] - q) * N).sum(1)[:, None]; G = s.giu[i].astype(float); t = G - N * (G * N).sum(1)[:, None]; forza = np.linalg.norm(t, axis=1); eta = strada[a] / L[a]; fuori.append(np.concatenate([x, N, (R[a] * (1 - .45 * eta) * (1 + .22 * np.sin(strada[a] * 260 + lato[a] * 9)))[:, None], eta[:, None], a[:, None]], 1))
            lato[a] = lato[a] * .93 + g.normal(0, .37, len(a)); w = np.cross(N, unita(t)); d = unita(inerzia * v[a] + (1 - inerzia) * unita(t) + w * (lato[a] * onda * (1 - inerzia))[:, None]); d = unita(d - N * (d * N).sum(1)[:, None]); v[a] = d; p[a] = x + d * passo; strada[a] += passo; viva[a] = strada[a] < L[a]
            sotto = ((G * N).sum(1) > .82) | (forza < .3)
            if cadute and sotto.any():
                b = a[sotto]; o, ok = s.cade(p[b]); p[b] = o + g.normal(0, .004, o.shape); strada[b] += .02; R[b] *= .8; viva[b] &= ok
        F = np.concatenate(fuori); F = F[np.lexsort((F[:, 7], F[:, 8]))]
        for k in range(n):   # percorso liscio: via i saltelli da un punto all'altro della nuvola, ma non attraverso le cadute
            q = np.flatnonzero(F[:, 8] == k); salti = np.flatnonzero(np.linalg.norm(np.diff(F[q, :3], axis=0), axis=1) > .006) + 1
            for z in np.split(q, salti):
                if len(z) > 4: F[z, :3] = ndimage.uniform_filter1d(ndimage.uniform_filter1d(F[z, :3], 7, axis=0, mode='nearest'), 5, axis=0, mode='nearest')
        return F[:, :3], F[:, 3:6], F[:, 6], F[:, 7], F[:, 8].astype(int)

    def rami(s, radici, direzioni, lunghezza, raggio, seme=0, passo=.0012, storti=.55, prob=.035, quanti=400):
        """Vene: camminate sulla superficie che si dividono e si assottigliano. Ritorna (punti, normali, raggi)."""
        g = np.random.default_rng(seme); coda = [(np.asarray(p, float), unita(np.asarray(d, float)), lunghezza, raggio) for p, d in zip(np.atleast_2d(radici), np.atleast_2d(direzioni))]; F = []; fatti = 0
        while coda and fatti < quanti:
            p, d, l, r = coda.pop(0); fatti += 1; giro = g.normal(0, .5); strada = 0
            while strada < l:
                i = s.vicino(p); N = s.N[i].astype(float); p = p - N * ((p - s.P[i]) @ N); F.append(np.r_[p, N, r * (1 - .6 * strada / l)]); giro = giro * .9 + g.normal(0, storti * .45); w = np.cross(N, d); d = d + w * giro * .16; d = unita(d - N * (d @ N)); p = p + d * passo; strada += passo
                if g.random() < prob and l - strada > .008: s1 = g.choice([-1, 1]); a = g.uniform(.45, .95) * s1; w = np.cross(N, d); coda.append((p.copy(), unita(d * np.cos(a) + w * np.sin(a)), (l - strada) * g.uniform(.45, .85), r * .72)); d = unita(d * np.cos(a * .35) - w * np.sin(a * .35))
        F = np.array(F); return F[:, :3], F[:, 3:6], F[:, 6]


def giu(t):
    """Verso in cui scende il sangue in ogni punto: in basso; sulle braccia verso la mano (nel gioco pendono)."""
    d = np.zeros_like(t.P); d[:, 2] = -1; p = t.m.punti
    for l, s in (('L', t.P[:, 0] > 0), ('R', t.P[:, 0] <= 0)):
        for g, a, b in (('braccio', 'UpperArm', 'Forearm'), ('avambraccio', 'Forearm', 'Hand'), ('mano', 'Hand', 'Finger21')): v = unita(p[f'{l} {b}'] - p[f'{l} {a}']).astype(np.float32); w = (t.G[g] * s)[:, None]; d = d * (1 - w) + v * w
    return unita(d).astype(np.float32)


def vicino_a(t, F, n, raggio, verso=.25):
    """Per ogni punto della tela il punto piu' vicino di una traccia (F, n) entro `raggio`: (distanza, indice, valido)."""
    lo, hi = F.min(0) - raggio, F.max(0) + raggio; q = np.flatnonzero(((t.P >= lo) & (t.P <= hi)).all(1)); d = np.full(t.n, np.inf, np.float32); j = np.zeros(t.n, np.int64)
    if len(q): a, b = cKDTree(F).query(t.P[q], distance_upper_bound=raggio, workers=2); ok = np.isfinite(a); b[~ok] = 0; ok &= (t.N[q] * n[b]).sum(1) > verso; d[q[ok]] = a[ok]; j[q[ok]] = b[ok]
    return d, j, np.isfinite(d)
