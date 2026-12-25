# costruisce le stanze, calcola le normali, impacchetta le carte della luce e salva tutto (npz) per la cottura e per il gioco
import sys, time, pickle; from stanze import *; from numba import njit
@njit(cache=True)
def _norm(T, w, nf, ar, co, st_, li):   # normale di ogni angolo: media delle facce vicine che non fanno spigolo
    N = np.zeros((len(T), 3, 3))
    for t in range(len(T)):
        for k in range(3):
            v = w[T[t, k]]; x = y = z = 0.
            for q in range(st_[v], st_[v + 1]):
                f = li[q]; d = nf[t, 0] * nf[f, 0] + nf[t, 1] * nf[f, 1] + nf[t, 2] * nf[f, 2]
                if d > max(co[t], co[f]): x += nf[f, 0] * ar[f]; y += nf[f, 1] * ar[f]; z += nf[f, 2] * ar[f]
            l = (x * x + y * y + z * z) ** .5
            if l < 1e-12: x, y, z, l = nf[t, 0], nf[t, 1], nf[t, 2], 1.
            N[t, k, 0] = x / l; N[t, k, 1] = y / l; N[t, k, 2] = z / l
    return N
def cuci(pz):   # unisce i pezzi e divide i vertici sugli spigoli
    if not pz: return dict(P=np.zeros((0, 3)), N=np.zeros((0, 3)), T=np.zeros((0, 3), int), D=np.zeros((0, 2)), L=np.zeros((0, 2)), mat=np.zeros(0, int), tinta=np.zeros(0), idp=np.zeros(0, int))
    P = np.concatenate([p['P'] for p in pz]); of = np.cumsum([0] + [len(p['P']) for p in pz]); T = np.concatenate([p['T'] + o for p, o in zip(pz, of)]); D = np.concatenate([p['D'] for p in pz]); C = np.concatenate([p['L'] if p['L'] is not None else np.zeros((len(p['P']), 2)) for p in pz]); mat = np.concatenate([np.full(len(p['P']), p['mat']) for p in pz]); ti = np.concatenate([np.full(len(p['P']), p['tinta']) for p in pz]); co = np.concatenate([np.full(len(p['T']), np.cos(np.radians(p['ang']))) for p in pz]); idp = np.concatenate([np.full(len(p['P']), i) for i, p in enumerate(pz)])
    _, w = np.unique(np.round(P * 5000).astype(np.int64), axis=0, return_inverse=True); w = w.ravel(); a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; n = np.cross(b - a, c - a); ar = np.linalg.norm(n, axis=1); nf = n / np.maximum(ar, 1e-12)[:, None]; f = np.repeat(np.arange(len(T)), 3); v = w[T.ravel()]; o = np.argsort(v, kind='stable'); st_ = np.r_[0, np.cumsum(np.bincount(v, minlength=w.max() + 1))]; N = _norm(T.astype(np.int64), w.astype(np.int64), nf, ar, co, st_.astype(np.int64), f[o].astype(np.int64))
    for i, p in enumerate(pz):   # chi porta le sue normali (le statue) se le tiene
        if 'N' in p: q = idp[T[:, 0]] == i; N[q] = p['N'][T[q] - of[i]]
    k = np.c_[T.ravel(), np.round(N.reshape(-1, 3) * 24).astype(int)]; _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); s = T.ravel()[i]; return dict(P=P[s], N=N.reshape(-1, 3)[i], T=inv.reshape(-1, 3), D=D[s], L=C[s], mat=mat[s], tinta=ti[s], idp=idp[s])
def carte(pz, lato, bordo=3):   # rettangoli della luce: scaffali ordinati per altezza, la densita' piu' alta che ci sta
    R = [(max(p['lw'], .02), max(p['lh'], .02)) for p in pz]; giro = [h > w for w, h in R]; R = [(h, w) if g else (w, h) for (w, h), g in zip(R, giro)]; o = sorted(range(len(R)), key=lambda i: -R[i][1])
    def prova(k):
        x = y = al = 0; pos = {}
        for i in o:
            w, h = max(3, int(np.ceil(R[i][0] * k))), max(3, int(np.ceil(R[i][1] * k)))
            if w + 2 * bordo > lato: return None
            if x + w + 2 * bordo > lato: x = 0; y += al; al = 0
            if y + h + 2 * bordo > lato: return None
            pos[i] = (x + bordo, y + bordo, w, h); x += w + 2 * bordo; al = max(al, h + 2 * bordo)
        return pos
    a, b = 1., 400.
    for _ in range(22): m = (a + b) / 2; a, b = (m, b) if prova(m) else (a, m)
    return prova(a), giro, a
LATO = dict(arrivo=2048, maschere=2048, scala=1024, colonne=2048, arena=2048)
if __name__ == '__main__':
    chi = sys.argv[1:] or list(TUTTE); tot = 0
    for n in chi:
        t = time.time(); st = TUTTE[n]()
        try:
            from statue import metti_statue; metti_statue(st)
        except ImportError: pass
        a = [p for p in st.p if p['L'] is not None and len(p['T'])]; b = [p for p in st.p if p['L'] is None and len(p['T'])]; pos, giro, k = carte(a, LATO[n])
        for i, p in enumerate(a): x, y, w, h = pos[i]; l = np.clip(p['L'], 0, 1); l = l[:, ::-1] if giro[i] else l; p['L'] = np.c_[(x + .5 + l[:, 0] * (w - 1)) / LATO[n], (y + .5 + l[:, 1] * (h - 1)) / LATO[n]]
        A, B = cuci(a), cuci(b); tot += len(A['T']) + len(B['T']); np.savez(S + f'/g_{n}.npz', **{'a' + q: v for q, v in A.items()}, **{'b' + q: v for q, v in B.items()}); pickle.dump(dict(maschere=st.maschere, candele=st.candele, freddi=st.freddi, bracieri=st.bracieri, statue=getattr(st, 'statue', []), ostacoli=getattr(st, 'ostacoli', []), trono=getattr(st, 'trono', None), scalini=getattr(st, 'scalini', None)), open(S + f'/g_{n}.pkl', 'wb')); print(f"{n:9s} luce {len(A['T']):6d}  vertici-luce {len(B['T']):6d}  maschere {len(st.maschere):4d}  candele {len(st.candele):4d}  texel/m {k:.0f}  {time.time() - t:.1f}s", flush=True)
    print('totale', tot)
