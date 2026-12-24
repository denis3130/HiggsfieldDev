# viso.py: la testa umana dentro l'elmo (foglio V). Pelle in un pezzo solo, due bulbi, ciglia, orlo bagnato, peli veri dove si vede il profilo. Ossa: OcchioS/D, PalpebraS/D.
import sys, os, json; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(QUI, '..'), QUI]
import numpy as np, lamiera as L, misure as M, scheletro as SC, parti_io as IO, viso_forma as FO, viso_occhi as OC, viso_pelle as PE
from lamiera import rad, nz
WS = PE.WS; VIA = os.path.join(WS, 'V')
def ossa(m):
    """scritte per scheletro.py: bulbi (z = sguardo a riposo) e palpebre (asse x, positivo = si chiude)"""
    o = {}
    for S, i in m['info'].items(): p = SC.b2g(i['E']).tolist(); z = np.array([0, p[1], 3.0]) - p; o['Occhio' + S] = dict(padre='Head', p=p, y=[0, 1, 0], z=nz(z * [1, 0, 1]).tolist()); o['Palpebra' + S] = dict(padre='Head', p=p, y=[0, 1, 0], z=[0, 0, 1])
    json.dump(o, open(os.path.join(os.path.dirname(WS), 'ossa_extra_viso.json'), 'w'), indent=1); return {S: i['chiude'] for S, i in m['info'].items()}
def impagina(UV, col):
    """UV di MakeHuman -> foglio: viso dritto e grande in alto, collo piccolo in basso; ritorna (nq,4,2)"""
    U = np.stack([UV[..., 1], -UV[..., 0]], -1); f = ~col; a, b = U[f].reshape(-1, 2).min(0), U[f].reshape(-1, 2).max(0); s = .985 / (b - a).max(); O = np.zeros_like(U); O[f] = (U[f] - [(a[0] + b[0]) / 2, b[1]]) * s + [.5, .9925]; print('  viso nel foglio', O[f].reshape(-1, 2).min(0).round(3), O[f].reshape(-1, 2).max(0).round(3))
    c = UV[col]; a, b = c.reshape(-1, 2).min(0), c.reshape(-1, 2).max(0); s2 = .30 / (b - a).max(); O[col] = (c - [(a[0] + b[0]) / 2, a[1]]) * s2 + [.5, .004]; print('  collo', O[col].reshape(-1, 2).min(0).round(3), O[col].reshape(-1, 2).max(0).round(3)); return O
TESS = dict(occhi=dict(S=(.735, .005, .26), D=(.005, .005, .26)), tinte={(.275, .005, .012): ('#1C1512', .55), (.290, .005, .012): ('#746C61', .5), (.305, .005, .012): ('#6E4640', .07), (.320, .005, .012): ('#3A2C23', .55)})
def peli_veri(p, dati, tot=400, seme=9):
    """ciuffi corti di barba (un triangolo l'uno) dove si vede il profilo: sotto il mento, mascella, baffi sul labbro, sopracciglia"""
    g = np.random.default_rng(seme); P, N, se = dati['P'], dati['N'], dati['semi']; A, F, uv, rad_ = [], [], [], []; from_ = __import__('scipy.spatial', fromlist=['x']).cKDTree(p.V)
    def ciuffi(k, D, gr, quanti, peso, lung, alza, b):
        w = peso(P[k]); k_ = g.choice(len(k), quanti, replace=False, p=w / w.sum())
        for j in k_:
            c, n = P[k[j]].astype(float), N[k[j]].astype(float); d = nz(D[j] * (1 - alza) + n * alza * g.uniform(.5, 1.3) + g.normal(0, .08, 3)); l = lung * g.uniform(.7, 1.25); x = nz(np.cross(d, n + g.normal(0, .45, 3))); r = c - n * .0003; o = len(A); T = [r - x * b, r + x * b, r + d * l]; no = np.cross(T[1] - T[0], T[2] - T[0]); T = T if no @ (n + [0, -.6, .1]) > 0 else [T[1], T[0], T[2]]; A.extend(T); rad_.extend([r] * 3); F.append((o, o + 1, o + 2)); t = TK[1] if gr[j] else TK[3]; uv.extend([(t[0] + t[2] / 2, t[1] + t[2] / 2)] * 3)
    TK = list(TESS['tinte']); k, D, _, gr = se['barba']; f = lambda c, s_: np.exp(-((c) / s_) ** 2)
    ciuffi(k, D, gr, int(tot * .50), lambda q: 1e-9 + f(q[:, 2] - 1.622, .012) * (q[:, 1] < -.090), .0050, .42, .00016); ciuffi(k, D, gr, int(tot * .20), lambda q: 1e-6 + f(q[:, 2] - 1.6625, .0035) * (np.abs(q[:, 0]) < .030) * (q[:, 1] < -.12), .0056, .30, .00015)
    for q_ in (1, -1): k, D, _, gr = se[f'ciglio{q_}']; ciuffi(k, D, gr, int(tot * .15), lambda q: np.ones(len(q)), .0066, .34, .00014)
    A = np.array(A); o = L.Pezzo(A, F, np.array(uv), np.zeros(len(F)), 'nero', 'vis_peli'); _, i = from_.query(np.array(rad_)); o.W = {n: w[i] for n, w in p.W.items()}; o.angolo = 10; o.foglio = 'V'; o.ombra = False; return o
