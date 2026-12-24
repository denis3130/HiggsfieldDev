# stoffe_maglia.py: dalla stoffa simulata al pezzo da gioco. Si ritaglia il panno (orli sfilacciati, strappi), si fa una maglia fitta, la si alleggerisce tenendo il contorno,
# e le pieghe fini che la maglia leggera non può avere si cuociono nell'altezza della Tela (integra.py ne ricava la mappa delle normali). Fronte e retro si toccano sull'orlo: nessuna striscia di taglio che prenda la luce.
import numpy as np, os, sys, json, subprocess, tempfile, shutil, cv2
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import lamiera as L, tela
from lamiera import nz, liscio
from vedi import normali_angolo, triangoli, _raster
from scipy.interpolate import RectBivariateSpline
from scipy.ndimage import gaussian_filter
from scipy.spatial import Delaunay, cKDTree
CAV = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); Y0 = -.030

def DENS(nome):
    """quanto integra.py moltiplica la densità di questo pezzo: si toglie, così le altezze cotte (che vanno moltiplicate per la densità vera) restano giuste"""
    import integra as I; return float(getattr(I, 'DENSITA', {}).get(nome, 1.))

class Telo:
    """superficie simulata: (s,t) -> punto, normale in fuori; carta: metri di stoffa (u,v) = (W(t)(s-1/2), -t)"""
    def __init__(z, g, W, sg=(1.0, 1.0)):
        P = g['P']; n = 8; Pi = np.concatenate([2 * P[:, :1] - P[:, n:0:-1], P, 2 * P[:, -1:] - P[:, -2:-n - 2:-1]], 1); Pi = np.concatenate([2 * Pi[:1] - Pi[n:0:-1], Pi, 2 * Pi[-1:] - Pi[-2:-n - 2:-1]], 0); Pi = np.stack([gaussian_filter(Pi[..., k], sg) for k in range(3)], -1)[n:-n, n:-n]
        z.s, z.t, z.W, z.P = g['s'], g['t'], W, Pi; z.f = [RectBivariateSpline(z.t, z.s, Pi[..., k], s=0) for k in range(3)]; z.verso = 1.; z.mossa = None; z.pieghine = None; q = z.normale(np.array([.5]), np.array([z.t.mean()]))[0]; p = z.punto(np.array([.5]), np.array([z.t.mean()]))[0]; z.verso = 1. if (p - [0, Y0, p[2]]) @ q > 0 else -1.
    def punto(z, s, t): return np.stack([f.ev(t, s) for f in z.f], -1)
    def normale(z, s, t): return z.verso * nz(np.cross(np.stack([f.ev(t, s, dy=1) for f in z.f], -1), np.stack([f.ev(t, s, dx=1) for f in z.f], -1)))
    def carta(z, s, t): s, t = np.broadcast_arrays(np.asarray(s, float), np.asarray(t, float)); return np.stack([z.W(t) * (s - .5), -t], -1)
    def inversa(z, u, v): t = -np.asarray(v, float); return np.asarray(u, float) / z.W(np.clip(t, z.t[0], z.t[-1])) + .5, t
    def vero(z, s, t, fine=False):
        """punto con gli spostamenti degli strappi (e, se fine, anche le pieghine cotte)"""
        P = z.punto(s, t); N = None
        if z.mossa is not None: N = z.normale(s, t); P = P + z.mossa(s, t, N)
        if fine and z.pieghine is not None: N = z.normale(s, t) if N is None else N; P = P + N * z.pieghine(s, t)[..., None]
        return P
    def fitta(z, passo=.0010, s0=-.02, s1=1.02, t1=None):
        """griglia fitta della superficie vera con le normali"""
        t1 = z.t[-1] if t1 is None else t1; n = int(np.ceil(z.W(z.t).max() * (s1 - s0) / passo)); m = int(np.ceil((t1 - z.t[0]) / passo)); s = np.linspace(s0, s1, n); t = np.linspace(z.t[0], t1, m); S, T = np.meshgrid(s, t); P = z.vero(S.ravel(), T.ravel(), True).reshape(m, n, 3); du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0); N = z.verso * nz(np.cross(du, dv)); return dict(s=s, t=t, P=P, N=N)
