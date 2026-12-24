# spalle_forma.py: la forma dello spallaccio sinistro grande (coppa a doppia curvatura con le due ali + guardacollo). Tutto a riposo, spazio Blender (sinistra +x, davanti -y, su z).
# La cupola è una superficie sola e liscia che passa per punti scelti a mano; sopra ci si disegna il contorno, e le colonne della griglia scendono a ventaglio dal collo all'orlo: costola e scanalature cadono sempre su una colonna.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np, lamiera as L
from lamiera import nz, liscio, rad
from scipy.interpolate import RBFInterpolator, PchipInterpolator, CubicSpline
from scipy.ndimage import map_coordinates
CEN = np.array([.232, -.005, 1.455])
# punti della cupola: colmo (dal collo alla punta), poi davanti e dietro per fasce dal collo in fuori
COLMO = [(.112, .000, 1.601), (.131, -.005, 1.601), (.160, -.008, 1.601), (.200, -.010, 1.598), (.240, -.012, 1.589), (.280, -.014, 1.573), (.315, -.016, 1.551), (.343, -.018, 1.523), (.363, -.020, 1.491), (.374, -.020, 1.455)]
DAVANTI = [(.134, -.050, 1.592), (.140, -.092, 1.570), (.134, -.128, 1.538), (.126, -.150, 1.505), (.121, -.162, 1.470), (.124, -.165, 1.440), (.160, -.052, 1.591), (.160, -.100, 1.567), (.158, -.135, 1.535), (.155, -.155, 1.495), (.155, -.161, 1.455), (.160, -.158, 1.420), (.200, -.055, 1.587), (.200, -.105, 1.559), (.200, -.137, 1.524), (.198, -.152, 1.485), (.198, -.154, 1.445), (.200, -.150, 1.415),
           (.245, -.055, 1.577), (.245, -.103, 1.550), (.246, -.131, 1.516), (.247, -.143, 1.478), (.248, -.143, 1.440), (.290, -.052, 1.558), (.294, -.094, 1.533), (.299, -.117, 1.497), (.302, -.122, 1.455), (.328, -.047, 1.531), (.338, -.077, 1.500), (.345, -.087, 1.455)]
DIETRO = [(.112, .040, 1.597), (.113, .068, 1.586), (.119, .085, 1.560), (.131, .040, 1.595), (.131, .072, 1.576), (.126, .096, 1.533), (.127, .102, 1.500), (.129, .100, 1.465), (.135, .096, 1.435), (.160, .045, 1.591), (.160, .082, 1.562), (.160, .105, 1.528), (.162, .114, 1.490), (.164, .112, 1.455), (.168, .108, 1.420), (.200, .045, 1.586), (.200, .086, 1.554), (.202, .112, 1.518), (.203, .123, 1.480), (.204, .121, 1.445), (.205, .116, 1.415), (.245, .040, 1.576), (.246, .082, 1.547), (.247, .111, 1.511), (.248, .124, 1.476), (.249, .123, 1.440), (.290, .032, 1.558), (.294, .068, 1.531), (.299, .094, 1.496), (.302, .106, 1.455), (.330, .018, 1.534), (.339, .047, 1.504), (.345, .066, 1.455)]
class Cupola:
    """raggio dal centro in ogni direzione, liscio, che passa (quasi) per i punti dati"""
    def __init__(s, punti, C=CEN, morbido=3e-5): s.C = np.asarray(C, float); q = np.asarray(punti, float) - s.C; r = np.linalg.norm(q, axis=1); s.f = RBFInterpolator(q / r[:, None], r, kernel='thin_plate_spline', smoothing=morbido); s.err = np.abs(s.f(q / r[:, None]) - r)
    def rho(s, d): return s.f(d.reshape(-1, 3)).reshape(d.shape[:-1])
    def __call__(s, P): d = nz(np.asarray(P, float) - s.C); return s.C + d * s.rho(d)[..., None]
    def norm(s, P, e=.0015):
        """normale (in fuori) nel punto della cupola"""
        P = np.asarray(P, float); g = []
        for k in range(3): dv = np.zeros(3); dv[k] = e; F = lambda Q: np.linalg.norm(Q - s.C, axis=-1) - s.rho(nz(Q - s.C)); g.append((F(P + dv) - F(P - dv)) / (2 * e))
        return nz(np.stack(g, -1))
    def quota(s, x, y, z0=1.57, giri=40):
        """punto della cupola (parte alta) sopra (x, y)"""
        x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); P = np.stack([x, y, np.full(x.shape, z0)], -1)
        for _ in range(giri): d = P - s.C; r = np.linalg.norm(d, axis=-1); k = (s.rho(d / r[..., None]) - r) / np.maximum(d[..., 2] / r, .35); P[..., 2] += .8 * k
        return P
