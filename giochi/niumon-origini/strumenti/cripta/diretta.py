# La luce diretta, senza grana: da ogni punto della pietra un raggio verso ogni singola candela, e verso i buchi del soffitto.
#   (python con embreex)  python diretta.py <stanza,...> [lato]   -> S/d_<stanza>.npz : caldo, freddo, riparo (quanto e' incavato), verso del fuoco
import sys, time, pickle; from utili import *; from statue import raster; from numba import njit, prange
from PIL import Image
from embreex import rtcore_scene as rt; from embreex.mesh_construction import TriangleMesh
VICINE = dict(arrivo=['arrivo', 'maschere'], maschere=['arrivo', 'maschere', 'scala'], scala=['maschere', 'scala', 'colonne'], colonne=['scala', 'colonne', 'arena'], arena=['colonne', 'arena']); LATO = dict(arrivo=2048, maschere=2048, scala=1024, colonne=2048, arena=2048); CAND = 2.1; TIPI = ['serena', 'vuota', 'riso', 'pianto', 'urlo', 'regina']
def ferri(quali):
    s = rt.EmbreeScene(); z = np.load(S + '/maglie_maschere.npz'); st = {}
    for n in quali:
        g = np.load(S + f'/g_{n}.npz'); st[n] = pickle.load(open(S + f'/g_{n}.pkl', 'rb')); TriangleMesh(s, g['aP'][g['aT']].astype(np.float32)); len(g['bT']) and TriangleMesh(s, g['bP'][g['bT']].astype(np.float32)); M = [(z[TIPI[m['t']] + '_bassa_P'] @ (np.stack([m['d'], m['su'], m['n']], 1) * m['s']).T + m['p'])[z[TIPI[m['t']] + '_bassa_T']] for m in st[n]['maschere']]; TriangleMesh(s, np.concatenate(M).astype(np.float32))
    return s, st
def candele(st):   # posizione della fiamma e forza di ognuna: insieme quanto i mucchietti di luce.py
    C = np.array(st['candele'], float).reshape(-1, 6); k = np.floor(C[:, [0, 1, 2]] / np.array([.55, .8, .55])).astype(int); _, i = np.unique(k, axis=0, return_inverse=True); q = np.bincount(i.ravel())[i.ravel()]; f = [(*c[:3], CAND * n ** .8 / n, .014) for c, n in zip(np.c_[C[:, 0], C[:, 1] + C[:, 3] + .045, C[:, 2]], q)]
    for b in st['bracieri']: f += [(b[0] + np.cos(a) * .22 * b[3], b[1] + .22 + .14 * (j % 2), b[2] + np.sin(a) * .22 * b[3], CAND * 26 * b[3] / 5, .06) for j, a in enumerate(np.arange(5) * 1.2566)]
    return np.array(f)
def coperti(s, o, d, t, pezzo=1500000):
    r = np.empty(len(o), bool)
    for i in range(0, len(o), pezzo): r[i:i + pezzo] = s.run(o[i:i + pezzo], d[i:i + pezzo], dists=t[i:i + pezzo], query='OCCLUDED') == 0
    return r
@njit(parallel=True, fastmath=True, cache=True)
def scelti(P, N, l, r2, dx):   # chi vede (forse) questa luce, e con che forza
    n = len(P); k = np.zeros(n, np.uint8); d = np.zeros((n, 3), np.float32); e = np.zeros(n, np.float32); t = np.zeros(n, np.float32)
    for i in prange(n):
        a, b, c = l[0] + dx[i, 0] * l[4] - P[i, 0], l[1] + dx[i, 1] * l[4] - P[i, 1], l[2] + dx[i, 2] * l[4] - P[i, 2]; q = a * a + b * b + c * c
        if q > r2: continue
        m = q ** .5; co = (a * N[i, 0] + b * N[i, 1] + c * N[i, 2]) / m
        if co <= 0: continue
        k[i] = 1; d[i, 0] = a / m; d[i, 1] = b / m; d[i, 2] = c / m; t[i] = m; e[i] = l[3] * co / (39.478 * max(q, .0016))
    return k, d, e, t