def addolcisci(fit, z, sg=.032, amax=43.):
    """le pareti delle pieghe non si girano mai del tutto di taglio: oltre `amax` gradi dalla superficie media la normale si ferma. Sono quelle facce di taglio che prendono la luce di bordo e fanno le righe chiare"""
    P, N = fit['P'], fit['N']; dt = (fit['t'][-1] - fit['t'][0]) / (len(fit['t']) - 1); ds = (fit['s'][1] - fit['s'][0]) * float(np.mean(z.W(fit['t']))); M_ = np.stack([cv2.GaussianBlur(N[..., k], (0, 0), sg / ds, sigmaY=sg / dt, borderType=cv2.BORDER_REPLICATE) for k in range(3)], -1); M_ = nz(M_); c = np.clip((N * M_).sum(-1), -1, 1); a = np.arccos(c); am = np.radians(amax); b = am * np.tanh(a / am); q = nz(N - M_ * c[..., None] + 1e-9); fit['N'] = np.cos(b)[..., None] * M_ + np.sin(b)[..., None] * q; return fit

import numba as nb
@nb.njit(cache=True)
def _dentro(A, Q, o):
    n = len(A)
    for k in range(len(Q)):
        x, y = Q[k, 0], Q[k, 1]; d = False; j = n - 1
        for i in range(n):
            if (A[i, 1] > y) != (A[j, 1] > y) and x < (A[j, 0] - A[i, 0]) * (y - A[i, 1]) / (A[j, 1] - A[i, 1]) + A[i, 0]: d = not d
            j = i
        o[k] = d
    return o
def dentro(A, Q):
    """punti Q dentro il poligono A (pari/dispari)"""
    return _dentro(np.ascontiguousarray(np.asarray(A, float)), np.ascontiguousarray(np.asarray(Q, float)), np.zeros(len(Q), np.bool_))

# ------------------------------------------------------------ contorno
def orlo(z, base, strappi, seme, denti=(.0035, .011, .0026), onda=.006, s0=0., s1=1.):
    """orlo consumato da s0 a s1: base(s) = metri di stoffa; denti = (passo minimo, massimo, profondità media); strappi = [dict(s, lungo, largo, pende)]. Ritorna punti (u,v) e, per ogni strappo, la sua linea"""
    g = np.random.default_rng(seme); W = z.W(base(np.array([.5])))[0]; s = [s0]
    while s[-1] < s1: s.append(s[-1] + g.uniform(denti[0], denti[1]) / W)
    s = np.array(s); s = s0 + (s - s0) / (s[-1] - s0) * (s1 - s0); n = len(s); q = np.linspace(0, 1, 14); on = np.interp((s - s0) / (s1 - s0), q, g.normal(0, 1, 14)) * onda; al = np.where(np.arange(n) % 2 == 0, 1., -1.); pr = np.minimum(g.exponential(denti[2], n), denti[2] * 4.2); t = base(s) + on + al * pr * .5 + g.normal(0, .0006, n); Q = list(np.stack([z.W(t) * (s - .5), -t], 1)); linee = []; Q = np.array(Q)
    for st in sorted(strappi, key=lambda x: x['s']):
        th = float(base(np.array([st['s']]))[0]); uc = float(z.W(th) * (st['s'] - .5)); Lg = st['lungo']; m = max(3, int(Lg / .015)); v = np.linspace(0, 1, m + 1); pende = st.get('pende', 0.); asse = np.stack([uc + pende * v + .0035 * np.sin(5.1 * v + st['s'] * 40) * v * (1 - v) * 4 + np.r_[0, g.normal(0, .0011, m - 1), 0], -(th - Lg * v)], 1); w = st['largo'] / 2 * (1 - v) ** .85 * (1 + .25 * np.sin(7 * v + st['s'] * 90)); w[-1] = 0
        a = asse[:-1] - np.stack([w[:-1], 0 * w[:-1]], 1); b = asse[:-1] + np.stack([w[:-1], 0 * w[:-1]], 1); a[1:, 0] += g.normal(0, .0007, m - 1); b[1:, 0] += g.normal(0, .0007, m - 1); da, db = st.get('scarto', (0., 0.)); a[0, 1] -= da; b[0, 1] -= db; k = (Q[:, 0] < a[0, 0] - .002) | (Q[:, 0] > b[0, 0] + .002); i = int((Q[:, 0] < uc).sum()); A_, B_ = Q[:i][k[:i]], Q[i:][k[i:]]
        # vicino allo strappo l'orlo sale o scende col lembo
        for X_, d in ((A_, da), (B_, db)):
            if len(X_): X_[:, 1] -= d * np.exp(-np.abs(X_[:, 0] - uc) / .030)
        Q = np.concatenate([A_, a, asse[-1:], b[::-1], B_]); linee.append(dict(asse=asse, th=th, lungo=Lg, **{k_: st.get(k_, 0.) for k_ in ('apre', 'scosta')}))
    return Q, linee