def _lung(P): return np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
class Curva3:
    """curva liscia per punti 3D, in metri dal punto `zero` (indice)"""
    def __init__(s, P, zero, sulla=None, n=600):
        P = np.asarray(P, float); l = _lung(P); cs = CubicSpline(l, P, axis=0); u = np.linspace(0, l[-1], n); Q = cs(u); Q = sulla(Q) if sulla else Q; l2 = _lung(Q); s.Q = Q; s.s = l2 - np.interp(l[zero], u, l2); s.a, s.b = s.s[0], s.s[-1]
    def __call__(s, t): t = np.asarray(t, float); return np.stack([np.interp(t, s.s, s.Q[:, k]) for k in range(3)], -1)
def colonne(n, lung, bordo=(.0115, .0215), centro=(.0052, .0115, .020, .0330)):
    """posizioni in metri dalla mezzeria per un lato: centro (costola), 2n colonne (cavo, cresta, cavo... delle n scanalature), fascia dell'orlo"""
    c = np.array(centro); a, b = c[-1], lung - bordo[1]; m = np.linspace(a, b, 2 * n + 1)[1:-1]; return np.r_[c, m, lung - bordo[1], lung - bordo[0], lung]
def svolgi(P, giri=60):
    """sviluppo in piano della griglia P (nv,nu,3) il meno deformato possibile (ARAP), in metri. x cresce con le colonne, y con le righe"""
    from scipy.sparse import coo_matrix; from scipy.sparse.linalg import splu
    nv, nu = P.shape[:2]; Lb, Lt = _lung(P[0])[-1], _lung(P[-1])[-1]; H = np.linalg.norm(np.diff(P, axis=0), axis=2).sum(0).mean(); k = max(Lb - Lt, .02); Ra = H * Lt / k; h = np.concatenate([np.zeros((1, nu)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)], 0); h = h / h[-1:] * H; q = np.array([_lung(P[i]) / _lung(P[i])[-1] - .5 for i in range(nv)]) * Lt / Ra; R = Ra + H - h; U = np.stack([R * np.sin(q), -R * np.cos(q)], -1).reshape(-1, 2); V = P.reshape(-1, 3); i = np.arange(nv * nu).reshape(nv, nu)
    T = np.concatenate([np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:]], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 3)]); X = np.zeros((len(T), 3, 2)); e1, e2 = V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]; l1 = np.linalg.norm(e1, axis=1); a = e1 / l1[:, None]; X[:, 1, 0] = l1; X[:, 2, 0] = (e2 * a).sum(1); X[:, 2, 1] = np.linalg.norm(np.cross(e1, e2), axis=1) / l1; n = nv * nu; I, J, W, D_ = [], [], [], []
    for k_ in range(3):
        a_, b_, c_ = X[:, k_], X[:, (k_ + 1) % 3], X[:, (k_ + 2) % 3]; u, v = a_ - c_, b_ - c_; w = np.clip((u * v).sum(1) / (np.abs(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]) + 1e-12), .05, 20) / 2; I.append(T[:, k_]); J.append(T[:, (k_ + 1) % 3]); W.append(w); D_.append(a_ - b_)
    I, J, W, D_ = np.concatenate(I), np.concatenate(J), np.concatenate(W), np.concatenate(D_); t = np.tile(np.arange(len(T)), 3); A = coo_matrix((np.r_[W, W, -W, -W], (np.r_[I, J, I, J], np.r_[I, J, J, I])), (n, n)).tolil(); A[0, 0] += 1e3; lu = splu(A.tocsc())
    for _ in range(giri):
        d = U[I] - U[J]; S = np.zeros((len(T), 2, 2)); np.add.at(S, t, W[:, None, None] * d[:, :, None] * D_[:, None, :]); c, s_ = S[:, 0, 0] + S[:, 1, 1], S[:, 1, 0] - S[:, 0, 1]; r = np.hypot(c, s_) + 1e-12; Ro = np.stack([np.stack([c / r, -s_ / r], -1), np.stack([s_ / r, c / r], -1)], 1); b = np.zeros((n, 2)); y = W[:, None] * np.einsum('tij,tj->ti', Ro[t], D_); np.add.at(b, I, y); np.add.at(b, J, -y); b[0] += 1e3 * U[0]; U = np.stack([lu.solve(b[:, 0]), lu.solve(b[:, 1])], 1)
    U = U.reshape(nv, nu, 2); m = nu // 2; d = U[-1, m] - U[0, m]; a = np.arctan2(d[0], d[1]); c, s_ = np.cos(a), np.sin(a); U = np.stack([U[..., 0] * c - U[..., 1] * s_, U[..., 0] * s_ + U[..., 1] * c], -1); return U - [U[0, m, 0], U[..., 1].min()]
