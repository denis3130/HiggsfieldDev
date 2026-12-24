# stoffe_moto.py: le molle del gioco (gioco/js/molle.js, stesse regole e stessi numeri) rifatte qui, per contare quante volte le gambe bucano la stoffa in tutte le mosse. python parti/stoffe_moto.py [bozza|vecchie] [mosse...]
import sys, os, json, glob, time, pickle
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, numba as nb
import scheletro as SC, vedi as VD
from vedi import triangoli
from scipy.spatial import cKDTree
CAV = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); G4 = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.]])
CORPO = [('Hips', 'Spine', .185), ('Spine', 'neck', .17), ('LeftArm', 'RightArm', .115), ('LeftUpLeg', 'LeftLeg', .115), ('RightUpLeg', 'RightLeg', .115), ('LeftLeg', 'LeftFoot', .085), ('RightLeg', 'RightFoot', .085), ('LeftArm', 'LeftForeArm', .075), ('RightArm', 'RightForeArm', .075)]
@nb.njit(cache=True, fastmath=True)
def _n0(p, l, i0, i1, q):
    a, b, c = q[0], q[1], q[2]
    for i in range(i0, i1):
        x, y, z = p[i, 0] - a, p[i, 1] - b, p[i, 2] - c; d = np.sqrt(x * x + y * y + z * z) + 1e-9; e = l[i] / d; p[i, 0] = a + x * e; p[i, 1] = b + y * e; p[i, 2] = c + z * e; a, b, c = p[i, 0], p[i, 1], p[i, 2]
@nb.njit(cache=True, fastmath=True)
def _passo(p, pr, fe, l, ini, tipo, testa, fili, fl, ca, cb, cr, av, h, tempo, col):
    raf = .55 + .45 * np.sin(tempo * .7) * np.sin(tempo * 1.9 + 1)
    for c in range(len(tipo)):
        rig, aria, ven = (5., 1.7, 1.) if tipo[c] == 0 else (15., 3.2, .45); tieni = np.exp(-aria * h); k = 1 - np.exp(-rig * h)
        for i in range(ini[c], ini[c + 1]):
            n = i - ini[c]; v0, v1, v2 = (p[i, 0] - pr[i, 0]) * tieni, (p[i, 1] - pr[i, 1]) * tieni, (p[i, 2] - pr[i, 2]) * tieni; m = np.sqrt(v0 * v0 + v1 * v1 + v2 * v2)
            if m > 9 * h: q = 9 * h / m; v0 *= q; v1 *= q; v2 *= q
            for a in range(3): pr[i, a] = p[i, a]
            p[i, 0] += v0; p[i, 1] += v1 - 9.8 * h * h; p[i, 2] += v2; o = tempo * 2.3 + col[c] * .8 + n * .5; p[i, 0] += (.5 * raf + np.sin(o) * .35) * ven * h * h * 3; p[i, 2] += (.35 * raf + np.cos(o * .8) * .35) * ven * h * h * 3; q = k / (1 + n * .55)
            for a in range(3): p[i, a] += (fe[i, a] - p[i, a]) * q
        _n0(p, l, ini[c], ini[c + 1], testa[c])
    for g in range(3):
        for f in range(len(fili)):
            a, b = fili[f]; x, y, z = p[b, 0] - p[a, 0], p[b, 1] - p[a, 1], p[b, 2] - p[a, 2]; d = np.sqrt(x * x + y * y + z * z) + 1e-9; e = (d - fl[f]) / d * .45
            if e > 0 or e < -.2: p[a, 0] += x * e; p[a, 1] += y * e; p[a, 2] += z * e; p[b, 0] -= x * e; p[b, 1] -= y * e; p[b, 2] -= z * e
        for c in range(len(tipo)):
            for i in range(ini[c], ini[c + 1]):
                for q in range(len(cr)):
                    u0, u1, u2 = cb[q, 0] - ca[q, 0], cb[q, 1] - ca[q, 1], cb[q, 2] - ca[q, 2]; t = ((p[i, 0] - ca[q, 0]) * u0 + (p[i, 1] - ca[q, 1]) * u1 + (p[i, 2] - ca[q, 2]) * u2) / (u0 * u0 + u1 * u1 + u2 * u2 + 1e-9); t = min(max(t, 0.), 1.); x, y, z = p[i, 0] - ca[q, 0] - u0 * t, p[i, 1] - ca[q, 1] - u1 * t, p[i, 2] - ca[q, 2] - u2 * t; d = np.sqrt(x * x + y * y + z * z)
                    if d < cr[q] and d > 1e-5: e = (cr[q] - d) / d; p[i, 0] += x * e; p[i, 1] += y * e; p[i, 2] += z * e
                if p[i, 1] < .02: p[i, 1] = .02; pr[i] += (p[i] - pr[i]) * .4
            if tipo[c] == 0:
                lu = 0.
                for i in range(ini[c], ini[c + 1]):
                    d = (p[i, 0] - fe[i, 0]) * av[0] + (p[i, 1] - fe[i, 1]) * av[1] + (p[i, 2] - fe[i, 2]) * av[2]
                    if d > .1:
                        for a in range(3): p[i, a] += av[a] * (.1 - d)
                    lu += l[i]; te = testa[c, 1] - lu * .22
                    if p[i, 1] > te: p[i, 1] = te; pr[i, 1] = max(pr[i, 1], te)
            _n0(p, l, ini[c], ini[c + 1], testa[c])