def fianco(z, s_, ta, tb, seme, passo=.020, onda=.0016):
    """bordo lungo da ta a tb alla colonna s_: appena mosso"""
    g = np.random.default_rng(seme); n = max(2, int(abs(tb - ta) / passo)); t = np.linspace(ta, tb, n + 1); d = g.normal(0, onda, n + 1) * np.sin(np.pi * np.linspace(0, 1, n + 1)); u = z.W(t) * (s_ - .5) + (d if s_ < .5 else -d); return np.stack([u, -t], 1)
def mossa_strappi(z, linee, seme=0, arriccia=.0, tb=None):
    """i lembi degli strappi si separano: uno esce, l'altro rientra, tutti e due si scostano"""
    def f(s, t, N):
        s, t = np.asarray(s, float), np.asarray(t, float); u = z.W(t) * (s - .5); D = np.zeros(s.shape + (3,)); lat = nz(np.cross(N, np.broadcast_to([0, 0, 1.], N.shape)))      # lat: verso la sua destra o sinistra; il segno lo sceglie u
        P1 = z.punto(np.clip(s + .004, 0, 1), t) - z.punto(np.clip(s - .004, 0, 1), t); lat = nz(P1 * [1, 1, 0] + 1e-9)
        for l in linee:
            tc = -l['asse'][::-1, 1]; uc = np.interp(t, tc, l['asse'][::-1, 0]); v = np.clip((t - tc[0]) / l['lungo'], 0, 1.3); d = u - uc; k = np.sign(d) * v ** 1.25 * np.exp(-np.abs(d) / .045); D += (N * (l['apre'] * k)[..., None] + lat * (l['scosta'] * k)[..., None])
        return D
    return f

# ------------------------------------------------------------ maglia
def _sfoltisci(V, N, st, F, tieni, blocca=None, errore=.05, pesi=(.30, .30, .30, .10, .10)):
    """indici alleggeriti (sottoinsieme dei vertici) con meshoptimizer"""
    d = tempfile.mkdtemp(dir=os.path.join(CAV, 'copie/sarto')); b = os.path.join(d, 'x')
    try:
        V.astype('<f4').tofile(b + 'p'); np.c_[N, st].astype('<f4').tofile(b + 'a'); F.astype('<u4').tofile(b + 'i'); l = dict(nome='telo', pos=b + 'p', att=b + 'a', indici=b + 'i', uscita=b + 'o', k=5, pesi=list(pesi), rapporto=min(1., tieni / len(F)), errore=errore)
        if blocca is not None: blocca.astype(np.uint8).tofile(b + 'b'); l['blocca'] = b + 'b'
        json.dump([l], open(b + '.json', 'w')); subprocess.run(['node', 'sfoltisci.mjs', b + '.json'], cwd=os.path.join(CAV, 'banco/attrezzi'), capture_output=True, text=True, check=True); return np.fromfile(b + 'o', '<u4').reshape(-1, 3).astype(int)
    finally: shutil.rmtree(d)
def _fitta_tri(A, passo, duri):
    """triangolazione fitta del poligono A (metri di stoffa). duri: spigoli da non toccare. Ritorna punti, triangoli, quanti sono di bordo, quali bloccare"""
    B, bl = [], []
    for i in range(len(A)):
        a, b = A[i], A[(i + 1) % len(A)]; n = max(1, int(round(np.linalg.norm(b - a) / (passo * .85)))); B += [a + (b - a) * k / n for k in range(n)]; bl += [duri[i]] + [False] * (n - 1)
    B = np.array(B); nb_ = len(B); x0, y0 = B.min(0); x1, y1 = B.max(0); h = passo * .866; X, Y = np.meshgrid(np.arange(x0, x1 + passo, passo), np.arange(y0, y1 + h, h)); X = X + (np.arange(len(X)) % 2)[:, None] * passo / 2; I = np.stack([X.ravel(), Y.ravel()], 1); I = I[dentro(A, I)]; I = I[cKDTree(B).query(I)[0] > passo * .55]; Q = np.concatenate([B, I]); T = Delaunay(Q).simplices; c = Q[T].mean(1); T = T[dentro(A, c)]; e_, f_ = Q[T[:, 1]] - Q[T[:, 0]], Q[T[:, 2]] - Q[T[:, 0]]; ar = e_[:, 0] * f_[:, 1] - e_[:, 1] * f_[:, 0]; T = np.where(ar[:, None] > 0, T, T[:, ::-1])[np.abs(ar) > 1e-11]
    # via i triangoli che scavalcano un taglio: tutti e tre i punti sul bordo e un lato che passa fuori
    k = (T < nb_).all(1); pros = lambda i, j: (np.abs(i - j) == 1) | (np.abs(i - j) == nb_ - 1); ok = np.ones(len(T), bool)
    for a, b in ((0, 1), (1, 2), (2, 0)):
        e = np.where(k & ~pros(T[:, a], T[:, b]))[0]
        for f in (.12, .5, .88): ok[e] &= dentro(A, Q[T[e, a]] * (1 - f) + Q[T[e, b]] * f)
    return Q, T[ok], nb_, np.array(bl + [False] * len(I))
