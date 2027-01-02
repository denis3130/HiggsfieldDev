"""Disegna i movimenti senza browser e senza Blender: la maglia vera pesata sulle ossa, con profondita' e luce semplice. Serve ai fogli di controllo."""
import base64, json, os
import cv2
import numpy as np
from numba import njit
from base import LAV, qmat

QUI = os.path.dirname(os.path.abspath(__file__))


@njit(cache=True, fastmath=True)
def _raster(P, T, C, L, imm, prof, w, h):
    """P: vertici sullo schermo (x, y, distanza); T triangoli; C colore per triangolo; L luce per vertice."""
    for k in range(T.shape[0]):
        a, b, c = T[k]; x0, y0, z0 = P[a]; x1, y1, z1 = P[b]; x2, y2, z2 = P[c]
        if z0 <= .02 or z1 <= .02 or z2 <= .02: continue
        A = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(A) < 1e-9: continue
        X0 = max(0, int(np.floor(min(x0, x1, x2)))); X1 = min(w - 1, int(np.ceil(max(x0, x1, x2)))); Y0 = max(0, int(np.floor(min(y0, y1, y2)))); Y1 = min(h - 1, int(np.ceil(max(y0, y1, y2)))); i = 1 / A
        for y in range(Y0, Y1 + 1):
            for x in range(X0, X1 + 1):
                px, py = x + .5, y + .5; u = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) * i; v = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) * i; t = 1 - u - v
                if u < 0 or v < 0 or t < 0: continue
                z = u * z0 + v * z1 + t * z2
                if z < prof[y, x]:
                    prof[y, x] = z; l = u * L[a] + v * L[b] + t * L[c]
                    for q in range(3): imm[y, x, q] = C[k, q] * l


@njit(cache=True, parallel=False)
def _pelle(V, I, W, R, T, out):
    for k in range(V.shape[0]):
        x = y = z = 0.
        for j in range(4):
            w = W[k, j]
            if w <= 0: continue
            b = I[k, j]; m = R[b]; x += w * (m[0, 0] * V[k, 0] + m[0, 1] * V[k, 1] + m[0, 2] * V[k, 2] + T[b, 0]); y += w * (m[1, 0] * V[k, 0] + m[1, 1] * V[k, 1] + m[1, 2] * V[k, 2] + T[b, 1]); z += w * (m[2, 0] * V[k, 0] + m[2, 1] * V[k, 1] + m[2, 2] * V[k, 2] + T[b, 2])
        out[k, 0] = x; out[k, 1] = y; out[k, 2] = z


@njit(cache=True)
def _normali(P, T, N):
    N[:] = 0
    for k in range(T.shape[0]):
        a, b, c = T[k]; ux = P[b, 0] - P[a, 0]; uy = P[b, 1] - P[a, 1]; uz = P[b, 2] - P[a, 2]; vx = P[c, 0] - P[a, 0]; vy = P[c, 1] - P[a, 1]; vz = P[c, 2] - P[a, 2]
        nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx
        for i in (a, b, c): N[i, 0] += nx; N[i, 1] += ny; N[i, 2] += nz
    for i in range(N.shape[0]):
        l = (N[i, 0] ** 2 + N[i, 1] ** 2 + N[i, 2] ** 2) ** .5
        if l > 0: N[i] /= l


class Corpo:
    """Il corpo come lo legge il gioco (assets/zombie/<sigla>.json, formato tdn1, primo livello di dettaglio), con un colore medio per triangolo."""
    def __init__(s, sigla, sk):
        f = next(c for c in (f'{QUI}/../../assets/zombie/{sigla}.json', f'{LAV}corpi/{sigla}.json') if os.path.exists(c)); j = json.load(open(f)); leggi = lambda t, tipo, k: np.frombuffer(base64.b64decode(t), tipo).reshape(-1, k); V, T, I, W, C, n = [], [], [], [], [], 0
        for p in j['pezzi']:
            if p['n'] != 'lod0': continue
            t = leggi(p['idx'], '<u4' if p['i32'] else '<u2', 3).astype(np.int64); im = cv2.imread(os.path.join(os.path.dirname(f), j['materiali'][p['m']]['colore']), cv2.IMREAD_UNCHANGED); uv = np.array(p['uv']['o']) + leggi(p['uv']['b'], '<u2', 2) * p['uv']['s']; q = (uv[t].mean(1) % 1 * [im.shape[1] - 1, im.shape[0] - 1]).astype(int); c = im[q[:, 1], q[:, 0]].astype(float)
            si = c[:, 3] > 90 if c.shape[1] > 3 else np.ones(len(c), bool); V.append(np.array(p['pos']['o']) + leggi(p['pos']['b'], '<u2', 4)[:, :3] * p['pos']['s']); T.append(t[si] + n); I.append(leggi(p['skin']['i'], 'u1', 4)); W.append(leggi(p['skin']['w'], 'u1', 4) / 255.); C.append(c[si, 2::-1]); n += p['v']
        posto = np.array([sk.nomi.index(o['n']) for o in j['ossa']])  # ogni corpo elenca le ossa a modo suo
        s.v, s.t, s.i, s.w, s.c, s.sk = np.concatenate(V), np.concatenate(T), posto[np.concatenate(I).astype(np.int64)], np.concatenate(W), (np.concatenate(C) / 255) ** .8 * 255, sk
        s.w /= s.w.sum(1, keepdims=True); s.R0 = qmat(sk.W0); s.inv = np.transpose(s.R0, (0, 2, 1)); s.P0 = sk.P0
    def posa(s, W, P):
        """W (43,4), P (43,3) nel mondo → vertici."""
        R = qmat(W) @ s.inv; T = P - np.einsum('bij,bj->bi', R, s.P0); o = np.empty_like(s.v); _pelle(s.v, s.i, s.w, R, T, o); return o


