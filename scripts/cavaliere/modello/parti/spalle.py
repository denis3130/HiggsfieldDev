# spalle.py: lo spallaccio sinistro grande da campo (coppa a doppia curvatura con le due ali che sale nel guardacollo, UNA lamiera sola foderata di cuoio; cinghia, fibbia e perno alla bretella; tre lame) e quello destro piu' piccolo (coppa, tre lame, rotella).
# La forma della coppa sinistra sta in spalle_forma.py (funzione unica: pianta e quota del ciglio in CIGLIO e ONDA, altezza in VAR['campo']); qui i dettagli (Tela), la minuteria, le lame e il montaggio.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2, lamiera as L, tela, ferramenta as FE, misure as M, dipingi as D, spalle_forma as SF
from lamiera import rad, liscio, campana, spigolo, curva, nz
from scipy.spatial import cKDTree
from scipy.interpolate import LinearNDInterpolator
gr = lambda u, v: np.meshgrid(u, v); mor = lambda a, b, t: a + (b - a) * t
# ------------------------------------------------------------------ attrezzi
class Mappa:
    """tela + posizione 3D (a riposo) di ogni suo punto: si disegna ragionando nello spazio, non nello sviluppo"""
    def __init__(s, pz, isola=0, passo=.0005):
        from vedi import _raster, triangoli
        s.T = tela.Tela(pz, isola, passo); T, A, f = triangoli(pz); k = pz.isola[f] == isola; T, A = T[k], A[k]; U = pz.UV[A]; S = np.stack([(U[..., 0] - s.T.x0) / passo, (U[..., 1] - s.T.y0) / passo], -1); W, H = s.T.w, s.T.h; zb = np.zeros((H, W)); ti = np.full((H, W), -1, np.int32); b0, b1 = np.zeros((H, W)), np.zeros((H, W)); _raster(S.astype(float), np.ones((len(S), 3)), W, H, zb, ti, b0, b1); s.m = ti >= 0; s.P = np.full((H, W, 3), 9., np.float32); t = ti[s.m]; B = np.stack([b0[s.m], b1[s.m], 1 - b0[s.m] - b1[s.m]], 1); s.B, s.t, s.Tr = B, t, T; s.P[s.m] = np.einsum('ij,ijk->ik', B, pz.V[T][t]); s.k = cKDTree(s.P[s.m][::3]); s.xy = np.stack([s.T.X[s.m], s.T.Y[s.m]], 1)[::3]
    def f(s, fun, vuoto=0.): o = np.full(s.m.shape, vuoto, np.float32); o[s.m] = fun(s.P[s.m].astype(float)); return o
    def campo(s, val): o = np.zeros(s.m.shape, np.float32); o[s.m] = (val[s.Tr][s.t] * s.B).sum(1); return o          # valore per vertice -> tela
    def uv(s, p): d, i = s.k.query(np.atleast_2d(p)); return s.xy[i]
    def rib(s, p, r=.0036, h=.0016, mat=None): [s.T.ribattino(x, y, r, h, mat) for x, y in s.uv(p)]; return s
    def linea(s, p, larg=.0016, prof=-.0007, **k): s.T.linea(s.uv(p), larg, prof, **k); return s
def _me(mp, x): o = np.zeros(mp.m.shape, np.float32); o[mp.m] = x; return o
def _campi(p, G, val):
    """valori della griglia (nv,nu) portati su tutti i vertici del pezzo: orlo e interno prendono quello del vertice di griglia piu' vicino"""
    i = cKDTree(G.reshape(-1, 3)).query(p.V)[1]; return [np.asarray(v, float).reshape(-1)[i] for v in val]
def _fitta(Q, n=12):
    """spezzata -> curva liscia (nello sviluppo)"""
    from scipy.interpolate import CubicSpline
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; return CubicSpline(l, Q, axis=0)(np.linspace(0, l[-1], len(Q) * n))
def _dal_bordo(T, bordi, contorno, massimo=.08):
    """distanza vera (metri, nello sviluppo) dai bordi dati, solo dentro il contorno; sull'orlo arrotolato vale 0"""
    return T.distanza_linea(np.concatenate(bordi), False, massimo) * (T.dentro(contorno, 0) > .5)