def pezzo(z, A, duri, nome, mat='lana', fronte=1200, retro=500, sp=.0032, passo=.0070, densita=1., dove_retro=None, angolo=70, bloc_retro=True):
    """A: contorno chiuso in metri di stoffa; duri: punti da tenere. Ritorna il Pezzo (fronte isola 0, retro isola 1)"""
    Q, T, nbo, bl = _fitta_tri(A, passo, duri); s, t = z.inversa(Q[:, 0], Q[:, 1]); V = z.vero(s, t); N = z.normale(s, t); n0 = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T[:, ::-1] if (n0 * N[T[:, 0]]).sum() < 0 else T; F1 = _sfoltisci(V, N, np.stack([s, t], 1), T, fronte, bl)
    # bordo della maglia leggera
    E = np.sort(np.concatenate([F1[:, [0, 1]], F1[:, [1, 2]], F1[:, [2, 0]]]), 1); u, c = np.unique(E, axis=0, return_counts=True); bo = np.zeros(len(V), bool); bo[u[c == 1].ravel()] = True; F2 = _sfoltisci(V, N, np.stack([s, t], 1), F1, retro, bo if bloc_retro else None, errore=.12)
    if dove_retro is not None: ce = Q[F2].mean(1); F2 = F2[dove_retro(*z.inversa(ce[:, 0], ce[:, 1]))]
    i1 = np.unique(F1); m1 = -np.ones(len(V), int); m1[i1] = np.arange(len(i1)); i2 = np.unique(F2); m2 = -np.ones(len(V), int); m2[i2] = np.arange(len(i2)) + len(i1); Vf = V[i1] - N[i1] * (sp * .5 * bo[i1])[:, None]; Vr = V[i2] - N[i2] * (sp * np.where(bo[i2], .5, 1.))[:, None]; F = [tuple(int(x) for x in f) for f in m1[F1]] + [tuple(int(x) for x in f[::-1]) for f in m2[F2]]; off = np.array([0, np.ptp(Q[:, 1]) + .03]); UV = np.concatenate([Q[F1].reshape(-1, 2), (Q[F2][:, ::-1] + off).reshape(-1, 2)]); ti = np.r_[np.zeros(len(F1), int), np.full(len(F2), 2)]
    p = L.Pezzo(np.concatenate([Vf, Vr]), F, UV, ti, mat, nome); p.isola = np.where(ti == 2, 1, 0); p.foglio = 'B'; p.vera = densita; p.densita = densita / DENS(nome); p.densita_interno = .34; p.angolo = angolo; p.st = np.concatenate([np.stack([s, t], 1)[i1], np.stack([s, t], 1)[i2]]); p.bordo = np.r_[bo[i1], bo[i2]]; return p
def libera(p, campo, aria, giri=10):
    """la maglia leggera taglia le curve: dove un triangolo entrerebbe nel corpo (campo dei raggi) si spingono fuori i suoi vertici"""
    import stoffe_fisica as F; T, _, f = triangoli(p); B = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [1, 1, 0], [0, 1, 1], [1, 0, 1], [1, 0, 0], [0, 1, 0], [0, 0, 1]], float); B /= B.sum(1, keepdims=True); ar = np.where(p.isola[f] == 1, aria - .0028, aria); peggio = 0.
    for _ in range(giri):
        Q = np.einsum('kj,tjc->tkc', B, p.V[T]); q = Q.reshape(-1, 3); th, r = F.polare(q); c = F.leggi_tutti(campo, q); m = np.where(c > .05, np.maximum(c + np.repeat(ar, len(B)) - r, 0), 0).reshape(len(T), -1); peggio = max(peggio, m.max()); d = np.zeros(len(p.V)); e = (m[..., None] * B[None] / (B ** 2).sum(1)[None, :, None]).max(1)
        for k in range(3): np.maximum.at(d, T[:, k], e[:, k])
        if d.max() < 2e-4: break
        th, r = F.polare(p.V); p.V = F.cartesiano(th, r + d * .9, p.V[:, 2])
    return peggio