def illumina(s, st, quali, P, N, rag=12, ao=32, eps=.0011, seme=0):
    r = np.random.default_rng(seme); n = len(P); P = (P + N * .006).astype(np.float32); N = N.astype(np.float32); C = np.zeros(n, np.float32); V = np.zeros((n, 3), np.float32); F = np.zeros(n, np.float32); ju = r.standard_normal((n, 3)).astype(np.float32)
    for q in quali:
        for l in candele(st[q]):
            k, d, e, t = scelti(P, N, l, l[3] / (39.478 * eps), ju); i = np.flatnonzero(k)
            if not len(i): continue
            li = ~coperti(s, P[i], d[i], t[i] - .03); j = i[li]; C[j] += e[j]; V[j] += e[j, None] * d[j]
        for f in st[q]['freddi']:
            p = np.array(f['p'], float); R = f['r']; W = dict(buco=95 * f['f'] * max(R * R, .5), tondo=230 * f['f'], luna=620)[f['tipo']]; A = 4 * R * f['l'] if 'l' in f else np.pi * R * R; p = p + [0, .9, 0] if f['tipo'] == 'luna' else p; emet = [(p, -1., W, A, R, f.get('l'))]
            if f['tipo'] == 'luna': t_ = (f['p'][1] + 2.8) / LUNA[1]; b = np.array(f['p']) - LUNA * t_; emet.append((np.array([b[0], -2.75, b[2]]), 1., 330, np.pi * (R * .9 / 1.) ** 2 * .25 * 1.0 * 4 / 4 * 1.0, R * .9 / 1. / 1.0 * .5 * 1.0, None))
            for (p, verso, W, A, R_, lu) in emet:
                L = W / (np.pi * A)
                for g in range(rag):
                    a = (g * 2.39996 + r.random(n) * 1.1).astype(np.float32); d_ = np.sqrt((g + r.random(n)) / rag).astype(np.float32) * R_
                    if lu: x, z = (r.random(n) * 2 - 1) * R_, (((g + r.random(n)) / rag) * 2 - 1) * lu
                    else: x, z = np.cos(a) * d_, np.sin(a) * d_
                    q_ = np.stack([p[0] + x - P[:, 0], p[1] - P[:, 1], p[2] + z - P[:, 2]], 1).astype(np.float32); m = np.linalg.norm(q_, axis=1); q_ /= m[:, None]; co = (q_ * N).sum(1); cl = -verso * q_[:, 1] * -1.; cl = np.where(verso < 0, q_[:, 1], -q_[:, 1]); i = np.flatnonzero((co > 0) & (cl > 0) & (m > .05)); li = ~coperti(s, P[i], q_[i], m[i] - .05); j = i[li]; F[j] += L * co[j] * cl[j] * A / (m[j] ** 2) / np.pi / rag
    AO = np.zeros(n, np.float32)
    for g in range(ao):
        u = (g + r.random(n)) / ao; a = 2 * np.pi * r.random(n); w = np.stack([np.cos(a) * np.sqrt(u), np.sin(a) * np.sqrt(u), np.sqrt(1 - u)], 1); b1 = np.cross(N, [.17, .93, .31]); b1 /= np.linalg.norm(b1, axis=1, keepdims=True); b2 = np.cross(N, b1); AO += coperti(s, P, (b1 * w[:, :1] + b2 * w[:, 1:2] + N * w[:, 2:]).astype(np.float32), np.full(n, .22 * 3 ** (g % 3), np.float32))
    return C, F, V, 1 - AO / ao
LUNA = np.array([-.20, .88, .43]); LUNA /= np.linalg.norm(LUNA)
if __name__ == '__main__':
    for n in sys.argv[1].split(','):
        t = time.time(); L = int(sys.argv[2]) * LATO[n] // 2048 if len(sys.argv) > 2 else LATO[n]; s, st = ferri(VICINE[n]); g = np.load(S + f'/g_{n}.npz'); T = g['aT']; y, x, k, w = raster(g['aL'] * L, T.astype(np.int64), L); w = w.astype(np.float32); P = np.einsum('nk,nkj->nj', w, g['aP'][T[k]].astype(np.float32)); N = np.einsum('nk,nkj->nj', w, g['aN'][T[k]].astype(np.float32)); N /= np.linalg.norm(N, axis=1, keepdims=True); C, F, V, A = illumina(s, st, VICINE[n], P, N); R = dict(y=y.astype(np.int32), x=x.astype(np.int32), C=C, F=F, V=V, A=A, L=L)
        if len(g['bP']): c, f, v, a = illumina(s, st, VICINE[n], g['bP'], g['bN'], 24, 32, .0004); R.update(bC=c, bF=f, bV=v, bA=a)
        np.savez(S + f'/d_{n}.npz', **R); print(n, 'punti', len(P), 'caldo', np.percentile(C, [5, 50, 95, 99.5]).round(3), 'freddo', np.percentile(F, [5, 50, 95, 99.5]).round(3), round(time.time() - t, 1), 's', flush=True)