def piastra_uv(P, **k):
    """L.piastra con lo sviluppo fatto da svolgi()"""
    U = svolgi(P); v, w = L.metri_griglia, L.normali_griglia; N = np.array(w(P)); i, j = N.shape[0] - 1, N.shape[1] - 1
    for a, b, da, db in ((0, 0, 1, 1), (0, j, 1, -1), (i, 0, -1, 1), (i, j, -1, -1)):      # negli angoli il contorno passa quasi dritto: la normale della cella e' indefinita, si prende dai vicini
        N[a, b + db] = nz(N[a + da, b + db] + N[a, b + 2 * db] + .5 * N[a + da, b + 2 * db]); N[a + da, b] = nz(N[a + da, b + db] + N[a + 2 * da, b] + .5 * N[a + 2 * da, b + db]); N[a, b] = nz(N[a + da, b + db] + N[a, b + db] + N[a + da, b])
    L.metri_griglia = lambda *_a, **_k: U; L.normali_griglia = lambda *_a, **_k: N.copy()
    try: p = L.piastra(P, **k)
    finally: L.metri_griglia, L.normali_griglia = v, w
    return p
# ------------------------------------------------------------------ varianti di massima
VAR = dict(
    sobria=dict(alto=.045, piega=.001, picco=.10, festoni=.0, punta=.013, nf=5, davanti=.014, dietro=.012, giro=.010),
    campo=dict(ciglio=.019, china=.90, alto=.060, piega=.0, picco=.40, festoni=.0, punta=.017, nf=5, davanti=-.004, dietro=0., giro=0.),
    gotica=dict(alto=.076, piega=.006, picco=1.0, festoni=.0060, punta=.024, nf=5, davanti=-.008, dietro=.0, giro=0.))
def contorno(cup, o):
    """orlo basso E e bordo del collo T, in metri dalla mezzeria (- davanti, + dietro)"""
    d, b = o['davanti'], o['dietro']; E = [(.124, -.163, 1.458 + d), (.138, -.163, 1.434 + d), (.168, -.158, 1.424 + d), (.205, -.151, 1.428 + d), (.254, -.141, 1.441 + d * .7), (.304, -.120, 1.454 + d * .4), (.344, -.083, 1.462), (.364, -.048, 1.464), (.3725, -.020, 1.464), (.365, .008, 1.464), (.346, .057, 1.462), (.306, .104, 1.4535 + b * .4), (.257, .122, 1.4385 + b * .7), (.210, .119, 1.427 + b), (.172, .111, 1.427 + b), (.147, .101, 1.437 + b), (.131, .099, 1.459 + b)]
    T = [(.146, -.094, 1.567), (.1445, -.052, 1.590), (.142, -.006, 1.599), (.1345, .036, 1.596), (.1205, .070, 1.582)]; return Curva3(E, 8, cup), Curva3(T, 2, cup)
def _ridistribuisci(P, cup, m, nf, al):
    """rimette le colonne di ogni riga a distanze vere: le due fasce accanto ai bordi laterali larghe 11.5 e 21.5 mm (misurate dal bordo), il resto in parti uguali"""
    from scipy.spatial import cKDTree
    O = P.copy(); fit = lambda Q: (lambda l: cup(CubicSpline(l, Q, axis=0)(np.linspace(0, l[-1], 500))))(_lung(Q))
    for lato in (-1, 1):
        ix = np.arange(m, -1, -1) if lato < 0 else np.arange(m, P.shape[1]); bordo = cKDTree(fit(P[:, ix[-1]]))
        for i in range(P.shape[0]):
            Q = fit(P[i, ix]); a = _lung(Q); de = np.maximum.accumulate(bordo.query(Q)[0][::-1])[::-1]; sc = mor(1., .85, al[i, ix[-1]]); dove = lambda w: np.interp(w, de[::-1] + np.arange(500) * 1e-9, a[::-1]); a1, a2 = dove(.0115 * sc), dove(.0215 * sc); c = np.interp(np.arange(5), np.arange(len(ix)), _lung(P[i, ix])); c4 = min(c[4], a2 * .30); c = c * c4 / c[4]; t = np.r_[c, np.linspace(c4, a2, 2 * nf + 1)[1:-1], a2, a1, a[-1]]; O[i, ix] = cup(np.stack([np.interp(t, a, Q[:, k]) for k in range(3)], -1))
    return O
