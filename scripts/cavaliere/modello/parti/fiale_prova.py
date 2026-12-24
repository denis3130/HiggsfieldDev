# fiale_prova.py: in tutte le mosse vere, quanto si avvicinano alle fiale e alle tasche (solidi di rotazione esatti) gli altri pezzi. mm; negativo = dentro.
#   python parti/fiale_prova.py [passo in secondi] [mossa,mossa...]
import sys, os, time; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import numpy as np, parti_io as IO, vedi as VE, armi_misure as AM, fiale as F
if os.environ.get('NUOVA_CINTA'):                                              # le prove sul cinturone ancora in lavorazione: ws/parti_fiale_prova (scritto da fiale_nuova_cinta.py)
    import pickle; _D = os.path.join(os.path.dirname(os.path.dirname(QUI)), 'ws/parti_fiale_prova'); _v = IO.leggi; _p = {n: pickle.load(open(os.path.join(_D, n + '.pkl'), 'rb')) for n in ('armi', 'fiale')}; IO.leggi = lambda n: _p[n] if n in _p else _v(n)
SALTA = ('arm_arme', 'spa_cero', 'spa_stoppino', 'spa_moncherini', 'spa_colata')
def campioni(p, passo, g, tetto=9000):
    T = VE.triangoli(p)[0]; A = p.V[T]; ar = np.linalg.norm(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]), axis=1) / 2; k = min(tetto, int(ar.sum() / passo ** 2) + 30); i = g.choice(len(T), k, p=ar / ar.sum()); u = np.sqrt(g.random(k)); v = g.random(k); w = np.stack([1 - u, u * (1 - v), u * v], 1); return (A[i] * w[..., None]).sum(1), {o: (np.asarray(x)[T[i]] * w).sum(1) for o, x in p.W.items()}
def nuvola(passo=.0035):
    """tutti i vicini in un colpo solo: punti, indici e pesi di 4 ossa, inizio di ogni pezzo"""
    g = np.random.default_rng(1); S = AM.S(); io = {n: i for i, n in enumerate(S['nomi'])}; P, I, W, nomi, ini, b = [], [], [], [], [], 0
    for q in ('busto', 'armi', 'braccia', 'gambe', 'stoffe', 'spalle'):
        for p in IO.leggi(q):
            dx = p.nome.startswith('bra_') and p.V[:, 0].max() < -.12 or p.nome.startswith(('arm_lama', 'arm_impugn', 'arm_guardia', 'arm_pomo', 'arm_piatt', 'arm_cera', 'arm_stopp', 'arm_colletto'))
            if p.nome.startswith(SALTA) or (not dx if os.environ.get('DESTRA') else dx or p.V[:, 0].max() < -.12): continue                    # DESTRA=1: solo braccio destro e spada (negli attacchi passano davanti alla cintura)
            X, w = campioni(p, passo, g); k = [n for n in w if n in io]; D = np.stack([w[n] for n in k], 1); o = np.argsort(-D, 1)[:, :4]; d = np.take_along_axis(D, o, 1); ix = np.array([io[n] for n in k])[o]
            if d.shape[1] < 4: z = 4 - d.shape[1]; d = np.pad(d, ((0, 0), (0, z))); ix = np.pad(ix, ((0, 0), (0, z)))
            P.append(X); I.append(ix); W.append(d / d.sum(1, keepdims=True)); nomi.append(p.nome); ini.append(b); b += len(X)
    return np.concatenate(P).astype(np.float32), np.concatenate(I), np.concatenate(W).astype(np.float32), nomi, np.array(ini), S['nomi']
def solidi():
    """(nome, centro del corpo, asse, [(altezza dal centro, raggio)]) di fiale (tappo compreso) e tasche"""
    o = []
    for i, q in enumerate(F.posti()): h, r = np.array(F.PROF).T; o += [(f'fiala{i + 1}', q['C'], q['a'], np.r_[h, .066, .0675, .068, .0835] - F.CZ, np.r_[r, .0078, .0078, .0064, .0064]), (f'tasca{i + 1}', q['C'], q['a'], np.array([-.0318, -.0272, -.02, .0020]), np.array([.0062, .0134, .0143, .0152]))]
    return o
def prova(passo=.08, solo=None, stampa=True, giri=None):
    t0 = time.time(); fo = [p for p in IO.leggi('fiale') if p.nome == 'fia_fondina'][0]; osso = max(fo.W, key=lambda k: np.mean(fo.W[k])); P, I, W, nomi, ini, ossa = nuvola(); So = solidi(); P1 = np.c_[P, np.ones(len(P), np.float32)]; o, per, n_ = {}, {}, 0
    for m, (fps, T) in AM._mosse().items():
        if solo and m not in solo or m.startswith('E_'): continue
        for t in np.arange(0, max(len(v) for v in T.values()) / fps, passo):
            M = AM.matrici(m, t); G = np.linalg.inv(M[osso]); A = np.stack([G @ M[n] for n in ossa]).astype(np.float32); Q = sum(W[:, k, None] * np.einsum('nij,nj->ni', A[I[:, k], :3], P1) for k in range(4)); n_ += 1
            for nome, C, a, h, r in So:
                q = Q - C.astype(np.float32); y = q @ a; vic = np.where(np.abs(y) < .09)[0]; q, y = q[vic], y[vic]; d = np.linalg.norm(q - y[:, None] * a, axis=1); lato = d - np.interp(y, h, r); fu = np.maximum(h[0] - y, y - h[-1]); s = np.where(fu > 0, np.hypot(fu, np.maximum(lato, 0)), np.where(lato > 0, lato, np.maximum(lato, fu))); S = np.full(len(P), 9.); S[vic] = s; mi = np.minimum.reduceat(S, ini)
                for j in np.where(mi < .02)[0]:
                    k = nomi[j]; per.setdefault(k, {}); per[k][m] = min(per[k].get(m, 9), mi[j])
                    if k not in o or mi[j] < o[k][0]: f = ini[j] + int(np.argmin(S[ini[j]:ini[j + 1] if j + 1 < len(ini) else None])); o[k] = (float(mi[j]), m, round(float(t), 2), nome, Q[f].round(3).tolist())
    if stampa:
        print(n_, 'pose', round(time.time() - t0, 1), 's; osso della fondina', osso)
        for n, v in sorted(o.items(), key=lambda x: x[1][0]): print(f'{n:26s} {1000 * v[0]:6.1f} mm  {v[1]} {v[2]}  {v[3]}  {v[4]}   ' + ' '.join(f'{a}:{1000 * b:.0f}' for a, b in sorted(per[n].items(), key=lambda x: x[1])[:8]))
    return o, per
if __name__ == '__main__': a = sys.argv[1:]; prova(float(a[0]) if a else .08, a[1].split(',') if len(a) > 1 else None)