def _solco(d, c, larg, prof): return prof * np.sqrt(np.clip(1 - ((d - c) / (larg / 2)) ** 2, 0, 1))
def _nastro(d, a, b, dolce=.0004): return np.clip((d - a) / dolce + .5, 0, 1) * np.clip((b - d) / dolce + .5, 0, 1)
B = M.BR
def ovale(h, a, b): return ((np.abs(np.cos(h)) / a) ** 2.2 + (np.abs(np.sin(h)) / b) ** 2.2) ** (-1 / 2.2)
_fuoriB = lambda P: B.A + B.a * ((P - B.A) @ B.a)[..., None]
def lama_sp(t0, t1, a0, b0, a1, b1, nome, orlo=0, tip=.012, ang=118, nerv=.0036, nv=4, mat='acciaio', bombo=.0030):
    """una lama: da t0 a t1 sull'asse del braccio, ovale da (a0,b0) a (a1,b1); punta a fiamma, costola che continua quella di sopra"""
    q = np.r_[24, 14, 8.5, 4.2]; q = np.r_[ang, ang * .80, ang * .60, ang * .40, q]; v = np.linspace(0, 1, nv if orlo else 3); H, V = gr(rad(np.r_[-q, 0, q[::-1]]), v); pun = tip * np.exp(-(np.abs(H) / rad(15)) ** 1.35); alza = .010 * liscio(np.abs(H), rad(70), rad(ang)); t = mor(t0, t1, V) + pun * V + alza * (1 - V) * 0 - alza * V * .9; r = mor(ovale(H, a0, b0), ovale(H, a1, b1), V) + bombo * np.sin(np.pi * V ** .8) + nerv * np.exp(-(np.abs(H) / rad(5.0)) ** 1.5) - .0014 * np.exp(-((np.abs(H) - rad(13)) / rad(5)) ** 2); P = B.punto(H, t, r); p = L.piastra(P, sp=.0018, orlo=dict(su=orlo), seg=3, interno=.3, fuori=_fuoriB, mat=mat, nome=nome); return p
def dett_lama(p, ultimo=False):
    mp = Mappa(p); T = mp.T; x1 = np.abs(p.metri[..., 0]).max(); yb = p.metri[-1][:, 1]; xb = p.metri[-1][:, 0]
    if not ultimo: T.linea(np.stack([xb, yb - .0042], 1), .0013, -.0006)                             # filetto parallelo al bordo
    for s in (-1, 1): x = s * (x1 - .013); y = np.interp(x, xb, yb) - .010; T.linea([(x, y - .009), (x, y + .004)], .0046, -.0012); T.ribattino(x, y, .0036, .0018, mat='ottone'); x = s * x1 * .52; T.ribattino(x, np.interp(x, xb, yb) - .0095, .0030, .0015)
    return T
def dett_coppa(p):
    T = tela.Tela(p); M_ = p.metri; from scipy.interpolate import interp1d; giu = lambda d: np.stack([M_[-1][:, 0] * (1 - d / .2), M_[-1][:, 1] - d], 1); u = lambda q: interp1d(np.arange(len(q)), q, axis=0, kind='quadratic')(np.linspace(0, len(q) - 1, 90)); T.linea(u(giu(.0095)), .0018, -.0008); T.linea(u(giu(.0125)), .0034, .0011); T.linea(u(giu(.0155)), .0014, -.0006); X = M_[-1][:, 0]; Y = M_[-1][:, 1]
    for x in (-.8, -.45, -.18, .18, .45, .8): q = x * X.max(); T.ribattino(q, np.interp(q, X, Y) - .0050, .0030, .0015)
    y0, y1 = M_[2, 9, 1], M_[-1, 9, 1]
    for k in (-1, 1): T.linea([(k * .016, y0), (k * .019, .5 * (y0 + y1)), (k * .024, y1 - .026)], .0040, -.0011); T.linea([(k * .022, y0 + .01), (k * .026, .5 * (y0 + y1)), (k * .032, y1 - .026)], .0014, -.0006)