def stringi(p, campo, fino, tetto, z0=1.103, z1=1.141, sfuma=.012):
    """sotto il cinturone la stoffa è schiacciata: le pieghe che sporgono dal corpo più di `fino` si comprimono e non passano mai `tetto` (nascosto dal cuoio, serve a non gonfiare la cintura)"""
    import stoffe_fisica as F; th, r = F.polare(p.V); z = p.V[:, 2]; c = F.leggi_tutti(campo, p.V); e = r - c; d = tetto - fino; m = liscio(z, z0 - sfuma, z0) * (1 - liscio(z, z1, z1 + sfuma)) * (c > .05); e1 = np.where(e > fino, fino + d * np.tanh((e - fino) / d), e); p.V = F.cartesiano(th, c + e * (1 - m) + e1 * m, z); return float((e - e1)[m > .5].max()) if (m > .5).any() else 0.
def aggiungi(p, V, T3, UV, st, isola=0):
    """aggiunge triangoli sciolti (fili) al pezzo; se ha già dei pesi vanno rifatti dopo"""
    n = len(p.V); p.V = np.concatenate([p.V, V]); p.F += [tuple(int(x) + n for x in f) for f in T3]; p.UV = np.concatenate([p.UV, UV]); k = len(T3); p.tipo = np.r_[p.tipo, np.zeros(k, int)]; p.isola = np.r_[p.isola, np.full(k, isola)]; p.mat = np.r_[p.mat, np.array([p.mat[0]] * k, object)]; p.st = np.concatenate([p.st, st]); p.bordo = np.r_[p.bordo, np.ones(len(V), bool)]
def fili(p, z, hem, quanti, seme, lungo=(.006, .024), largo=.0013, cm=None):
    """fili che pendono dall'orlo: triangoli sottili, fronte e retro. hem: punti (u,v) dell'orlo"""
    g = np.random.default_rng(seme); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(hem, axis=0), axis=1))]; V, T, U, S = [], [], [], []
    for _ in range(quanti):
        q = g.uniform(.01, .99) * l[-1]; b = np.array([np.interp(q, l, hem[:, k]) for k in (0, 1)]) + [0, .0025]; Lg = g.uniform(*lungo) * (1 if g.random() < .8 else 1.7); w = largo * g.uniform(.7, 1.25); s, t = z.inversa(b[0], b[1]); s, t = np.array([s]), np.array([min(t, z.t[-1])]); P = z.vero(s, t)[0]; N = z.normale(s, t)[0]; lat = nz(np.cross(N, [0, 0, 1.])); giu = nz(np.array([0, 0, -1.]) + lat * g.normal(0, .30) + N * g.normal(.05, .22)); m = P - N * .0016 + giu * Lg * .55 + lat * g.normal(0, .0015); e = m + nz(giu + [0, 0, -.5] + lat * g.normal(0, .25)) * Lg * .45; b0, b1 = P - N * .0016 - lat * w / 2, P - N * .0016 + lat * w / 2; n = len(V) * 1; k = sum(len(x) for x in V); V.append(np.array([b0, b1, m + lat * w * .38, m - lat * w * .38, e])); sg = 1. if np.cross(b1 - b0, m - b0) @ N > 0 else -1.
        for a in ((0, 1, 2), (0, 2, 3), (3, 2, 4)): T.append([k + x for x in (a if sg > 0 else a[::-1])]); T.append([k + x for x in (a[::-1] if sg > 0 else a)])
        du = np.array([[-w / 2, 0], [w / 2, 0], [w * .38, -Lg * .55], [-w * .38, -Lg * .55], [0, -Lg]]) + b
        for f in T[-6:]: U += [du[x - k] for x in f]
        S.append(np.repeat([[s[0], t[0]]], 5, 0))
    aggiungi(p, np.concatenate(V), T, np.array(U), np.concatenate(S)); return p