def coppa(var='campo', nr=11):
    """griglia della coppa: riga 0 = orlo basso, ultima = bordo del collo; colonna 0 = ala davanti, ultima = ala dietro"""
    o = VAR[var] if isinstance(var, str) else var; cup = Cupola(COLMO + DAVANTI + DIETRO); E, T = contorno(cup, o); nf = o['nf']; cd, cb = colonne(nf, -E.a), colonne(nf, E.b); se = np.r_[-cd[::-1], 0, cb]; m = len(cd); st = []
    for lato, lu in ((cd, -T.a), (cb, T.b)): c = lato[:4] * np.array([1, .95, .90, .85]); q = np.linspace(c[-1], lu - .020, 2 * nf + 1); st.append(np.r_[c, q[1:-1], lu - .020, lu - .0108, lu])
    st = np.r_[-st[0][::-1], 0, st[1]]; x = np.abs(se); k = np.arange(len(se)) - m; ic = np.abs(k) - 4; fl = (ic >= 0) & (ic <= 2 * nf); cresta = fl & (ic % 2 == 1); Pe, Pt = E(se), T(st)
    giu = o['punta'] * np.exp(-np.abs(se / .024) ** 1.45) + o['festoni'] * np.where(cresta, 1., np.where(fl, -.2, 0.)) * liscio(x, .03, .07); de, dt = nz(Pe - cup.C), nz(Pt - cup.C); gi_ = np.array([0, 0, -1.]); de = nz(de + (gi_ - de * (de @ gi_)[:, None]) * (giu / np.linalg.norm(Pe - cup.C, axis=1))[:, None])
    t = np.linspace(0, 1, 121)[:, None, None]; a = np.arccos(np.clip((de * dt).sum(1), -1, 1))[None, :, None]; Dd = (np.sin((1 - t) * a) * de + np.sin(t * a) * dt) / np.sin(a); tr = t[..., 0]; pan = np.where(k < 0, .055, .010) * liscio(x, .5 * np.where(k < 0, -E.a, E.b), np.where(k < 0, -E.a, E.b)); Dd = Dd + (np.sin(np.pi * tr) * pan)[..., None] * np.array([-1., 0, 0]); Q = cup(cup.C + nz(Dd)); H = np.concatenate([np.zeros((1, len(se))), np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=2), 0)], 0); Lc = H[-1]
    fr = np.linspace(0, 1, nr - 2)[1:] ** 1.22; righe = [np.zeros(len(se)), np.full(len(se), .0115), np.full(len(se), .0215)] + [.0215 + (Lc - .0215) * f for f in fr]; Ds = np.stack(righe); P = np.stack([np.stack([np.interp(Ds[:, c], H[:, c], Q[:, c, j]) for j in range(3)], -1) for c in range(len(se))], 1); P = _ridistribuisci(P, cup, m, nf, Ds / Lc); N = cup.norm(P)
    xl = np.stack([_lung(P[i]) - _lung(P[i])[m] for i in range(len(P))]); al = Ds / Lc; g = dict(P0=P.copy(), N=N, k=k, m=m, fase=np.where(k < 0, -1, 1) * np.clip(ic, 0, 2 * nf) / 2., nf=nf, Ds=Ds, al=al, Lc=Lc, se=se, xl=xl, cup=cup, E=E, T=T, nr=nr, o=o)
    # costola mediana: cresta viva coi fianchi scavati, piu' alta verso la punta; muore sotto il guardacollo
    f = mor(1., .0, liscio(al, .24, .53)); h = f * (.0095 * np.exp(-np.abs(xl / .0088) ** 1.25) - .0028 * np.exp(-((np.abs(xl) - .0225) / .0085) ** 2))
    # l'orlo si apre appena in fuori e la fascia resta staccata dal campo da un gradino
    lat = np.where(k < 0, xl - xl[:, :1], xl[:, -1:] - xl); dl = np.minimum(Ds, lat); fl_ = np.where(lat < Ds, liscio(al, 1.0, .62), 1.); h = h + fl_ * (.0042 * liscio(dl, .0130, 0) - .0014 * np.exp(-((dl - .0190) / .0075) ** 2)); g['bordo'] = dl; g['lat'] = np.broadcast_to(lat, Ds.shape)
    ib, kb = 5, m + 7; g['bozza'] = (se[kb], Ds[ib, kb]); db = np.linalg.norm(P - P[ib, kb], axis=2); h = h - .0060 * np.exp(-(db / .024) ** 2) + .0010 * np.exp(-((db - .040) / .010) ** 2) * (db < .06)
    P = P + N * h[..., None]; g['h'] = h; return P, g
