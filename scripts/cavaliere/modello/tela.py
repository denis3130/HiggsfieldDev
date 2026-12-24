# tela.py: il foglio su cui si disegnano i dettagli fini di un'isola di un pezzo (ribattini, incisioni, cuciture, fregi, maschere di materiale).
# Coordinate in METRI, le stesse di pz.UV: x lungo la riga (0 = mezzeria), y lungo la colonna. H = altezza in metri (+ sporge, - scava).
# T = Tela(pz); T.ribattino(.02, .1); T.linea([(0,0),(0,.2)], larg=.0015, prof=-.0005); T.maschera('ottone', T.dentro(poligono)); integra.py legge pz.tele da solo.
import numpy as np, cv2

def leggi(img, x, y, modo=1, bordo=cv2.BORDER_CONSTANT):
    """campiona un'immagine in punti sparsi (x, y in pixel): aggira il limite di 32767 righe di cv2.remap"""
    x, y = np.asarray(x, np.float32).ravel(), np.asarray(y, np.float32).ravel(); n = len(x); k = 1024; m = -(-n // k) * k; X, Y = np.full(m, -9, np.float32), np.full(m, -9, np.float32); X[:n], Y[:n] = x, y; r = cv2.remap(np.asarray(img, np.float32), X.reshape(-1, k), Y.reshape(-1, k), modo, borderMode=bordo); return r.reshape((-1,) + r.shape[2:])[:n]

class Tela:
    def __init__(s, pz, isola=0, passo=.0004, margine=.006):
        ini = np.cumsum([0] + [len(f) for f in pz.F]); idx = np.concatenate([np.arange(ini[i], ini[i + 1]) for i in np.where(pz.isola == isola)[0]]); u = pz.UV[idx]; s.x0, s.y0 = u.min(0) - margine; s.x1, s.y1 = u.max(0) + margine; s.passo = passo
        s.w, s.h = int(np.ceil((s.x1 - s.x0) / passo)), int(np.ceil((s.y1 - s.y0) / passo)); assert s.w * s.h < 60e6, 'tela troppo grande: alza passo'
        s.H = np.zeros((s.h, s.w), np.float32); s.M = {}; s.C = None; s.X, s.Y = np.meshgrid(s.x0 + (np.arange(s.w) + .5) * passo, s.y0 + (np.arange(s.h) + .5) * passo); s.X = s.X.astype(np.float32); s.Y = s.Y.astype(np.float32)
        if not hasattr(pz, 'tele') or pz.tele is None: pz.tele = {}
        pz.tele[isola] = s; s.nome = pz.nome
    # ---- utilità
    def px(s, P): P = np.asarray(P, float).reshape(-1, 2); return np.stack([(P[:, 0] - s.x0) / s.passo - .5, (P[:, 1] - s.y0) / s.passo - .5], 1)
    def _riquadro(s, x, y, r): i0, i1 = int((x - r - s.x0) / s.passo) - 1, int((x + r - s.x0) / s.passo) + 2; j0, j1 = int((y - r - s.y0) / s.passo) - 1, int((y + r - s.y0) / s.passo) + 2; return slice(max(j0, 0), max(min(j1, s.h), 0)), slice(max(i0, 0), max(min(i1, s.w), 0))
    def distanza_linea(s, punti, chiusa=False, massimo=.02):
        """distanza (metri) dalla spezzata, fino a `massimo`"""
        a = np.full((s.h, s.w), 255, np.uint8); p = np.round(s.px(punti) * 16).astype(np.int32); cv2.polylines(a, [p.reshape(-1, 1, 2)], bool(chiusa), 0, 1, cv2.LINE_AA, 4); return np.minimum(cv2.distanceTransform((a > 127).astype(np.uint8), cv2.DIST_L2, 5) * s.passo, massimo)
    def dentro(s, poli, sfuma=.0004):
        """maschera 0..1 di un poligono (lista di punti) o di più poligoni; sfuma in metri"""
        poli = [poli] if np.ndim(poli[0][0]) == 0 else poli; a = np.zeros((s.h, s.w), np.uint8); cv2.fillPoly(a, [np.round(s.px(p) * 16).astype(np.int32).reshape(-1, 1, 2) for p in poli], 255, cv2.LINE_AA, 4); a = a.astype(np.float32) / 255; k = sfuma / s.passo; return cv2.GaussianBlur(a, (0, 0), k) if k > .4 else a
    def maschera(s, mat, m):
        """dove m=1 il pezzo diventa di materiale `mat` (acciaio, acciaio_scuro, ottone, cuoio, lana, cera, nero, ruggine, sangue, fuliggine...)"""
        s.M[mat] = np.maximum(s.M.get(mat, 0), np.clip(m, 0, 1).astype(np.float32)); return s
    def alza(s, h): s.H += np.asarray(h, np.float32); return s
    # ---- segni
    def ribattino(s, x, y, r=.004, h=.0017, mat=None, piatto=.0, sede=True):
        """testa a cupola (piatto 0..1 la schiaccia); sede: solchetto intorno"""
        a, b = s._riquadro(x, y, r * 2); d = np.hypot(s.X[a, b] - x, s.Y[a, b] - y) / r; q = np.sqrt(np.clip(1 - d * d, 0, 1)); q = np.minimum(q, 1 - piatto * .6) / (1 - piatto * .6) if piatto else q; s.H[a, b] = np.where(d < 1, np.maximum(s.H[a, b], 0) * 0 + h * q, s.H[a, b] - (h * .22 * np.exp(-((d - 1.12) / .12) ** 2) if sede else 0))
        if mat: m = s.M.setdefault(mat, np.zeros_like(s.H)); m[a, b] = np.maximum(m[a, b], np.clip((1.04 - d) / .08, 0, 1))
        return s
    def linea(s, punti, larg=.0014, prof=-.0005, mat=None, chiusa=False, tonda=True):
        """solco (prof<0) o cordone (prof>0) lungo una spezzata"""
        d = s.distanza_linea(punti, chiusa, larg * 1.5) / (larg / 2); k = np.sqrt(np.clip(1 - d * d, 0, 1)) if tonda else np.clip(1 - d, 0, 1); s.H += (prof * k).astype(np.float32)
        if mat: s.maschera(mat, np.clip((1.05 - d) / .15, 0, 1))
        return s
    def cucitura(s, punti, passo=.006, lung=.0042, r=.0007, mat=None, solco=True, chiusa=False):
        """punti di filo in fila, con un solco leggero sotto"""
        P = np.asarray(punti, float); P = np.concatenate([P, P[:1]]) if chiusa else P; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        if solco: s.linea(P, r * 5, -r * .9)
        for a in np.arange(0, L[-1] - lung, passo):
            q = np.stack([np.interp([a, a + lung], L, P[:, k]) for k in (0, 1)], 1); c = q.mean(0); A, B = s._riquadro(c[0], c[1], lung); t = q[1] - q[0]; l = np.linalg.norm(t); t = t / max(l, 1e-9); dx, dy = s.X[A, B] - c[0], s.Y[A, B] - c[1]; u = np.clip(dx * t[0] + dy * t[1], -l / 2, l / 2); d = np.hypot(dx - u * t[0], dy - u * t[1]) / r; k = np.sqrt(np.clip(1 - d * d, 0, 1)); s.H[A, B] = np.where(d < 1, np.maximum(s.H[A, B], r * 1.1 * k), s.H[A, B])
            if mat: m = s.M.setdefault(mat, np.zeros_like(s.H)); m[A, B] = np.maximum(m[A, B], np.clip((1.05 - d) / .2, 0, 1))
        return s
    def rilievo(s, m, h=.0006, dolce=.0005, mat=None):
        """porta a sbalzo una maschera 0..1 (h<0 = incisa), con bordi raccordati"""
        k = max(dolce / s.passo, .5); s.H += h * cv2.GaussianBlur(np.asarray(m, np.float32), (0, 0), k)
        if mat: s.maschera(mat, m)
        return s
    def immagine(s, img, rett, mat=None, h=0):
        """incolla un'immagine 0..1 (righe dall'ALTO) nel rettangolo (x0,y0,x1,y1) in metri: maschera e/o altezza"""
        x0, y0, x1, y1 = rett; g = np.asarray(img, np.float32); u = (s.X - x0) / (x1 - x0) * g.shape[1] - .5; v = (y1 - s.Y) / (y1 - y0) * g.shape[0] - .5; m = cv2.remap(g, u, v, cv2.INTER_LINEAR, borderValue=0)
        if mat: s.maschera(mat, m)
        if h: s.H += h * m
        return m
    def altezza(s, img, rett):
        """aggiunge una mappa di altezze in metri (righe dall'alto) nel rettangolo"""
        x0, y0, x1, y1 = rett; g = np.asarray(img, np.float32); u = (s.X - x0) / (x1 - x0) * g.shape[1] - .5; v = (y1 - s.Y) / (y1 - y0) * g.shape[0] - .5; s.H += cv2.remap(g, u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); return s
    def colore(s, rgb, m):
        """tinta libera (sRGB 0..1) dove m=1, sopra al materiale: ricami, macchie, scritte consumate"""
        if s.C is None: s.C = np.zeros((s.h, s.w, 4), np.float32)
        m = np.clip(np.asarray(m, np.float32), 0, 1)[..., None]; s.C[..., :3] = s.C[..., :3] * (1 - m) + np.asarray(rgb, np.float32) * m; s.C[..., 3:] = np.maximum(s.C[..., 3:], m); return s