# ------------------------------------------------------------ cottura
def _poisson(gx, gy, passo):
    """altezza che ha al meglio quelle pendenze (gx, gy = dH/dx, dH/dy)"""
    from scipy.fft import dctn, idctn
    h, w = gx.shape; dv = np.zeros((h, w)); dv[:, :-1] += .5 * (gx[:, 1:] + gx[:, :-1]); dv[:, 1:] -= .5 * (gx[:, 1:] + gx[:, :-1]); dv[:-1] += .5 * (gy[1:] + gy[:-1]); dv[1:] -= .5 * (gy[1:] + gy[:-1]); dv *= passo; D = dctn(dv, type=2, norm='ortho', workers=2); kx, ky = np.cos(np.pi * np.arange(w) / w), np.cos(np.pi * np.arange(h) / h); la = 2 * kx[None] + 2 * ky[:, None] - 4; la[0, 0] = 1; D /= la; D[0, 0] = 0; return idctn(D, type=2, norm='ortho', workers=2)
def cuoci(p, z, T, massimo=1.6, fit=None, sg=.130, amax=28.):
    """scrive in T.H le pieghe della superficie fitta viste dalla maglia leggera (stesso riferimento tangente di three.js). Ritorna le mappe utili alla pittura"""
    Tr, An, fa = triangoli(p); N = normali_angolo(p.V, Tr, p.angolo); k0 = p.isola[fa] == 0; Tr, An, N = Tr[k0], An[k0], N[k0]; U = p.UV[An]; S = np.stack([(U[..., 0] - T.x0) / T.passo, (U[..., 1] - T.y0) / T.passo], -1); H, W = T.h, T.w; zb = np.zeros((H, W)); ti = np.full((H, W), -1, np.int32); b0, b1 = np.zeros((H, W)), np.zeros((H, W)); _raster(S, np.ones((len(Tr), 3)), W, H, zb, ti, b0, b1); jj, ii = np.where(ti >= 0); t = ti[jj, ii]; B = np.stack([b0[jj, ii], b1[jj, ii], 1 - b0[jj, ii] - b1[jj, ii]], 1)
    n = np.einsum('ij,ijk->ik', B, N[t]); n = nz(n); V = p.V[Tr]; e1, e2 = V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]; d1, d2 = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; c1, c2 = np.cross(e2[t], n), np.cross(n, e1[t]); Tg = d1[t, :1] * c1 + d2[t, :1] * c2; Bg = d1[t, 1:] * c1 + d2[t, 1:] * c2; sc = 1 / np.maximum(np.maximum(np.linalg.norm(Tg, axis=1), np.linalg.norm(Bg, axis=1)), 1e-12)[:, None]; Tg, Bg = Tg * sc, Bg * sc
    fit = fit or addolcisci(z.fitta(), z, sg, amax); sq, tq = z.inversa(T.X[jj, ii], T.Y[jj, ii]); fx, fy = (sq - fit['s'][0]) / (fit['s'][1] - fit['s'][0]), (tq - fit['t'][0]) / (fit['t'][1] - fit['t'][0]); fx, fy = np.clip(fx, 0, len(fit['s']) - 1), np.clip(fy, 0, len(fit['t']) - 1); nf = nz(tela.leggi(fit['N'].astype(np.float32), fx, fy).astype(float)); q = nf / np.maximum((nf * n).sum(1), .20)[:, None] - n; tt, bb, tb = (Tg * Tg).sum(1), (Bg * Bg).sum(1), (Tg * Bg).sum(1); qt, qb = (q * Tg).sum(1), (q * Bg).sum(1); de = np.maximum(tt * bb - tb * tb, 1e-6); a = (qt * bb - qb * tb) / de; b = (qb * tt - qt * tb) / de; m = np.hypot(a, b); f = np.where(m > 1e-9, massimo * np.tanh(m / massimo) / np.maximum(m, 1e-9), 1); gx, gy = np.zeros((H, W)), np.zeros((H, W)); gx[jj, ii] = -a * f; gy[jj, ii] = -b * f; h = _poisson(gx, gy, T.passo); h -= np.median(h[jj, ii]); T.H += (h * p.vera).astype(np.float32); return dict(dentro=ti >= 0, fx=fx, fy=fy, jj=jj, ii=ii, fit=fit, h=h)
def riporta(T, m, campo, fuori=0.):
    """un campo definito sulla griglia fitta (come fit['N']) portato sulla Tela"""
    o = np.full((T.h, T.w) + campo.shape[2:], fuori, np.float32); o[m['jj'], m['ii']] = tela.leggi(campo.astype(np.float32), m['fx'], m['fy']); return o