mor = lambda a, b, t: a + (b - a) * t
# il guardacollo: una seconda piastra a mezzaluna, ribadita sul terzo alto della coppa, che sale in un'onda larga verso il collo. Da dietro la base e' larga il doppio della cima: si legge come colletto, mai come un comignolo
BASSO = np.array([(.1680, -.1085), (.1960, -.1000), (.2240, -.0810), (.2460, -.0540), (.2580, -.0210), (.2585, .0120), (.2480, .0430), (.2270, .0680), (.1990, .0855), (.1680, .0945), (.1370, .0965)])
ALTO = np.array([(.1580, -.0980), (.1800, -.0820), (.1990, -.0580), (.2105, -.0300), (.2145, -.0020), (.2115, .0240), (.2010, .0470), (.1840, .0630), (.1630, .0715), (.1420, .0750), (.1235, .0755)])
ALTO2 = np.array([(.1560, -.0945), (.1755, -.0775), (.1905, -.0550), (.1995, -.0285), (.2025, -.0010), (.1995, .0245), (.1900, .0465), (.1750, .0620), (.1570, .0705), (.1390, .0745), (.1235, .0755)])
ALTO3 = np.array([(.1510, -.0930), (.1640, -.0740), (.1735, -.0520), (.1785, -.0270), (.1795, -.0010), (.1765, .0230), (.1690, .0430), (.1580, .0570), (.1450, .0660), (.1335, .0715), (.1230, .0750)])
ALTO4 = np.array([(.1480, -.0930), (.1570, -.0730), (.1635, -.0510), (.1670, -.0270), (.1675, -.0020), (.1650, .0205), (.1590, .0390), (.1505, .0530), (.1405, .0630), (.1310, .0700), (.1225, .0745)])
PIANTE = dict(larga=ALTO, china=ALTO2, ala=ALTO3, ala2=ALTO4)
CIMA = dict(  # profilo della cima lungo l'arco (0 davanti, 1 dietro), in multipli di «alto»; poi centro e altezza della punta
    orecchio=([0, .075, .15, .225, .30, .375, .45, .525, .60, .70, .80, .865, .915, .955, .985, 1.], [-.42, -.285, -.130, .010, .135, .245, .350, .460, .585, .765, .940, 1.03, 1.05, .98, .85, .68], .885, .10),
    onda=([0, .1, .2, .3, .4, .5, .6, .7, .8, .88, .94, 1.], [-.42, -.22, .02, .27, .50, .68, .80, .83, .73, .52, .30, .02], .69, .0),
    bassa=([0, .1, .2, .3, .4, .5, .6, .7, .8, .88, .94, 1.], [-.42, -.24, -.04, .16, .31, .42, .49, .52, .51, .45, .35, .16], .70, .0),
    giusta=([0, .1, .2, .3, .4, .5, .6, .7, .8, .88, .94, 1.], [-.42, -.22, .0, .22, .40, .52, .585, .595, .555, .47, .35, .13], .68, .0),
    gobba=([0, .1, .2, .3, .4, .5, .6, .7, .8, .88, .94, 1.], [-.42, -.22, .02, .26, .46, .60, .665, .650, .545, .385, .22, -.02], .62, .0),
    gobba2=([0, .1, .2, .3, .4, .5, .6, .7, .8, .88, .94, 1.], [-.42, -.20, .07, .35, .59, .76, .84, .82, .68, .47, .27, -.02], .62, .0),
    ala=([0, .1, .2, .3, .4, .5, .6, .7, .8, .88, .94, 1.], [-.42, -.20, .06, .30, .47, .57, .605, .60, .54, .43, .30, .08], .62, .0),
    cresta=([0, .1, .2, .3, .4, .5, .6, .7, .8, .88, .94, 1.], [-.42, -.24, -.05, .11, .22, .29, .32, .31, .24, .12, .0, -.16], .62, .0),
    dorso=([0, .1, .2, .3, .4, .5, .6, .7, .8, .88, .94, 1.], [-.42, -.16, .16, .42, .58, .67, .69, .64, .52, .36, .20, -.02], .58, .0))