class Vista:
    def __init__(s, w, h, occhio, mira, fov=30, sfondo=(46, 48, 52), su=(0, 1, 0), orto=None):
        s.w, s.h = w, h; f = np.array(mira, float) - occhio; f /= np.linalg.norm(f); r = np.cross(f, su); r /= np.linalg.norm(r); u = np.cross(r, f); s.M = np.stack([r, u, f]); s.o = np.array(occhio, float); s.k = h / 2 / np.tan(np.radians(fov) / 2); s.orto = orto
        s.imm = np.empty((h, w, 3)); s.imm[:] = sfondo; s.prof = np.full((h, w), 1e9); s.luce = np.array([.35, .8, .5]) / np.linalg.norm([.35, .8, .5])
    def proietta(s, P):
        q = (np.asarray(P, float) - s.o) @ s.M.T; k = s.k / np.maximum(q[..., 2], 1e-3) if s.orto is None else s.h / 2 / s.orto
        return np.stack([s.w / 2 + q[..., 0] * k, s.h / 2 - q[..., 1] * k, q[..., 2]], -1)
    def pavimento(s, x0, z0, x1, z1, passo=.5, y=0, col=(74, 77, 80)):
        a = np.arange(np.floor(x0 / passo), np.ceil(x1 / passo)); b = np.arange(np.floor(z0 / passo), np.ceil(z1 / passo)); V, T, C = [], [], []
        for i in a:
            for j in b:
                n = len(V); V += [[i * passo, y, j * passo], [(i + 1) * passo, y, j * passo], [(i + 1) * passo, y, (j + 1) * passo], [i * passo, y, (j + 1) * passo]]; T += [[n, n + 1, n + 2], [n, n + 2, n + 3]]; k = 1.0 if (i + j) % 2 else .86; C += [[c * k for c in col]] * 2
        V = np.array(V, float); _raster(s.proietta(V), np.array(T), np.array(C, float), np.ones(len(V)), s.imm, s.prof, s.w, s.h)
    def scatola(s, a, b, col=(120, 112, 100)):
        a, b = np.array(a, float), np.array(b, float); V, T, L = [], [], []
        for ax in range(3):
            for v, seg in ((a, -1), (b, 1)):
                i, j = [q for q in range(3) if q != ax]; n = len(V)
                for (p, q) in ((0, 0), (1, 0), (1, 1), (0, 1)): c = np.zeros(3); c[ax] = v[ax]; c[i] = (a, b)[p][i]; c[j] = (a, b)[q][j]; V.append(c); L.append(.55 + .45 * max(0, seg * s.luce[ax]))
                T += [[n, n + 1, n + 2], [n, n + 2, n + 3]]
        _raster(s.proietta(np.array(V)), np.array(T), np.tile(np.array(col, float), (len(T), 1)), np.array(L), s.imm, s.prof, s.w, s.h)
    def corpo(s, c, W, P, tinta=None, sposta=(0, 0, 0)):
        v = c.posa(W, P) + np.array(sposta, float); n = np.empty_like(v); _normali(v, c.t, n); L = .42 + .62 * np.clip(n @ s.luce, 0, 1) + .12 * np.clip(-(n @ s.M[2]), 0, 1); C = c.c if tinta is None else np.tile(np.array(tinta, float), (len(c.t), 1)) * .6 + c.c * .4
        _raster(s.proietta(v), c.t, C[:, ::-1], L, s.imm, s.prof, s.w, s.h); return v
    def ombra(s, v, y=.002):
        """Macchia scura sotto le parti che toccano terra (fino a 4 cm): fa vedere subito i piedi che volano o affondano."""
        g = v[v[:, 1] < .04]
        if len(g): p = s.proietta(np.c_[g[:, 0], np.full(len(g), y), g[:, 2]]);
        else: return
        for x, yy, z in p[::3]:
            if 0 <= x < s.w and 0 <= yy < s.h: cv2.circle(s.imm, (int(x), int(yy)), 2, (30, 30, 34), -1)
    def linea(s, a, b, col=(80, 200, 255), sp=1):
        p = s.proietta(np.array([a, b], float))
        if (p[:, 2] > .05).all(): cv2.line(s.imm, tuple(int(x) for x in p[0, :2]), tuple(int(x) for x in p[1, :2]), col, sp, cv2.LINE_AA)
    def punto(s, a, col=(60, 60, 255), r=3):
        p = s.proietta(np.array([a], float))[0]
        if p[2] > .05: cv2.circle(s.imm, (int(p[0]), int(p[1])), r, col, -1, cv2.LINE_AA)
    def testo(s, t, x=6, y=16, col=(235, 235, 235), k=.42):
        m = s.img().copy(); cv2.putText(m, t, (x, y), cv2.FONT_HERSHEY_SIMPLEX, k, (0, 0, 0), 3, cv2.LINE_AA); cv2.putText(m, t, (x, y), cv2.FONT_HERSHEY_SIMPLEX, k, col, 1, cv2.LINE_AA); s.imm[:] = m
    def img(s): return np.clip(s.imm, 0, 255).astype(np.uint8)


def griglia(I, col):
    r = [np.hstack(I[i:i + col] + [np.zeros_like(I[0])] * (col - len(I[i:i + col]))) for i in range(0, len(I), col)]; return np.vstack(r)


def salva(f, im, q=88): cv2.imwrite(f, im, [cv2.IMWRITE_JPEG_QUALITY, q]); print(f, im.shape[1], 'x', im.shape[0])