def _tra(a, b): v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c + 1e-9)
_MOSSE = {}
def mossa(nome):
    if not _MOSSE:
        for f in ('passi', 'leggeri', 'pesanti', 'schivate', 'fuoco'):
            z = np.load(os.path.join(CAV, f'ws/mosse/{f}.npz')); j = json.load(open(os.path.join(CAV, f'ws/mosse/{f}.json')))
            for n, m in j.items(): _MOSSE[n] = dict(m, q={k.split('|')[2]: z[k] for k in z.files if k.startswith(n + '|q|')}, p={k.split('|')[2]: z[k] for k in z.files if k.startswith(n + '|p|')})
    return _MOSSE[nome]
class Prova:
    """ossa: dizionario come ws/ossa_extra_stoffe.json; stoffe: pezzi; si riusa tra una mossa e l'altra"""
    def __init__(s, ossa, stoffe):
        S = VD.scheletro(); s.S = S; s.cat = {}
        for n in ossa: k, i = n.split('_'); s.cat.setdefault(k, []).append(n)
        s.ks = sorted(s.cat, key=lambda k: (k[0] != 'M', int(k[5:]))); s.P0 = {n: np.array(o['p'], float) for n, o in ossa.items()}; ini = [0]; D_, L_ = [], []
        for k in s.ks:
            ns = s.cat[k] = sorted(s.cat[k], key=lambda n: int(n.split('_')[1])); P = np.array([s.P0[n] for n in ns]); d = np.diff(P, axis=0); y = np.array(ossa[ns[-1]]['y'], float); d = np.r_[d, [y / np.linalg.norm(y) * (np.linalg.norm(d[-1]) if len(d) else .16)]]; D_.append(d); L_.append(np.linalg.norm(d, axis=1)); ini.append(ini[-1] + len(ns))
        s.ini = np.array(ini); s.D = np.concatenate(D_); s.L = np.concatenate(L_); s.tipo = np.array([0 if k[0] == 'M' else 1 for k in s.ks]); s.col = np.array([float(k[5:]) for k in s.ks]); f, fl = [], []; punta = np.concatenate([np.array([s.P0[n] for n in s.cat[k]]) + s.D[s.ini[c]:s.ini[c + 1]] for c, k in enumerate(s.ks)])
        for t in (0, 1):
            cc = [c for c in range(len(s.ks)) if s.tipo[c] == t]; co = list(zip(cc, cc[1:])) + ([(cc[-1], cc[0])] if t and len(cc) > 3 else [])
            for a, b in co:
                for i in range(min(s.ini[a + 1] - s.ini[a], s.ini[b + 1] - s.ini[b])):
                    q = np.linalg.norm(punta[s.ini[a] + i] - punta[s.ini[b] + i])
                    if q < .5: f.append((s.ini[a] + i, s.ini[b] + i)); fl.append(q)
        s.fili, s.fl = np.array(f), np.array(fl); s.nomi = [n for k in s.ks for n in s.cat[k]]; s.sto = [p for p in stoffe if p.nome.startswith(('sto_coda', 'sto_gonna'))]; altre = sorted({n for p in s.sto for n in p.W} - set(s.nomi)); s.oss = s.nomi + altre; V, W, T, N_, o, chi, st = [], [], [], [], 0, [], []
        for p in s.sto:
            t, _, fa = triangoli(p); t = t[p.isola[fa] == 0]; V.append(p.V); W.append(np.stack([p.W.get(n, np.zeros(len(p.V))) for n in s.oss], 1)); T.append(t + o); o += len(p.V); chi += [p.nome] * len(p.V)
        s.V = np.concatenate(V); s.W = np.concatenate(W); i4 = np.argsort(-s.W, 1)[:, 4:]; np.put_along_axis(s.W, i4, 0, 1); s.W /= s.W.sum(1, keepdims=True); s.T = np.concatenate(T); s.chi = np.array(chi); s.uso = np.unique(s.T)
        import parti_io as IO; g = [p for p in IO.leggi('gambe') if not p.nome.startswith('gam_brache')]; s.gam = []
        for p in g: k = np.unique(np.round(p.V / .006).astype(int), axis=0, return_index=True)[1]; s.gam.append((p.V[k], {n: w[k] for n, w in p.W.items()}, p.nome))
    def corri(s, nome, vel=0., giri=2, ogni=2, verso=(0, 0, 1.), traccia=False, dettagli=False):
        """gioca la mossa a 60 fotogrammi; ritorna per ogni fotogramma misurato la profondità (m) a cui le gambe escono dalla stoffa"""
        m = mossa(nome); S = s.S; T = len(next(iter(m['q'].values()))); dur = (T - (0 if not m.get('loop') else 1)) / m['fps']; h = 1 / 60; n = int(round(dur * 60 * (giri if m.get('loop') else 1))); pre = 30 if not m.get('loop') else 60; o = []; p = None; pos = np.zeros(3); R0 = S['R']['Hips']; tem = 0.
        for k in range(-pre, n):
            t = max(k, 0) / 60 if not m.get('loop') else ((k + pre) / 60) % dur; x = t * m['fps']; i = min(int(x), T - 1); j = min(i + 1, T - 1); a = x - i; q = {}
            for b, v in m['q'].items(): u, w = v[i], v[j]; w = -w if u @ w < 0 else w; r = u * (1 - a) + w * a; q[b] = r / np.linalg.norm(r)
            po = dict(_quat=q); 
            if 'Hips' in m['p']: v = m['p']['Hips']; po['_bacino'] = v[i] * (1 - a) + v[j] * a
            M = VD.matrici_posa(po); pos = pos + np.array(verso, float) * vel * h; X = lambda b: (lambda A: A[:3, :3] @ S['P'][b] + A[:3, 3])(G4 @ M[b] @ G4.T) + pos; ca = np.array([X(a_) for a_, _, _ in CORPO]); cb = np.array([X(b_) for _, b_, _ in CORPO]); cr = np.array([r_ for *_, r_ in CORPO]); A = (G4 @ M['Hips'] @ G4.T); Rh = A[:3, :3]
            from scipy.spatial.transform import Rotation as Ro; qh = Ro.from_matrix(Rh).as_quat(); y = np.array([0, qh[1], 0, qh[3]]); y = y / np.linalg.norm(y) if np.linalg.norm(y) > 1e-3 else np.array([0, 0, 0, 1.]); ry = Ro.from_quat(y); Rf = (Ro.from_rotvec((ry * Ro.from_matrix(Rh).inv()).as_rotvec() * .8) * Ro.from_matrix(Rh)).as_matrix(); testa = np.array([Rh @ s.P0[s.cat[c][0]] + A[:3, 3] for c in s.ks]) + pos; fe = np.concatenate([testa[c] + np.cumsum(s.D[s.ini[c]:s.ini[c + 1]] @ Rf.T, 0) for c in range(len(s.ks))]); av = Ro.from_quat(y).apply([0, 0, 1.])
            if p is None: p = fe.copy(); pr = fe.copy()
            _passo(p, pr, fe, s.L, s.ini, s.tipo, testa, s.fili, s.fl, ca, cb, cr, av, h, tem, s.col); tem += h
            if k < 0 or k % ogni: continue
            MM = {}
            for c, kk in enumerate(s.ks):
                Rg, Rg0 = Rh @ R0, R0; q0 = testa[c]
                for z, no in enumerate(s.cat[kk]): i_ = s.ini[c] + z; d0 = Rg @ Rg0.T @ s.D[i_]; e = p[i_] - q0; Dm = _tra(d0 / np.linalg.norm(d0), e / np.linalg.norm(e)); Rn = Dm @ Rg @ Rg0.T; MM[no] = (Rn, q0 - pos - Rn @ s.P0[no]); Rg, Rg0 = Rn @ Rg0, Rg0; q0 = p[i_]
            B = []
            for no in s.oss:
                if no in MM: A_ = np.eye(4); A_[:3, :3], A_[:3, 3] = MM[no]; B.append(G4.T @ A_ @ G4)
                else: B.append(M[no])
            B = np.array(B); Vh = np.c_[s.V, np.ones(len(s.V))]; VV = np.einsum('ij,jkl,il->ik', s.W, B[:, :3], Vh); Tn = np.cross(VV[s.T[:, 1]] - VV[s.T[:, 0]], VV[s.T[:, 2]] - VV[s.T[:, 0]]); Nn = np.zeros_like(VV); [np.add.at(Nn, s.T[:, c_], Tn) for c_ in range(3)]; Nn /= np.linalg.norm(Nn, axis=1, keepdims=True) + 1e-12; cT = VV[s.T].mean(1); nT = Tn / (np.linalg.norm(Tn, axis=1, keepdims=True) + 1e-12)
            Ga = np.concatenate([VD.deforma(v, w, M) for v, w, _ in s.gam]); C = np.concatenate([VV[s.uso], cT]); N = np.concatenate([Nn[s.uso], nT]); d, ii = cKDTree(C).query(Ga, distance_upper_bound=.13); ok = np.isfinite(d); e = Ga[ok] - C[ii[ok]]; al = (e * N[ii[ok]]).sum(1); la = np.sqrt(np.maximum((e * e).sum(1) - al ** 2, 0)); f = (al > .002) & (la < .016); pro = al[f]
            quale = ii[ok][f]; quale = np.where(quale < len(s.uso), s.uso[np.minimum(quale, len(s.uso) - 1)], s.T[np.maximum(quale - len(s.uso), 0)][:, 0]) if len(pro) else np.zeros(0, int); co = np.array([str(x).startswith('sto_coda') for x in s.chi[quale]], bool); E_ = s.T[np.char.startswith(s.chi[s.T[:, 0]].astype(str), 'sto_coda')][:, [0, 1]]; tira = np.linalg.norm(VV[E_[:, 0]] - VV[E_[:, 1]], axis=1) / (np.linalg.norm(s.V[E_[:, 0]] - s.V[E_[:, 1]], axis=1) + 1e-6); pe = dict(tira=float(((tira > 1.45) | (tira < .60)).mean() * 100), t=k / 60, max=float(pro.max()) if len(pro) else 0., n=int((pro > .006).sum()), nc=int((pro[co] > .006).sum()) if len(pro) else 0, mc=float(pro[co].max()) if co.any() else 0.); 
            if len(pro): w_ = quale[np.argmax(np.where(co, pro + 1, pro))]; pe.update(chi=s.chi[w_], z=round(float(s.V[w_, 2]), 2), th=round(float(np.degrees(np.arctan2(s.V[w_, 0], -(s.V[w_, 1] + .03))) % 360)))
            if traccia: pe.update(V=VV, G=Ga)
            if dettagli and len(pro): i_g = np.where(ok)[0][f]; s_ = pro > .006; pe['chi_g'] = np.concatenate([[n_] * len(v_) for v_, _, n_ in s.gam])[i_g][s_]; pe['z_g'] = np.concatenate([v_[:, 2] for v_, _, _ in s.gam])[i_g][s_]; pe['chi_s'] = s.chi[quale][s_]; pe['z_s'] = s.V[quale, 2][s_]; pe['pro'] = pro[s_]
            o.append(pe)
        return o
