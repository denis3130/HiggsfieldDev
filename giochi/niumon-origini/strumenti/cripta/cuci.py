# Cuce i bordi: dove due strisce di pietra seguono la stessa curva con un numero diverso di vertici (giunture a T) resta una fessura
# piu' sottile di un punto dello schermo, che lampeggia. Qui ogni bordo riceve i vertici del bordo vicino: le due spezzate diventano la stessa.
import numpy as np; from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
def salda(P, r):
    q = cKDTree(P).query_pairs(r, output_type='ndarray'); n = len(P); return connected_components(coo_matrix((np.ones(len(q)), (q[:, 0], q[:, 1])), (n, n)), directed=False)[1]
def medie(P, w): n = w.max() + 1; m = np.zeros((n, 3)); np.add.at(m, w, P); return m / np.maximum(np.bincount(w, minlength=n), 1)[:, None]
def bordi(T, w, buone):   # lati con un solo triangolo: (triangolo, lato)
    K = np.sort(w[np.stack([T, np.roll(T, -1, 1)], -1)], -1); c = K[..., 0].astype(np.int64) * (w.max() + 1) + K[..., 1]; vivi = (K[..., 0] != K[..., 1]) & buone[:, None]
    _, i, n = np.unique(c[vivi], return_inverse=True, return_counts=True); b = np.zeros(c.shape, bool); b[vivi] = n[i] == 1; return np.argwhere(b)
def trova(P, T, w, Pw, buone):   # per ogni lato di bordo, i vertici di altri bordi che gli stanno sopra senza farne parte
    B = bordi(T, w, buone); a, b = w[T[B[:, 0], B[:, 1]]], w[T[B[:, 0], (B[:, 1] + 1) % 3]]; A = Pw[a]; d = Pw[b] - A; l = np.maximum(np.linalg.norm(d, axis=1), 1e-9); u = d / l[:, None]
    q = np.unique(np.r_[a, b]); pos = np.full(len(Pw), -1); pos[q] = np.arange(len(q)); lati = [[] for _ in q]
    for i, (x, y) in enumerate(zip(pos[a], pos[b])): lati[x].append(i); lati[y].append(i)
    tr = cKDTree(Pw[q]); tol = np.minimum(.009 + .05 * l, .028); fuori = {}
    for i, vic in enumerate(tr.query_ball_point(A + d * .5, l * .5 + .01)):
        if len(vic) < 3: continue
        v = np.array(vic); c = q[v]; k = (c != a[i]) & (c != b[i]); v, c = v[k], c[k]; r = Pw[c] - A[i]; t = r @ u[i]; h = np.linalg.norm(r - t[:, None] * u[i], axis=1); k = (h < tol[i]) & (t > .0025) & (t < l[i] - .0025); v, c, t, h = v[k], c[k], t[k], h[k]
        # vale solo se il bordo del vicino corre nello stesso verso
        k = [any(abs(u[j] @ u[i]) > .88 for j in lati[x]) for x in v]; c, t = c[k], t[k]
        if len(c): o = np.argsort(t); fuori[(int(B[i, 0]), int(B[i, 1]))] = (c[o], t[o] / l[i])
    return len(B), fuori