def guardacollo(cup, o, nu=19):
    q_ = lambda C: (lambda K: Curva3(K, 0, None))(cup.quota(C[:, 0], C[:, 1])); Cb, Ca = q_(BASSO), q_(PIANTE[o.get('pianta', 'ala2')]); f = np.r_[np.linspace(0, .58, nu - 10), np.linspace(.58, .90, 7)[1:], .935, .962, .984, 1.0]; B, K = cup(Cb(f * Cb.b)), Ca(f * Ca.b); nb = cup.norm(B); B = B + nb * .0019; t = nz(np.gradient(K, f, axis=0)); su = np.array([0, 0, 1.]); fo = nz(np.cross(t, su) * [1, 1, 0]); fo = fo * np.sign((fo * (K - [.06, -.03, 0])).sum(1, keepdims=True)); H = o['alto']; zc = 1.6015
    # cima: quota assoluta. Sale a S dal davanti, piena di fianco, colmo dietro la spalla, resta alta fin dietro il collo, poi angolo raccordato
    ci = CIMA[o.get('cima', 'ala')]; cima = PchipInterpolator(ci[0], ci[1])(f); punta = np.exp(-np.abs((f - ci[2]) / .060) ** 1.25) * ci[3]; zt = np.maximum(zc + H * (cima + o['picco'] * punta), K[:, 2] + .0050); A = zt - K[:, 2]; q = np.clip(A / .034, 0, 1.)[:, None]
    Al = np.c_[K[:, :2], zt] + fo * o['piega'] * q; D = Al - B; T0 = nz(D - nb * (D * nb).sum(1, keepdims=True)); Lu = np.linalg.norm(D, axis=1, keepdims=True); T3 = nz(mor(T0, nz(su - fo * o.get('china', .50)), .15 + .85 * q)); p1 = B + T0 * Lu * .40; p2 = Al - T3 * Lu * mor(.33, .52, q); v = np.array([0, .16, .34, .53, .72, .88, 1.])[:, None, None]
    G = (1 - v) ** 3 * B + 3 * v * (1 - v) ** 2 * p1 + 3 * v ** 2 * (1 - v) * p2 + v ** 3 * Al; r = np.linalg.norm(G - cup.C, axis=-1); fuori = cup.rho(nz(G - cup.C)) + .0019; G = cup.C + nz(G - cup.C) * np.maximum(r, fuori)[..., None]; return G, dict(f=f, A=A, K=K, fo=fo, n=nb)