def costruisci(dipingi=True):
    m = FO.costruisci(); Fq = m['F'][m['tieni']]; m['UVo'] = m['UV'][m['tieni']]; col = m['collo'][m['tieni']]; V = m['V']; ce = np.abs(V[:, 0]) < .012; cand = np.unique(Fq); cand = cand[(np.abs(V[cand, 0]) < .012) & (V[cand, 2] > 1.67) & (V[cand, 2] < 1.70)]; m['naso'] = V[cand[V[cand, 1].argmin()]]; m['dentro'] = m['dentro'] if 'dentro' in m else np.zeros(len(V)); print('  punta del naso', m['naso'].round(4)); m['bocca_z'] = 1.6575
    UVq = impagina(m['UVo'], col); u, inv = np.unique(Fq, return_inverse=True); p = L.Pezzo(V[u], inv.reshape(Fq.shape), UVq.reshape(-1, 2), np.zeros(len(Fq)), 'pelle', 'vis_pelle'); p.W = {k: w[u] for k, w in m['W'].items() if w[u].max() > 1e-4}; p.angolo = 180; p.foglio = 'V'
    occhi = OC.costruisci(m, TESS['occhi']); tk = list(TESS['tinte']); pz = [p] + occhi + [x for S in 'SD' for x in OC.ciglia(m, S, (tk[0], tk[2]))]; e = [(o.V, np.array([f[:3] for f in o.F] + [(f[0], f[2], f[3]) for f in o.F if len(f) == 4])) for o in occhi]
    th, z = np.meshgrid(np.linspace(rad(60), rad(300), 40), np.linspace(1.64, 1.90, 8)); th2, z2 = np.meshgrid(np.linspace(-rad(60), rad(60), 24), np.linspace(1.770, 1.90, 5))
    for t_, z_ in ((th, z), (th2, z2)): G = M.punto_elmo(t_, z_).reshape(-1, 3); a, b = t_.shape; k = np.arange(a * b).reshape(a, b); e.append((G, np.concatenate([np.stack([k[:-1, :-1], k[:-1, 1:], k[1:, 1:]], -1).reshape(-1, 3), np.stack([k[:-1, :-1], k[1:, 1:], k[1:, :-1]], -1).reshape(-1, 3)])))
    if dipingi: tx, dati = PE.dipingi(m, UVq, Fq, TESS, VIA, extra=e)
    else: tx = {k: f'{VIA}_{k}.png' for k in ('colore', 'orm', 'normale')}
    if dipingi: pz.append(peli_veri(p, dati))
    for q in pz: q.pronto = tx
    return pz, m
if __name__ == '__main__':
    pz, m = costruisci(); print('chiusura palpebre (gradi, x positivo):', ossa(m)); print({p.nome: p.tri() for p in pz}, sum(p.tri() for p in pz), 'triangoli'); IO.salva('viso', pz)