PIANO = [('Idle', 0, 1), ('Guardia', 0, 1), ('Walk', 1.6, 2), ('Walk', 0, 2), ('Run', 4.4, 2), ('Run', 0, 2), ('Sprint', 6., 2), ('WalkBack', -1.3, 2), ('StrafeL', 0, 2), ('StrafeR', 0, 2), ('Roll', 0, 1), ('H', 0, 1), ('L1', 0, 1), ('L2', 0, 1), ('L3', 0, 1), ('Knockdown', 0, 1), ('DodgeL', 0, 1)]
def tabella(P, piano=PIANO, zitto=False):
    """per ogni mossa: code e gonnella separate; punti di gamba (uno ogni 6 mm) che stanno fuori dalla stoffa di oltre 6 mm, in media per fotogramma"""
    C, G_ = [], []
    for n, v, g in piano:
        o = P.corri(n, v, g, ogni=3 if n not in ('Idle', 'Guardia') else 12); nc = np.array([q['nc'] for q in o]); ng = np.array([q['n'] for q in o]) - nc; mc = np.array([q['mc'] for q in o]); w = o[int(np.argmax(nc))]; C.append(nc.mean()); G_.append(ng.mean())
        if not zitto: print(f"{n:10s} v={v:4.1f}  CODE: punti {nc.mean():5.1f} (max {nc.max():3d}), fotogrammi bucati {100 * (mc > .010).mean():3.0f}%, peggio {mc.max() * 1000:3.0f} mm a z {w.get('z', 0)} th {w.get('th', 0)} t {w['t']:.2f} | GONNA: punti {ng.mean():5.1f} (max {ng.max():3d})", flush=True)
    print('media punti code', round(float(np.mean(C)), 1), 'gonna', round(float(np.mean(G_)), 1)); return np.mean(C), np.mean(G_)
if __name__ == '__main__':
    t0 = time.time(); q = sys.argv[1] if len(sys.argv) > 1 else 'bozza'
    if q == 'bozza': st = pickle.load(open(os.path.join(CAV, 'copie/sarto/stoffe_bozza.pkl'), 'rb')); os_ = json.load(open(os.path.join(CAV, 'copie/sarto/ossa_bozza.json')))
    else: st = pickle.load(open(os.path.join(CAV, 'copie/sarto/stoffe.pkl'), 'rb')); os_ = json.load(open(os.path.join(CAV, 'copie/sarto/ossa_extra_stoffe.json')))
    pi = [x for x in PIANO if len(sys.argv) < 3 or x[0] in sys.argv[2:]]; tabella(Prova(os_, st), pi); print(round(time.time() - t0, 1), 's')