# ---- una lamiera sola: la coppa sale sulla cupola fino alla base del colletto (COLLO) e da li' prosegue, nella stessa griglia, in un'onda che si alza verso il collo (CIGLIO). Nessun doppio strato
COLLO = np.array([(.1275, -.1190), (.1480, -.1165), (.1710, -.1105), (.1960, -.0995), (.2230, -.0805), (.2440, -.0540), (.2550, -.0210), (.2555, .0120), (.2455, .0425), (.2250, .0670), (.1980, .0845), (.1680, .0945), (.1400, .0962), (.1222, .0905)])
CIGLIO = np.array([(.1460, -.0940), (.1610, -.0770), (.1700, -.0535), (.1742, -.0290), (.1735, -.0070), (.1680, .0115), (.1585, .0265), (.1470, .0390), (.1360, .0500), (.1270, .0610), (.1215, .0708)])
ONDA = ([0, .1, .2, .3, .4, .5, .6, .7, .8, .88, .94, 1.], [None, -.52, -.10, .36, .74, .95, 1.0, 1.0, .96, .78, .40, None])      # quota del ciglio sopra 1.6015, in parti di «alto»
BOZZA = np.array([.2905, .0905, 1.5090])
def unica(var='campo', righe=6, onda=(.19, .39, .59, .80, 1.)):
    """griglia unica: riga 0 = orlo basso, ultima = ciglio del colletto; colonna 0 = ala davanti, ultima = ala dietro"""
    o = VAR[var] if isinstance(var, str) else var; cup = Cupola(COLMO + DAVANTI + DIETRO); E, _ = contorno(cup, o); nf = o['nf']; alto = o.get('ciglio', .030); co = o.get('collo', COLLO); ci = o.get('pianta_ciglio', CIGLIO)
    q_ = cup.quota(co[:, 0], co[:, 1]); K = CubicSpline(_lung(q_), q_, axis=0)(np.linspace(0, _lung(q_)[-1], 400)); K = cup(K); iB = int(np.argmin(np.abs(K[:, 1] + .006) + 9 * (K[:, 0] < .2))); lB = _lung(K); B_ = lambda t: np.stack([np.interp(t + lB[iB], lB, K[:, j]) for j in range(3)], -1); aB, bB = lB[iB], lB[-1] - lB[iB]
    cz = cup.quota(ci[:, 0], ci[:, 1]); C_ = CubicSpline(_lung(cz), cz, axis=0)(np.linspace(0, _lung(cz)[-1], 400)); fz = _lung(C_) / _lung(C_)[-1]; base = cup.quota(C_[:, 0], C_[:, 1])[:, 2]; no, va = ONDA; va = [(base[0] - 1.6015) / alto] + list(va[1:-1]) + [(base[-1] - 1.6015) / alto]; zt = base + .0016 * np.logaddexp(0, (1.6015 + alto * PchipInterpolator(no, va)(fz) - base) / .0016); zt = zt - np.interp(fz, [0, .10, .90, 1.], [zt[0] - base[0], 0, 0, zt[-1] - base[-1]]); w_ = np.exp(-(np.arange(-24, 25) / 11.) ** 2); w_ = w_ / w_.sum(); zt = np.where((fz > .06) & (fz < .94), np.convolve(np.pad(zt, 24, mode='edge'), w_, 'valid'), zt); zt = np.maximum(zt, base); A3 = np.c_[C_[:, :2], zt]; iA = int(np.argmin(np.abs(A3[:, 1] + .006) + 9 * (A3[:, 0] < .16))); lA = _lung(A3); A_ = lambda t: np.stack([np.interp(t + lA[iA], lA, A3[:, j]) for j in range(3)], -1); sopra = lambda t: np.interp(t + lA[iA], lA, zt - base); aA, bA = lA[iA], lA[-1] - lA[iA]
    cd, cb = colonne(nf, -E.a), colonne(nf, E.b); se = np.r_[-cd[::-1], 0, cb]; m = len(cd)
    def lungo(lato, lu, sc, w): c = lato[:4] * np.array([1, .96, .92, .88]) * sc; q = np.linspace(c[-1], lu - .0215 * w, 2 * nf + 1); return np.r_[c, q[1:-1], lu - .0215 * w, lu - .0115 * w, lu]
    sB = np.r_[-lungo(cd, aB, .95, .95)[::-1], 0, lungo(cb, bB, .95, .95)]; sA = np.r_[-lungo(cd, aA, .86, .85)[::-1], 0, lungo(cb, bA, .86, .85)]
    x = np.abs(se); k = np.arange(len(se)) - m; ic = np.abs(k) - 4; Pe, Pt = E(se), B_(sB); giu = o['punta'] * np.exp(-np.abs(se / .024) ** 1.45); de, dt = nz(Pe - cup.C), nz(Pt - cup.C); g_ = np.array([0, 0, -1.]); de = nz(de + (g_ - de * (de @ g_)[:, None]) * (giu / np.linalg.norm(Pe - cup.C, axis=1))[:, None])
    t = np.linspace(0, 1, 121)[:, None, None]; a = np.arccos(np.clip((de * dt).sum(1), -1, 1))[None, :, None]; Dd = (np.sin((1 - t) * a) * de + np.sin(t * a) * dt) / np.sin(a); tr = t[..., 0]; pan = np.where(k < 0, .040, -.012) * liscio(x, .5 * np.where(k < 0, -E.a, E.b), np.where(k < 0, -E.a, E.b)); Dd = Dd + (np.sin(np.pi * tr) * pan)[..., None] * np.array([-1., 0, 0]); Q = cup(cup.C + nz(Dd)); H = np.concatenate([np.zeros((1, len(se))), np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=2), 0)], 0); Lc = H[-1]
    fr = np.linspace(0, 1, righe + 1)[1:] ** 1.12; rg = [np.zeros(len(se)), np.full(len(se), .0115), np.full(len(se), .0215)] + [.0215 + (Lc - .0215) * f for f in fr]; Ds = np.stack(rg); P = np.stack([np.stack([np.interp(Ds[:, c], H[:, c], Q[:, c, j]) for j in range(3)], -1) for c in range(len(se))], 1); P = _ridistribuisci(P, cup, m, nf, Ds / Lc)
    # l'onda: da B (tangente alla cupola) al ciglio, che sta in piedi inclinato verso il collo
    B = P[-1]; nb = cup.norm(B); Al = A_(sA); A = sopra(sA); D = Al - B; T0 = nz(D - nb * (D * nb).sum(1, keepdims=True)); Lu = np.linalg.norm(D, axis=1, keepdims=True); q = np.clip(A / .026, 0, 1.)[:, None]; tg = nz(np.gradient(Al, sA, axis=0)); fo = nz(np.cross(tg, [0, 0, 1.]) * [1, 1, 0]); fo = fo * np.sign((fo * (Al - [.06, -.03, 0])).sum(1, keepdims=True)); T3 = nz(mor(T0, nz(np.array([0, 0, 1.]) - fo * o.get('china', .55)), .85 * q)); p1 = B + T0 * Lu * .42; p2 = Al - T3 * Lu * mor(.33, .46, q); v = np.array(onda)[:, None, None]; G = (1 - v) ** 3 * B + 3 * v * (1 - v) ** 2 * p1 + 3 * v ** 2 * (1 - v) * p2 + v ** 3 * Al; r = np.linalg.norm(G - cup.C, axis=-1); G = cup.C + nz(G - cup.C) * np.maximum(r, cup.rho(nz(G - cup.C)))[..., None]
    N = np.concatenate([cup.norm(P), np.broadcast_to(nb, G.shape)]); P = np.concatenate([P, G]); Ds = np.concatenate([np.zeros((1, len(se))), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)]); Lt = Ds[-1]; al = Ds / Lt; xl = np.stack([_lung(P[i]) - _lung(P[i])[m] for i in range(len(P))])
    g = dict(P0=P.copy(), N=N, k=k, m=m, fase=np.where(k < 0, -1, 1) * np.clip(ic, 0, 2 * nf) / 2., nf=nf, Ds=Ds, al=al, Lc=Lt, se=se, xl=xl, cup=cup, E=E, nr=len(P), o=o, rB=2 + righe, A=A, sA=sA)
    f = mor(1., .0, liscio(Ds, .045, .102)); h = f * (.0095 * np.exp(-np.abs(xl / .0088) ** 1.25) - .0028 * np.exp(-((np.abs(xl) - .0225) / .0085) ** 2))
    lat = np.where(k < 0, xl - xl[:, :1], xl[:, -1:] - xl); dl = np.minimum(Ds, lat); fl_ = np.where(lat < Ds, liscio(al, .80, .50), 1.); h = h + fl_ * (.0042 * liscio(dl, .0130, 0) - .0014 * np.exp(-((dl - .0190) / .0075) ** 2)); g['bordo'] = dl; g['lat'] = np.broadcast_to(lat, Ds.shape)
    bo = cup(BOZZA[None])[0]; db = np.linalg.norm(P - bo, axis=2); h = h - .0060 * np.exp(-(db / .024) ** 2) + .0010 * np.exp(-((db - .040) / .010) ** 2) * (db < .06); P = P + N * h[..., None]; g['h'] = h; return P, g