def _rin(h): return np.interp(np.degrees(h), [90, 135, 180, 225, 270], [.0735, .0665, .0700, .0805, .0755])
def cinghia_bicipite(t, th0, th1, r0, rin, larg, nome, osso, fa=.17):
    """dalla lama, sotto il braccio, all'altro capo della lama"""
    h = rad(np.linspace(th0, th1, 26)); rin = _rin(h); q = (np.linspace(0, 1, 26)); r = np.maximum(r0 * (1 - liscio(np.minimum(q, 1 - q), 0, .30)) + rin * liscio(np.minimum(q, 1 - q), 0, .30), rin); P = B.punto(h, np.full(26, t), r); N = nz(P - _fuoriB(P)); z = FE.cinghia(P, N, larg, .0028, fibbia_a=None, nome=nome, punti=True); z = z if isinstance(z, list) else [z]; i = int(fa * 25); z.append(fibbia(P[i] + N[i] * .0026, N[i], P[i + 1] - P[i], larg, nome + '_fibbia')); u = np.linspace(0, 1, 6); j = np.clip(i - 1 + u * 7, 0, 25); at = lambda X: np.stack([np.interp(j, np.arange(26), X[:, k]) for k in range(3)], 1); z.append(L.nastro(at(P) + nz(at(N)) * (.0034 + .0014 * np.sin(u * 5))[:, None], nz(at(N)), larg * .95 * np.clip((1.05 - u) / .2, .12, 1) ** .55, .0024, 'cuoio', nome + '_coda')); return [x.osso(osso) for x in z]
def fibbia(C, N, T, larg, nome, r=.0018):
    N = nz(N); T = nz(T - N * (T @ N)); S_ = np.cross(T, N); w, h = larg / 2 + .0042, larg * .44; a = np.linspace(0, 2 * np.pi, 12, endpoint=False) + .26; x, y = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .6 * w, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .6 * h; t = L.tubo(C + S_ * x[:, None] + T * y[:, None] + N * (r + .0016 * (1 - (x / w) ** 2))[:, None], r, 5, chiuso=True, mat='ottone', su=N); ar = L.tubo(C + T * np.array([-.9, 0, 1.12])[:, None] * h + N * np.array([.0026, .0046, .0036])[:, None], np.array([.0014, .0013, .0008]), 4, mat='ottone', su=N); return L.unisci([t, ar], nome)
# ------------------------------------------------------------------ spallaccio sinistro: i dettagli
def _consuma(mp, quanto, seme, freq=62):
    """dove l'ottone e' rimasto (1) e dove e' consumato fino all'acciaio (0)"""
    n = mp.f(lambda P: D.rumore(P, freq, 4, seme), 1.) + .25 * (mp.f(lambda P: D.rumore(P, 260, 2, seme + 1), 1.) - .5); return np.clip((quanto - n) / .05 + .5, 0, 1)