def cuci(pezzi, salta=(6, 7), nome=''):
    off = np.cumsum([0] + [len(p['P']) for p in pezzi]); P = np.concatenate([p['P'] for p in pezzi]).astype(float); T = np.concatenate([p['T'] + o for p, o in zip(pezzi, off)]).astype(np.int64); di = np.repeat(np.arange(len(pezzi)), [len(p['T']) for p in pezzi]); mat = np.concatenate([p['mat'] for p in pezzi]); buone = ~np.isin(mat[T[:, 0]], salta)
    w = salda(P, 3e-4); Pw = medie(P, w)
    # bordi quasi uguali (meno di 4 mm): un vertice solo
    B = bordi(T, w, buone); q = np.unique(w[np.r_[T[B[:, 0], B[:, 1]], T[B[:, 0], (B[:, 1] + 1) % 3]]]); g = salda(Pw[q], .004); m = np.arange(len(Pw)); primo = np.full(g.max() + 1, -1); primo[g[::-1]] = q[::-1]; m[q] = primo[g]; w = np.unique(m[w], return_inverse=True)[1]; Pw = medie(P, w); P = Pw[w]
    nb, f = trova(P, T, w, Pw, buone); nuovi = [[] for _ in pezzi]; via = np.zeros(len(T), bool); agg = [[] for _ in pezzi]; per = {}
    for (t, e), v in f.items(): per.setdefault(t, {})[e] = v
    for t, lati in per.items():
        z = di[t]; pz = pezzi[z]; base = off[z]; via[t] = True; tri = [int(x) for x in T[t] - base]; coda = [(tri, [lati.get(0), lati.get(1), lati.get(2)])]
        while coda:
            (i, j, k), s = coda.pop(); e = next((x for x in range(3) if s[x] is not None), None)
            if e is None: agg[z].append((i, j, k)); continue
            v = [i, j, k]; a, b, c = v[e], v[(e + 1) % 3], v[(e + 2) % 3]; cc, tt = s[e]; n0 = len(pz['P']) + len(nuovi[z]); nuovi[z] += [(a, b, x, int(y)) for x, y in zip(tt, cc)]; ca = [a] + list(range(n0, n0 + len(cc))) + [b]
            for x in range(len(ca) - 1): coda.append(((ca[x], ca[x + 1], c), [None, s[(e + 1) % 3] if x == len(ca) - 2 else None, s[(e + 2) % 3] if x == 0 else None]))
    out = []
    for z, p in enumerate(pezzi):
        r = dict(p); r['P'] = P[off[z]:off[z + 1]]; N = nuovi[z]
        if N:
            a, b = np.array([x[0] for x in N]), np.array([x[1] for x in N]); N0 = len(p['P'])
            # i due estremi possono essere a loro volta vertici appena messi: si risolvono in ordine
            for k in r:
                if k in ('T', 'P'): continue
                v = np.asarray(r[k]); intero = v.dtype.kind in 'iu' and k == 'mat'; w_ = np.concatenate([v, np.zeros((len(N),) + v.shape[1:], v.dtype)])
                for q_, (i, j, t, _) in enumerate(N): w_[N0 + q_] = w_[i] if intero else w_[i] * (1 - t) + w_[j] * t
                r[k] = w_
            r['P'] = np.concatenate([r['P'], Pw[[x[3] for x in N]]])
        r['T'] = np.concatenate([(T[(di == z) & ~via] - off[z]), np.array(agg[z], np.int64).reshape(-1, 3)]); out.append(r)
    # controllo: quante giunture a T restano
    off2 = np.cumsum([0] + [len(p['P']) for p in out]); P2 = np.concatenate([p['P'] for p in out]); T2 = np.concatenate([p['T'] + o for p, o in zip(out, off2)]); m2 = np.concatenate([p['mat'] for p in out]); w2 = salda(P2, 1e-5); nb2, f2 = trova(P2, T2, w2, medie(P2, w2), ~np.isin(m2[T2[:, 0]], salta))
    print(f'   cucitura {nome}: bordi {nb} -> {nb2}, lati con giunture a T {len(f)} -> {len(f2)}, triangoli {len(T)} -> {len(T2)}', flush=True); return out
if __name__ == '__main__':
    import sys, time; sys.path.insert(0, '.'); from utili import S
    for n in ['arrivo', 'maschere', 'scala', 'colonne', 'arena']:
        g = np.load(S + f'/g_{n}.npz'); t = time.time(); cuci([dict(P=g['aP'], N=g['aN'], T=g['aT'], mat=g['amat'], l=g['aL'])] + ([dict(P=g['bP'], N=g['bN'], T=g['bT'], mat=g['bmat'])] if len(g['bT']) else []), nome=n); print('  ', round(time.time() - t, 1), 's')