def pezzi(var='campo'):
    P, g = coppa(var); cup = g['cup']; o = g['o']; c = piastra_uv(P, sp=.0020, orlo=dict(giu=.0042, sx=.0040, dx=.0040, su=.0030), seg=3, interno=.22, fuori=cup.C, nome='spa_coppa_sx').osso('LeftSpallaccio'); G, h = guardacollo(cup, o); gu = L.piastra(G, sp=.0020, orlo=dict(su=.0038, sx=.0022, dx=.0036), seg=3, interno=1, fuori=(.05, -.02, 1.45), nome='spa_guardacollo').osso('LeftSpallaccio'); return [c, gu], g, h
if __name__ == '__main__':
    import parti_io as IO, pickle, time, cv2; from vedi import vedi
    t0 = time.time(); q = sys.argv[1] if len(sys.argv) > 1 else 'tre'; base = [p for p in pickle.load(open('../copie/spallaccio/spalle.pkl', 'rb')) if p.nome.endswith('_dx') or '_dx_' in p.nome or p.nome in ('spa_coppa', 'spa_rotella', 'spa_rotella_laccio') or p.nome.startswith(('spa_lama', 'spa_cinghia_braccio'))]; al = IO.altri('spalle')
    for p in al + base: p.tele = None
    al = [p for p in al if p.V[:, 2].max() > 1.0 and not p.nome.startswith('fia')]; V = [dict(az=a, el=e, centro=(0.02, 0, 1.50), alto=.80, nome=n) for a, e, n in ((180, 6, 'dietro'), (145, 8, 'tre quarti dietro'), (0, 5, 'davanti'))]; righe = []
    for v in (list(VAR) if q == 'tre' else [q]):
        z, g, h = pezzi(v); print(v, [(p.nome, p.tri()) for p in z], 'errore cupola mm', round(1000 * g['cup'].err.max(), 1), 'alto', round(1000 * h['A'].max())); 
        im = [np.hstack(vedi(z + base + al, None, V, w=420, h=420, nero=ne, posa='in_piedi', ritorna=True)) for ne in (True, False)]; pic = cv2.resize(im[0], None, fx=200 / 420, fy=200 / 420, interpolation=cv2.INTER_AREA); col = np.full((420, pic.shape[1], 3), 150, np.uint8); col[110:310] = pic; cv2.putText(col, v, (12, 40), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (20, 20, 20), 2, cv2.LINE_AA); righe.append(np.hstack([col, im[1]]))
    cv2.imwrite('../prove/spl_tre.png', np.vstack(righe)); print(round(time.time() - t0, 1), 's')