def dett_coppa_sx(p, P, g):
    """ventaglio di scanalature dall'orlo fin sul colletto, filetto e fascia d'ottone lungo tutto il contorno, ribattini, costola filettata, tagli da colpi parati"""
    mp = Mappa(p, 0, .0005); T = mp.T; M_ = p.metri; SE = np.tile(g['se'], (P.shape[0], 1)); ds, fa, xl = (mp.campo(v) for v in _campi(p, P, [g['Ds'], np.tile(g['fase'], (P.shape[0], 1)), g['xl']])); f = np.abs(fa); giro = np.concatenate([M_[0], M_[1:, -1], M_[-1, -2::-1], M_[-2:0:-1, 0]]); d1 = _dal_bordo(T, [M_[::-1, 0], M_[0, 1:], M_[1:, -1]], giro); d2 = _dal_bordo(T, [M_[-1]], giro); d = np.where(d1 > 0, np.minimum(d1, d2 + SCARTO * liscio(f, 4.95, 3.4)), 0)      # sul ciglio del colletto la fascia corre piu' vicina al bordo
    # ventaglio: tre raggi per ala, sottili e vivi, ognuno fra due filetti incisi; nascono sul colletto, si allargano verso l'orlo e finiscono a punta prima della fascia
    viva = liscio(d, .0230, .055) * mp.m
    for c in (1.0, 2.5, 4.0): u = np.abs(f - c); T.alza(viva * (.0027 * np.clip(1 - u / .52, 0, 1) ** 2.0 + _solco(u, .50, .070, -.0003)))
    # orlo: solco, fascia d'ottone consumata, solco, filetto tondo
    T.alza(mp.m * (_solco(d, .0118, .0017, -.0008) + _solco(d, .0192, .0015, -.0007) + .0007 * _nastro(d, .0126, .0184))); ott = _nastro(d, .0127, .0183) * _consuma(mp, .60 - .10 * liscio(mp.f(lambda P_: P_[:, 0]), .325, .375), 41); T.maschera('ottone', ott * mp.m)
    # costola: due filetti incisi ai lati, che muoiono verso il collo
    ax = np.abs(xl); T.alza(mp.m * (_solco(ax, .0205, .0016, -.0006) + _solco(ax, .0238, .0012, -.0004)) * liscio(d, .021, .027) * liscio(ds, .128, .100))
    uv = LinearNDInterpolator(np.c_[SE.ravel(), g['Ds'].ravel() * 3], p.metri.reshape(-1, 2)); pt = lambda s, q: uv(np.c_[np.atleast_1d(s), np.atleast_1d(q) * 3])
    a, b = g['se'][0], g['se'][-1]; tut = [s for s in np.r_[-np.arange(.042, -a - .012, .047)[::-1], np.arange(.042, b - .012, .047)]]
    for i, (x, y) in enumerate(pt(tut, np.full(len(tut), .0062))): T.ribattino(x, y, .0031, .0017)
    for s, q in ((-.0062, .055), (-.0062, .100), (.0062, .060), (.0062, .105)): x, y = pt(a - s if s < 0 else b - s, q)[0]; T.ribattino(x, y, .0031, .0017) if np.isfinite(x) else None
    # colpi parati: due tagli lunghi e sottili, a fuso, sull'esterno
    for s0, q0, s1, q1, lg, pf in ((.030, .138, .074, .078, .0019, .0011), (-.056, .118, -.034, .076, .0015, .0008)):
        e = pt([s0, s1], [q0, q1]); t_ = np.linspace(0, 1, 15)[:, None]
        if np.isfinite(e).all(): q = e[0] + (e[1] - e[0]) * t_; m_ = nz(np.array([-(e[1] - e[0])[1], (e[1] - e[0])[0]])); q = q + m_ * .0014 * np.sin(np.pi * t_); n_ = m_ * (lg / 2 * np.sin(np.pi * np.clip(t_, .02, .98)) ** .7); T.rilievo(T.dentro(np.concatenate([q - n_, (q + n_)[::-1]]), .0002), -pf, .0003)
    # ruggine bruna solo sotto la fascia dell'orlo
    r = mp.f(lambda P_: D.rumore(P_, 85, 4, 57)); T.maschera('ruggine', mp.m * np.clip((r - .60) / .10, 0, 1) * .55 * np.maximum(_nastro(d, .0195, .0245, .004), .7 * _nastro(d, .0092, .0124, .002))); return mp
SCARTO = .0050
# ------------------------------------------------------------------ minuteria: dietro, vicino al collo, la cinghia che viene dalla bretella passa sul bordo della coppa e si infila nel perno; fibbia a meta'
def minuteria_sx(co):
    from raggi import Raggi
    T = np.concatenate([np.array(f)[None, [0, 1, 2]] if len(f) == 3 else np.array([[f[0], f[1], f[2]], [f[0], f[2], f[3]]]) for f in co.F]); R = Raggi(co.V, T); su_y = lambda x, z: .30 - float(R.distanza(np.array([[x, .30, z]]), np.array([[0, -1., 0]]), 1.)[0]); o = []; XZ = [(.1655, 1.4990), (.1560, 1.4975), (.1470, 1.4960), (.1380, 1.4945), (.1290, 1.4930)]
    C = np.array([[x, su_y(x, z) + .0022, z] for x, z in XZ]); b_ = max(su_y(x, 1.4915) for x in np.arange(.112, .128, .001) if np.isfinite(su_y(x, 1.4915))); C = np.concatenate([C, [[.1195, b_ + .0030, 1.4915], [.1090, .0985, 1.4895], [.1000, .0935, 1.4880]]]); u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; C = np.stack([np.interp(np.linspace(0, u[-1], 12), u, C[:, k]) for k in range(3)], 1); t = nz(np.gradient(C, axis=0)); N = nz(np.cross(t, np.array([0, 0, 1.]))); N = N * np.sign(N[:, 1:2]); st = L.nastro(C, N, .0165, .0026, 'cuoio', 'spa_cinghia_bretella'); w = liscio(st.V[:, 0], .104, .121); st.pesi(LeftSpallaccio=w, Spine=1 - w); o.append(st)
    q = C[1] + N[1] * .0024; n = N[1]; o.append(L.unisci([FE.borchia(q, n, .0052, .0034, 'ottone', 'x', 8), L.tubo(np.array([q + n * .0046 + np.array([0, 0, .0092]), q + n * .0052, q + n * .0046 - np.array([0, 0, .0092])]), .0012, 4, mat='acciaio_scuro', su=n)], 'spa_perno').osso('LeftSpallaccio')); i = 5; fb = fibbia(C[i] + N[i] * .0026, N[i], C[i] - C[i + 1], .0165, 'spa_fibbia_bretella'); o.append(fb.osso('LeftSpallaccio')); return o
def rotella():
    """disco che copre l'ascella destra, appeso alla bretella"""
    h = rad(-47); c = M.punto_busto(h, 1.392, .024); n = nz(np.array([np.sin(h), -np.cos(h), .10])); R = .0525; pr = [(R - .004, -.0030), (R + .0012, -.0012), (R + .0014, .0016), (R - .0022, .0032), (R - .0062, .0012), (R * .60, .0085), (.0125, .0128), (.0118, .0165), (.0070, .0200), (0, .0212)]; d = L.tornio(pr, 18, (c, n), 'acciaio', 'spa_rotella'); d.angolo = 50; m = Mappa(d, 0, .0004); u = nz(np.array([0, 0, 1.]) - n * n[2]); e = np.cross(n, u); r_ = m.f(lambda P: np.linalg.norm((P - c) - ((P - c) @ n)[:, None] * n, axis=1)); a_ = m.f(lambda P: np.arctan2((P - c) @ e, (P - c) @ u)); m.T.alza(.0010 * np.cos(a_ * 11) * np.clip((r_ - .015) / .012, 0, 1) * np.clip((.046 - r_) / .008, 0, 1)); m.T.maschera('ottone', np.clip((.0130 - r_) / .0006, 0, 1) * m.m); d.osso('Spine'); a = c + u * (R - .012) - n * .001; b = np.array([-.106, M.punto_busto(rad(-41), 1.478, .012)[1], 1.482]); t = np.linspace(0, 1, 6)[:, None]; C = a + (b - a) * t + np.array([-.1, -.6, .3]) * (.008 * np.sin(np.pi * t)); l = L.nastro(C, np.tile(nz(np.array([-.45, -.85, .25])), (6, 1)), .014, .0026, 'cuoio', 'spa_rotella_laccio').osso('Spine'); return [d, l]
def fodera(p):
    """il rovescio della coppa si vede quando alza il braccio: fodera di cuoio al posto del ferro nero, con la fascia cucita vicino all'orlo"""
    p.mat = p.mat.copy(); p.mat[p.tipo == 2] = 'cuoio_chiaro'; T = tela.Tela(p, 1, passo=.0010); ini = np.cumsum([0] + [len(f) for f in p.F]); m = np.zeros(T.H.shape, np.uint8)
    for i in np.where(p.isola == 1)[0]: cv2.fillPoly(m, [np.round(T.px(p.UV[ini[i]:ini[i + 1]])).astype(np.int32)], 1)
    d = cv2.distanceTransform(m, cv2.DIST_L2, 5) * T.passo; T.colore((.46, .33, .22), .62 * np.ones_like(T.H)); T.alza(.0006 * liscio(d, .0135, .0125) - .0004 * np.exp(-((d - .0132) / .0010) ** 2)); T.colore((.20, .13, .085), .55 * np.exp(-((d - .0134) / .0012) ** 2) + .35 * liscio(d, .004, 0))
def sinistra(var='campo'):
    P, g = SF.unica(var); cup = g['cup']; c = SF.piastra_uv(P, sp=.0020, orlo=dict(giu=.0044, sx=.0040, dx=.0040, su=.0031), seg=3, interno=1, fuori=cup.C, nome='spa_coppa_sx').osso('LeftSpallaccio'); c.densita = 1.12; c.densita_interno = .55; dett_coppa_sx(c, P, g); fodera(c); pz = [c]
    q = [(.074, .134, .1020, .0850, .0985, .0820), (.112, .167, .0965, .0800, .0915, .0765), (.146, .197, .0895, .0745, .0835, .0705)]
    for i, (t0, t1, a0, b0, a1, b1) in enumerate(q): l = lama_sp(t0, t1, a0, b0, a1, b1, f'spa_lama{i + 1}', orlo=.0032 if i == 2 else 0).osso(f'LeftLama{i + 1}'); dett_lama(l, i == 2); pz.append(l)
    return pz + cinghia_bicipite(.149, 112, 248, .0745, .0690, .020, 'spa_cinghia_braccio', 'LeftLama3') + minuteria_sx(c)
def destra():
    pz = []; q = np.r_[122, 98, 74, 52, 34, 22, 13, 8, 4]; th = rad(np.r_[-np.r_[115, 94, 72, 51, q[4:]], 0, q[::-1]]); H, V = gr(th, np.r_[0, .07, .20, .36, .54, .72, .88, 1.0]); t = mor(mor(-.074, -.022, liscio(np.abs(H), rad(12), rad(88))), .056, V) + .013 * np.exp(-(np.abs(H) / rad(15)) ** 1.35) * liscio(V, .5, 1) + .012 * liscio(H, rad(60), rad(110)) * liscio(V, .6, 1); f = np.sqrt(np.clip(1 - (np.clip(.036 - t, 0, 1) / .134) ** 2.2, 0, 1)); r = ovale(H, .0905, .083) * f + .0025 - .007 * np.exp(-(V / .16) ** 1.5) + .0055 * np.exp(-(np.abs(H) / rad(6)) ** 1.3) * liscio(V, .02, .4) - .002 * np.exp(-((np.abs(H) - rad(15)) / rad(6)) ** 2) * liscio(V, .05, .5) + .002 * liscio(V, .85, 1)
    c = L.piastra(B.punto(H, t, r), sp=.0018, orlo=dict(su=.0034), seg=3, interno=.3, fuori=_fuoriB, nome='c').osso('LeftSpallaccio'); c.densita = 1.1; dett_coppa(c); pz.append(L.specchia(c, 'spa_coppa'))
    q = [(.030, .084, .0905, .0805, .0885, .0795), (.066, .116, .0865, .0775, .0830, .0750), (.098, .146, .0810, .0730, .0765, .0700)]
    for i, (t0, t1, a0, b0, a1, b1) in enumerate(q): l = lama_sp(t0, t1, a0, b0, a1, b1, 'l', orlo=.0030 if i == 2 else 0, ang=120).osso(f'LeftLama{i + 1}'); dett_lama(l, i == 2); pz.append(L.specchia(l, f'spa_lama{i + 1}_dx'))
    for x in cinghia_bicipite(.128, 114, 246, .0745, .0690, .020, 'k', 'LeftLama3'): pz.append(L.specchia(x, x.nome.replace('k', 'spa_cinghia_braccio_dx', 1)))
    return pz + rotella()
def costruisci(): return sinistra() + destra()
if __name__ == '__main__':
    import time, parti_io as IO; t0 = time.time(); pz = costruisci(); print({p.nome: p.tri() for p in pz}, sum(p.tri() for p in pz), 'triangoli', round(time.time() - t0, 1), 's'); IO.salva('spalle', pz)
