# gambe.py: brache, cosciali, ginocchielli, schinieri e scarpe a lame de «L'Ultimo Cero». Si modella la SINISTRA (+x) e si specchia; il ginocchiello destro ha texture sua.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np, lamiera as L, tela, ferramenta as FE, misure as M
from lamiera import rad, liscio, campana, spigolo, curva, nz
from raggi import Raggi
K = M.G('LeftLeg'); gr = np.meshgrid; sm = lambda a: (np.asarray(a) + np.pi) % (2 * np.pi) - np.pi
_c = {}
def gamba():
    """asse curvo anca-ginocchio-caviglia: t in metri dall'anca, angolo 0 davanti, +90 fuori"""
    if 'g' not in _c: g = _c['g'] = L.Condotto([M.G('LeftUpLeg'), K, M.G('LeftFoot')], [0, -1, 0], 'gamba', nt=160, piega=.22, morbido=2.4); g.Sd = -g.Sd; g.s = -g.s; g.R = g.R[:, -np.arange(g.R.shape[1]) % g.R.shape[1]]      # +90 = fuori
    return _c['g']
TK = .4621                                                                       # quota del ginocchio lungo l'asse
tz = lambda z: np.interp(-np.asarray(z, float), -gamba().C[:, 2], gamba().ts)      # da quota da terra a t

# ------------------------------------------------------------------ attrezzi della parte
def lamina(P, vivi='su giu sx dx', orlo=0, seg=3, interno=0, fuori=None, sp=.0018, mat='acciaio', nome='', **k):
    """L.piastra senza le facce di bordo che non si vedono mai (lati non elencati in `vivi`)"""
    p = L.piastra(P, sp=sp, orlo=orlo, seg=seg, interno=interno, fuori=fuori, mat=mat, nome=nome, **k); nv, nu = np.shape(P)[:2]; vivi = vivi.split()
    p.angolo = 100 if (max(orlo.values()) if isinstance(orlo, dict) else orlo) else 40
    if interno or len(vivi) == 4: return p
    lato = np.array(['giu'] * (nu - 1) + ['dx'] * (nv - 1) + ['su'] * (nu - 1) + ['sx'] * (nv - 1)); n0 = (nv - 1) * (nu - 1); m = len(lato); tieni = np.ones(len(p.F), bool)
    for i in range(n0, len(p.F)): tieni[i] = lato[(i - n0) % m] in vivi
    return filtra(p, tieni)
def filtra(p, tieni):
    ini = np.cumsum([0] + [len(f) for f in p.F]); idx = np.concatenate([np.arange(ini[i], ini[i + 1]) for i in np.where(tieni)[0]]); F = [p.F[i] for i in np.where(tieni)[0]]; u = np.unique(np.concatenate([np.array(f) for f in F])); m = -np.ones(len(p.V), int); m[u] = np.arange(len(u))
    q = L.Pezzo(p.V[u], [tuple(m[x] for x in f) for f in F], p.UV[idx], p.tipo[tieni], p.mat[tieni], p.nome); q.isola = p.isola[tieni]; q.W = {n: w[u] for n, w in p.W.items()}
    for k in ('griglia', 'metri', 'norm', 'angolo'):
        if hasattr(p, k): setattr(q, k, getattr(p, k))
    return q
def striscia(C, N, larg, sp=.0028, mat='cuoio', nome='', chiuso=False, bombo=1.25):
    """cinghia leggera: 4 facce di profilo"""
    C, N = np.asarray(C, float), nz(N); n = len(C); t = nz(np.roll(C, -1, 0) - np.roll(C, 1, 0)) if chiuso else nz(np.gradient(C, axis=0)); N = nz(N - t * (N * t).sum(1, keepdims=True)); b = np.cross(t, N); w = np.broadcast_to(np.asarray(larg, float), (n,))[:, None] / 2
    pr = [(-1, -.0004), (-.93, sp), (0, sp * bombo), (.93, sp), (1, -.0004)]; V = np.stack([C + b * w * a + N * h for a, h in pr], 1).reshape(-1, 3); m = len(pr); x = np.array([-.5, -.42, 0, .42, .5]) * np.max(w) * 2; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.concatenate([C, C[:1]]) if chiuso else C, axis=0), axis=1))]; F, UV, ti = [], [], []
    for i in range(n if chiuso else n - 1):
        j = (i + 1) % n
        for k in range(m - 1): F.append((i * m + k, j * m + k, j * m + k + 1, i * m + k + 1)); UV += [(x[k], l[i]), (x[k], l[i + 1]), (x[k + 1], l[i + 1]), (x[k + 1], l[i])]; ti.append(0 if 0 < k < m - 2 else 1)
    p = L.Pezzo(V, F, UV, ti, mat, nome); q = V[F[1][1]] - V[F[1][0]]; r = V[F[1][3]] - V[F[1][0]]
    if np.cross(q, r) @ N[0] < 0: L._rovescia(p)
    return p
def fibbia(C, N, T, larg, mat='ottone', nome='fibbia'):
    B, T, N = FE._terna(N, T); w, h = larg / 2 + .0040, larg * .42; a = np.linspace(0, 2 * np.pi, 8, endpoint=False) + np.pi / 8; x = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .55 * w; y = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .62 * h; tel = L.tubo(C + B * x[:, None] + T * y[:, None] + N * .0024, .0021, 4, chiuso=True, mat=mat, su=N); u = np.array([-1.0, .1, 1.12]) * h; ard = L.tubo(C + T * u[:, None] + N * np.array([.0036, .0052, .0042])[:, None], [.0017, .0016, .0010], 3, mat=mat, su=N, tappi=False); return L.unisci([tel, ard], nome)
def cinghia(C, N, larg, nome, osso, fibbia_a=None, coda=.045, sp=.0028, passante=True):
    """cinghia con cuciture; fibbia_a = frazione della lunghezza dove sta la fibbia, poi la coda sovrapposta e il passante. Un pezzo solo"""
    st = striscia(C, N, larg, sp, nome=nome); T = tela.Tela(st, passo=.0006); y1 = st.UV[:, 1].max(); [T.cucitura([(s * (larg / 2 - .0034), .004), (s * (larg / 2 - .0034), y1 - .004)], .0058, .0038, .0006, mat='corda') for s in (-1, 1)]; [T.ribattino(0, y, .0034, .0014, mat='ottone') for y in (.008, y1 - .008)]; st.osso(osso); out = [st]
    if fibbia_a is not None:
        l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; at = lambda s: (np.stack([np.interp(s, l, C[:, k]) for k in range(3)], -1), nz(np.stack([np.interp(s, l, N[:, k]) for k in range(3)], -1))); f = fibbia_a * l[-1]; p0, n0 = at(np.array([f])); p1, _ = at(np.array([f + .004])); t = nz(p1[0] - p0[0]); s = np.array([-.002, .25, .5, .78, 1.]) * coda; c2, n2 = at(np.minimum(f + s, l[-1])); w = larg * np.array([.92, .94, .94, .92, .25]); cd = striscia(c2 + n2 * (sp * 1.2 + np.array([.0016, .0010, .0006, .0008, .0004]))[:, None], n2, w, sp * .8, nome=nome + '_coda'); t2 = tela.Tela(cd, passo=.0005); [t2.ribattino(0, .012 + i * .009, .0018, -.0014, mat='nero', sede=False) for i in range(3)]; out += [cd.osso(osso), fibbia(p0[0] + n0[0] * sp, n0[0], t, larg, nome=nome + '_fibbia').osso(osso)]
        if passante: c3, n3 = at(np.array([f + coda * .55])); B, Tt, Nn = FE._terna(n3[0], t); w_, h_ = larg / 2 + .0014, sp * 1.35; q = np.array([(-1, -.6), (-.85, 1.1), (.85, 1.1), (1, -.6)]); out.append(striscia(c3[0] + B * (q[:, 0] * w_)[:, None] + Nn * (sp + q[:, 1] * h_)[:, None], nz(B * (q[:, 0] * .8)[:, None] + Nn * np.maximum(q[:, 1], .01)[:, None]), .0065, .0014, nome=nome + '_passante').osso(osso))
    return out
def campo(p, T, f, n=90):
    """valuta f(P mondo) (n,3)->(n,) sulla Tela del pezzo: per sporco, lucido e usura messi dove stanno davvero"""
    from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
    import cv2; q = p.metri.reshape(-1, 2); G = p.griglia.reshape(-1, 3); x, y = np.linspace(T.x0, T.x1, n), np.linspace(T.y0, T.y1, n); X, Y = gr(x, y); Q = LinearNDInterpolator(q, G)(X, Y); b = np.isnan(Q[..., 0]); Q[b] = NearestNDInterpolator(q, G)(X[b], Y[b]); v = f(Q.reshape(-1, 3)).reshape(n, n).astype(np.float32); return cv2.resize(v, (T.w, T.h), interpolation=cv2.INTER_LINEAR)
def macchie(T, k, s, seme=0):
    import dipingi as D; n = 160; X, Y = gr(np.linspace(T.x0, T.x1, n), np.linspace(T.y0, T.y1, n)); import cv2; return cv2.resize(D.rumore(np.c_[X.ravel(), Y.ravel(), 0 * X.ravel()], k, 4, seme).reshape(n, n).astype(np.float32), (T.w, T.h), interpolation=cv2.INTER_LINEAR)
def chiaro(p, T, q=.45):
    """acciaio più chiaro e meno infangato (per schinieri e scarpe): parte del materiale diventa `lama`"""
    m = macchie(T, 22, 3, len(p.nome)); T.maschera('lama', np.minimum(q * (.65 + .7 * m), .9)); return T
def fango(p, T, alto=.080, forza=.92):
    """fango vero: spesso vicino alla suola, velo irregolare fino a `alto` m da terra, pochi schizzi"""
    m = macchie(T, 30, 3, 5); f = macchie(T, 110, 3, 9); z = campo(p, T, lambda P: P[:, 2]); k = np.maximum(liscio(.016 + .060 * (m - .40) - z, -.012, .010), .45 * liscio(alto * (.40 + .9 * m) - z, -.010, .045) * (.3 + 1.2 * f)); k = np.maximum(k, .7 * liscio(macchie(T, 420, 2, 14), .74, .80) * liscio(alto * 1.8 - z, 0, .06)) * forza; T.maschera('ruggine', k); T.colore((.205, .165, .125), k * .85); T.alza(.0006 * k * f); return T
gi = lambda P: gamba().asse(P)

def perno(C, N, r=.0052, h=.0036, nome='perno'): return L.tornio([(r * 1.3, 0), (r * 1.15, h * .35), (r * .7, h * .88), (0, h)], 8, (np.asarray(C, float), nz(N)), 'ottone', nome)
def cerniera(C, N, d, nome, lung=.027):
    """cerniera a perno: tre nocche di ferro con i tagli in mezzo, teste del perno d'ottone"""
    p = L.tubo(C + d * (np.array([-.5, -.17, .17, .5]) * lung)[:, None], [.0028, .0033, .0033, .0028], 5, mat='acciaio_scuro', nome=nome, su=N); T = tela.Tela(p, passo=.0004); Y = T.Y / lung
    for k in (.33, .67): e = np.exp(-((Y - k) / .028) ** 2); T.alza(-.0008 * e); T.colore((.07, .06, .05), e * .85)
    T.maschera('ottone', ((Y < .09) | (Y > .91)) * 1.); return p
# ------------------------------------------------------------------ cosciale
def cosciale():
    c = gamba(); us = np.r_[-70, -55, -39, -24, -11, 0, 11, 24, 38, 52, 66, 80.]; su = lambda a: curva([-70, -40, 0, 45, 80, 128], [.812, .836, .848, .868, .884, .880])(a); giu = lambda a: curva([-70, 0, 80, 128], [.594, .614, .594, .604])(a)
    vs = np.r_[0, .16, .36, .58, .765, .803, .828, .853, .92, 1]; U, V = gr(us, vs); t0, t1 = tz(giu(U)), tz(su(U)); T_ = t0 + (t1 - t0) * V; h = rad(U)
    arr = np.interp(vs, [.803, .828, .853], [0, 1, 0], 0, 0)[:, None]                    # costola d'arresto a 4 cm dal bordo
    g = .0125 + .0035 * campana(V, .45, .3) + .0092 * spigolo(U, 0, 34) ** 1.4 * liscio(V, .82, .74) + .0062 * arr * liscio(np.abs(U - 5), 78, 55) + .0050 * liscio(V, .90, 1); p = lamina(c.punto(h, T_, c.raggio(h, T_) + g), 'su sx dx', dict(su=.0040, sx=.0024), fuori=gi, nome='gam_cosciale').osso('LeftUpLeg')
    T = tela.Tela(p, passo=.0005); y1 = p.metri[..., 1].max(); xs, xd = p.metri[..., 0].min(1), p.metri[..., 0].max(1); yy = p.metri[..., 1].mean(1); lx = lambda y, s, d: np.interp(y, yy, xs if s < 0 else xd) - s * d
    for s in (-1, 1): T.linea([(s * .016, y1 * .06), (s * .022, y1 * .45), (s * .027, y1 * .72)], .0052, -.00060)
    T.linea([(lx(y, -1, .010), y) for y in np.linspace(.01, y1 * .78, 12)], .0020, -.0005); [T.ribattino(lx(y1 * k, -1, .013), y1 * k, .0042, mat='ottone') for k in (.20, .62)]; [T.ribattino(x, y1 * .93 + .1 * abs(x), .0036, mat='ottone') for x in (-.05, 0, .05)]; o = [p]
    # sportello laterale: appoggia sopra il bordo della piastra, due cerniere
    us = np.r_[73, 86, 99, 111, 120, 126.]; vs = np.r_[0, .10, .5, .90, 1]; U, V = gr(us, vs); e = np.interp(us, [73, 99, 111, 120, 126], [0, 0, .004, .013, .034])[None]; t0, t1 = tz(giu(U) + .010 + e), tz(su(U) - .030 - e); T_ = t0 + (t1 - t0) * V; h = rad(U); p2 = lamina(c.punto(h, T_, c.raggio(h, T_) + .0165 + .003 * campana(V, .5, .3)), 'su giu sx dx', dict(su=.0026, giu=.0026, dx=.0026), fuori=gi, mat_orlo='acciaio_scuro', nome='gam_sportello').osso('LeftUpLeg'); T = tela.Tela(p2, passo=.0005); w = p2.metri[..., 0]; H = p2.metri[..., 1].max(); T.linea([(w.min() + .010, .012), (w.max() - .010, .016), (w.max() - .010, H - .016), (w.min() + .010, H - .012)], .0020, -.0008, chiusa=True); o.append(p2)
    for i, z in enumerate((.665, .815)):
        a = rad(73); t = tz(z); C = c.punto(a, t, c.raggio(a, t) + .0185); N = nz(C - gi(C[None])[0]); o.append(cerniera(C, N, np.array([0, 0, 1.]), f'gam_cerniera_c{i}').osso('LeftUpLeg')); [T.ribattino(w.min() + .012, float(np.interp(z, p2.griglia[:, 0, 2][::1], p2.metri[:, 0, 1])) + d, .0030, mat='ottone') for d in (-.008, .008)]
    for i, (z, dz) in enumerate(((.672, -.006), (.795, .010))): th = rad(np.linspace(118, 287, 9)); T_ = tz(z + dz * np.sin((th - rad(118)) / rad(169) * np.pi)); r = c.raggio(th, T_) + np.interp(np.degrees(th), [118, 128, 145, 270, 287], [.0195, .0185, .0095, .0095, .0145]); C = c.punto(th, T_, r); o += cinghia(C, C - gi(C), .021, f'gam_cinghia_c{i}', 'LeftUpLeg', fibbia_a=.16, coda=.050)
    return o

# ------------------------------------------------------------------ ginocchiello
def ginocchiello():
    c = gamba(); o = []
    # lame fisse: quella sopra sta sulla coscia, quella sotto sulla gamba; la coppa (mezza piega) ci scorre sopra
    us = np.r_[-93, -76, -56, -37, -18, 0, 18, 37, 56, 76, 93.]; vs = np.r_[0, .30, .65, 1]; U, V = gr(us, vs); fi = .0032 * liscio(np.abs(U), 74, 93); s = np.cos(rad(np.clip(np.abs(U), 0, 90))); pu = np.exp(-np.abs(U / 17) ** 1.5); h = rad(U)
    t0, t1 = TK - .030 - .045 * s ** .8 - .009 * pu, TK + .002 + .034 * s ** .8; T_ = t0 + (t1 - t0) * V; p = lamina(c.punto(h, T_, c.raggio(h, T_) + .0100 - fi + (.0078 - .0055 * liscio(V, 0, .7)) * s ** .5 + .0050 * campana(U, 0, 14)), 'giu', dict(giu=.0028), fuori=gi, mat_orlo='acciaio_scuro', nome='gam_lama_su'); T = tela.Tela(p); [T.ribattino(x, .012, .0030, mat='ottone') for x in (-.055, .055)]; o.append(p.osso('LeftUpLeg'))
    t0, t1 = TK - .002 - .030 * s ** .8, TK + .046 + .044 * s ** .8 + .016 * np.exp(-np.abs(U / 24) ** 1.5); T_ = t0 + (t1 - t0) * V; p = lamina(c.punto(h, T_, c.raggio(h, T_) + .0090 - fi + .0100 * liscio(V, .25, .85) * s ** .5 + .0035 * liscio(V, .3, .9) * (1 - s) + .0060 * campana(U, 0, 14) * V), 'su', dict(su=.0028), fuori=gi, mat_orlo='acciaio_scuro', nome='gam_lama_giu'); T = tela.Tela(p); y1 = p.metri[..., 1].max(); [T.ribattino(x, y1 - .034, .0030, mat='ottone') for x in (-.046, .046)]; o.append(p.osso('LeftLeg'))
    return o, coppa()
def coppa():
    """coppa con cresta e ala esterna in una superficie sola"""
    us = np.r_[-104, -84, -62, -42, -24, -10, 0, 10, 24, 42, 62, 80]; vs = np.r_[-1, -.80, -.48, -.17, 0, .17, .48, .80, 1]; ala = [(.0015, .015), (.0095, .031), (.0165, .046), (.0200, .060)]; HA = [.0415, .0485, .0530, .0450]; m = len(us); nu = m + len(ala); xc = .1445; w = .0700; P = np.zeros((len(vs), nu, 3)); D_ = curva([-1, -.5, 0, .5, 1], [.0635, .0757, .0822, .0842, .0780])
    for j in range(nu):
        a = rad(us[min(j, m - 1)]); k = j - m; s = abs(np.degrees(a)); H = HA[k] if k >= 0 else np.interp(s, [0, 30, 60, 84, 104], [.0570, .0562, .0495, .0395, .0300]) + .0060 * np.exp(-(s / 17) ** 1.5)
        for i, v in enumerate(vs):
            d = D_(v); ww = w * (1 - .10 * v * v); cr = .0165 * (1 - .65 * v * v) * max(0, 1 - s / 58) ** 1.9; q = np.array([xc - .20 * H * v * (1 if v < 0 else liscio(-np.sin(a), -.5, .5)) + ww * np.sign(np.sin(a)) * abs(np.sin(a)) ** .92, K[1] - (d + (cr if s <= 90 else 0)) * np.cos(a), K[2] - .004 + H * v]); f = .0065 * max(0, 1 - abs(v) / .48)       # piega centrale dell'ala
            if 40 < us[min(j, m - 1)] and k < 0: q[0] += f * liscio(us[j], 40, 90)
            if k >= 0: q += [ala[k][0] + f - .005 * abs(v) ** 2, ala[k][1] - .016 * abs(v) ** 2.6 * (k + 1) / 4, 0]
            P[i, j] = q
    p = lamina(P, orlo=.0030, interno=1, fuori=lambda P: np.stack([np.full(P.shape[:-1], xc), np.minimum(P[..., 1] + .03, K[1] + .02), np.full(P.shape[:-1], K[2])], -1), nome='gam_ginocchiello'); ce = np.array([p.V[list(f)].mean(0) for f in p.F]); q = filtra(p, (p.tipo < 2) | ((ce[:, 0] > xc + .055) & (ce[:, 1] > K[1] - .012))); return q.osso('LeftGinocchio')
def ferri_ginocchio(p):
    """perni d'ottone e cinghia dietro"""
    o = []; G = p.griglia; N = p.norm
    for i, (r, k) in enumerate(((4, 1), (4, 11))): o.append(perno(G[r, k] - N[r, k] * .0004, N[r, k], nome=f'gam_perno{i}').osso('LeftGinocchio'))
    c = gamba(); th = rad(np.linspace(100, 262, 8)); t = TK + .012 * np.sin((th - rad(100)) / rad(162) * np.pi); C = c.punto(th, t, c.raggio(th, t) + np.interp(np.degrees(th), [100, 125, 240, 262], [.019, .0085, .0085, .012])); return o + cinghia(C, C - gi(C), .019, 'gam_cinghia_g', 'LeftGinocchio', fibbia_a=.22, coda=.042, passante=False)

# ------------------------------------------------------------------ schiniere
SU = curva([-180, -130, -88, -45, 0, 45, 88, 130, 180], [.460, .468, .490, .497, .497, .497, .492, .470, .460]); GIU = curva([-180, -140, -92, -45, 0, 45, 88, 140, 180], [.082, .079, .078, .098, .123, .092, .064, .076, .082])
def polpa(U, z):
    """distanza dalla pelle dello schiniere: polpaccio pieno, caviglia stretta, malleoli"""
    a = (U + 180) % 360 - 180; g = .0105 + .0060 * campana(z, .395, .055) * campana(np.abs(np.abs(a) - 150), 0, 45) + .0030 * campana(z, .375, .05) * campana(a, -120, 35); g = g + .0045 * campana(a, 92, 22) * campana(z, .086, .017) + .0045 * campana(a, -92, 22) * campana(z, .098, .017); return g
def schiniere():
    c = gamba(); o = []; vs = np.r_[0, .05, .13, .25, .40, .56, .70, .82, .92, 1]
    def valva(us, extra, vivi, nome, **k):
        U, V = gr(us, vs); z = GIU((U + 180) % 360 - 180) + (SU((U + 180) % 360 - 180) - GIU((U + 180) % 360 - 180)) * V; T_ = tz(z); s = 5 * np.sin((z - .1) / .38 * 2 * np.pi) * liscio(np.abs(U), 60, 0) * (np.abs(U) < 90); h = rad(U + s); r = np.maximum(c.raggio(h, T_), .0255) + polpa(U, z) + extra + (.0050 + .0075 * campana(U, 0, 36)) * liscio(V, .16, 0) + .0030 * liscio(V, .93, 1) + .0040 * spigolo(np.abs((U + 180) % 360 - 180), 180, 34) * liscio(z, .34, .22); sp = np.where(np.abs(U) < 90, spigolo(U, 0, 34) ** 1.2 * (.0075 * liscio(z, .12, .30) + .0030), 0); r = r + sp; return lamina(c.punto(h, T_, r), vivi, fuori=gi, nome=nome, **k).osso('LeftLeg')
    f = valva(np.r_[-92, -76, -58, -40, -24, -10, 0, 10, 24, 40, 58, 76, 92.], .0024, 'su giu sx dx', 'gam_schiniere', orlo=dict(su=.0030, giu=.0032)); b = valva(np.r_[86, 102, 120, 140, 160, 180, 200, 220, 240, 258, 274.], 0, 'su giu', 'gam_polpaccio', orlo=dict(su=.0030, giu=.0032)); o += [f, b]
    for p in (f, b):
        T = tela.Tela(p, passo=.0005); Y = p.metri[..., 1]; x0, x1 = p.metri[..., 0].min(1), p.metri[..., 0].max(1); yy = Y.mean(1); q = p is f
        for k in (0, 1): lx = lambda y, d: np.interp(y, yy, x1 if k else x0) - (1 if k else -1) * d; T.linea([(lx(y, .009), y) for y in np.linspace(.004, yy[-1] - .004, 24)], .0018, -.0005); [T.ribattino(lx(y, .0045), y, .0026, mat='ottone') for y in (.03, yy[-1] - .03)]
        T.linea([(x, .013 + np.interp(x, p.metri[1, :, 0], Y[1] - Y[1].mean()) * 0) for x in np.linspace(x0[1] + .01, x1[1] - .01, 9)], .0020, -.0005); chiaro(p, T, .50); fango(p, T)
    for i, z in enumerate((.185, .425)):
        a = rad(90); t = tz(z); C = c.punto(a, t, c.raggio(a, t) + polpa(90, z) + .0030); N = nz(C - gi(C[None])[0]); d = nz(c._i(c.T, t)); o.append(cerniera(C, N, d, f'gam_cerniera_s{i}').osso('LeftLeg'))
        th = rad(np.linspace(-72, -168, 7)); t = tz(z - .012); r = np.maximum(c.raggio(th, t), .0255) + polpa(np.degrees(th), z - .012) + np.interp(np.degrees(-th), [72, 88, 98, 150, 168], [.0030, .0032, .0010, .0002, -.0012]) + np.where(np.degrees(-th) < 40, 0, 0); C = c.punto(th, t, r); o += cinghia(C, C - gi(C), .018, f'gam_cinghia_s{i}', 'LeftLeg', fibbia_a=.22, coda=.040, passante=i == 1)
    return o

# ------------------------------------------------------------------ scarpa
COLLO_F = np.array([(-.2440, .010), (-.2470, .021), (-.2300, .035), (-.1750, .050), (-.1280, .067), (-.0930, .085), (-.0680, .110), (-.0490, .155)])   # profilo davanti (y, z), dalla punta al collo del piede
COLLO_B = np.array([(.0640, .010), (.0680, .026), (.0665, .048), (.0610, .068), (.0540, .088), (.0480, .106), (.0440, .128), (.0430, .155)])
MEZZA = [(.0535, .0405, .0360), (.0560, .0425, .0385), (.0450, .0400, .0375), (.0330, .0365, .0365), (.030, .0350, .0350), (.031, .0345, .0345), (.0320, .0320, .0320), (.0325, .0325, .0325)]     # mezza larghezza: pianta, arco, tallone
def cx(y, z): y = np.asarray(y, float); return curva([-.25, -.215, -.17, -.12, -.06, 0, .07], [.1790, .1840, .1935, .1985, .1990, .1960, .1915])(y) - .0030 * liscio(z, .03, .08) * liscio(-y, .03, .10)
def scarpa_sup(lv, s, gonfia=0.):
    """scarpa di cuoio: livello lv 0..7 (suola -> caviglia), giro s (0 punta, pi tallone, + = fuori)"""
    lv, s = np.broadcast_arrays(np.asarray(lv, float), np.asarray(s, float)); k = np.arange(8.); I = lambda A: curva(k, A)(lv); yf, zf, yb, zb = I(COLLO_F[:, 0]) - gonfia, I(COLLO_F[:, 1]), I(COLLO_B[:, 0]) + gonfia, I(COLLO_B[:, 1]); u = .5 - .5 * np.cos(s); y = yf + (yb - yf) * u; z = zf + (zb - zf) * u; W = np.stack([I([m[j] for m in MEZZA]) for j in range(3)], -1); yq = np.clip((y + .14) / .17, 0, 1); w = np.where(y < -.05, W[..., 0] + (W[..., 1] - W[..., 0]) * liscio(y, -.14, -.05), W[..., 1] + (W[..., 2] - W[..., 1]) * liscio(y, -.05, .03)); n = 2.5 - .42 * liscio(u, .5, 0); hw = (w + gonfia) * np.clip(1 - np.abs(2 * u - 1) ** n, 0, 1) ** (1 / n); return np.stack([cx(y, z) + hw * np.sign(np.sin(s)), y, z], -1)
def _raggi_scarpa():
    if 's' not in _c: s = np.linspace(0, 2 * np.pi, 97)[:-1]; S, LV = gr(s, np.linspace(0, 7, 61)); P = scarpa_sup(LV, S); n = len(s); i = np.arange(P.shape[0] * n).reshape(P.shape[0], n); a, b = i[:-1], i[1:]; F = np.stack([a, np.roll(a, -1, 1), np.roll(b, -1, 1), b], -1).reshape(-1, 4); _c['s'] = Raggi(P.reshape(-1, 3), F)
    return _c['s']
DORSO = curva(np.r_[0, np.cumsum(np.linalg.norm(np.diff(COLLO_F[2:], axis=0), axis=1))], np.arange(2, 8.))
def centina(q, a, gap):
    """arco del dorso del piede: q = (y in alto, y in basso), a da 0 (dentro, a terra) a pi (fuori, a terra). Raggio dal centro del piede alla scarpa di cuoio + gap"""
    yt, yb = q; zt = np.interp(-np.asarray(yt), -COLLO_F[2:, 0][::-1] * 1.0 if False else -COLLO_F[2:, 0][::-1], COLLO_F[2:, 1][::-1]) if False else np.interp(np.asarray(yt), COLLO_F[2:, 0], COLLO_F[2:, 1]); z0 = .0125; dy, dz = yt - yb, zt - z0; l = np.hypot(dy, dz); e = np.stack([0 * dy, dy / l, dz / l], -1); O = np.stack([cx(yb, z0), np.broadcast_to(yb, dy.shape), np.full(dy.shape, z0)], -1); D = np.cos(np.pi - a)[..., None] * np.array([1., 0, 0]) + np.sin(a)[..., None] * e; r = _raggi_scarpa().distanza(O, D, .3).reshape(a.shape); return O, D, r, gap
def scarpa():
    o = []; gap = .0030
    # cuoio + suola + tacco
    n = 14; s = np.linspace(0, 2 * np.pi, n, endpoint=False); S, LV = gr(s, np.r_[0, 1.3, 2.8, 4.2, 5.6, 7]); P = scarpa_sup(LV, S); N_ = L.normali_griglia(P, True); N_ = N_ * np.sign(((P - np.stack([cx(P[..., 1], P[..., 2]), np.clip(P[..., 1], -.15, .02), np.full(P.shape[:-1], .03)], -1)) * N_).sum()); P = P - N_ * np.array([.0005, .0022, .0028, .0030, .0022, .0010])[:, None, None]; p = L.piastra(P, chiuso_u=True, interno=0, sp=.0024, fuori=lambda P: np.stack([cx(P[..., 1], P[..., 2]), np.clip(P[..., 1], -.20, .03), np.full(P.shape[:-1], .03)], -1), mat='cuoio', nome='gam_scarpa'); p = filtra(p, p.tipo == 0); tw = liscio(-p.V[:, 1], .142, .180); lg = liscio(p.V[:, 2], .080, .135); o.append(p.pesi(LeftFoot=(1 - tw) * (1 - lg), LeftToeBase=tw * (1 - lg), LeftLeg=lg)); T = tela.Tela(p, passo=.0006)
    ys = np.r_[-.2470, -.2425, -.2300, -.205, -.170, -.130, -.085, -.045, -.0065, -.0055, .025, .052, .0665, .0705]; yn = (ys - ys[0]) / (ys[-1] - ys[0]); hw = np.where(ys < -.05, .0560 + (.0425 - .0560) * liscio(ys, -.14, -.05), .0425 + (.0385 - .0425) * liscio(ys, -.05, .03)) + .0040; e = 2.5 - .42 * liscio(yn, .5, 0); hw = hw * np.clip(1 - np.abs(2 * yn - 1) ** e, 0, 1) ** (1 / e); zb = np.where((ys > -.075) & (ys < -.006), .0062 * liscio(ys, -.085, -.045), 0.); m = len(ys); giro = [(i, 1) for i in range(m)] + [(i, -1) for i in range(m - 2, 0, -1)]; xy = np.array([(float(cx(ys[i], .01)) + g * hw[i], ys[i]) for i, g in giro]); z_ = np.array([zb[i] for i, _ in giro]); q = len(giro); ce = np.stack([cx(np.clip(xy[:, 1], -.2, .03), .01), np.clip(xy[:, 1], -.2, .03)], 1); den = xy + nz(ce - xy) * .0075; V = np.concatenate([np.c_[xy + nz(ce - xy) * .0012, z_], np.c_[xy, np.minimum(z_ + .0085, .0105)], np.c_[den, np.full(q, .0128)]]); F, UV, l = [], [], np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[xy, xy[:1]], axis=0), axis=1))]
    for i in range(q):
        j = (i + 1) % q
        for r, (h0, h1) in enumerate(((0, .009), (.009, .016))): F.append((r * q + i, r * q + j, (r + 1) * q + j, (r + 1) * q + i)); UV += [(l[i], h0), (l[i + 1], h0), (l[i + 1], h1), (l[i], h1)]
    sx = lambda i: i if i in (0, m - 1) else q - i
    for i in range(m - 1): f = [i, sx(i), sx(i + 1), i + 1]; f = [x for k, x in enumerate(f) if x not in f[:k]]; F.append(tuple(f)); UV += [(xy[x, 0] + .1, xy[x, 1] - .1) for x in f]
    su = L.Pezzo(V, F, UV, np.zeros(len(F)), 'cuoio', 'gam_suola'); a, b, d = (V[F[0][k]] for k in (0, 1, 3)); 
    if np.cross(b - a, d - a) @ (np.r_[xy[0] - ce[0], 0]) < 0: L._rovescia(su)
    su = L.salda(su); tw = liscio(-su.V[:, 1], .142, .180); su.pesi(LeftFoot=1 - tw, LeftToeBase=tw); o.append(su)
    # puntale: raggi dal centro della punta, costola che scende fino in punta
    A = np.pi * np.r_[0, .08, .19, .31, .42, .52, .62, .73, .84, .93, 1]; B = rad(np.r_[92, 82, 66, 47, 27, 10, .8]); Oq = np.array([.1905, -.176, .0125]); tip = np.array([.1790, -.2480, .0165]); ax = nz(tip - Oq); a, b = gr(A, B); e1 = np.array([1., 0, 0]); e1 = nz(e1 - ax * (e1 @ ax)); e2 = np.array([0, 0, 1.]); e2 = nz(e2 - ax * (e2 @ ax)); mm = np.degrees(b); b = b + rad(20) * (1 - np.sin(a)) ** 2 * liscio(mm, 60, 92) + rad(9) * campana(a, np.pi * .52, .30) * (mm > 88); D = np.cos(b)[..., None] * ax + np.sin(b)[..., None] * (np.cos(np.pi - a)[..., None] * e1 + np.sin(a)[..., None] * e2); r = _raggi_scarpa().distanza(np.broadcast_to(Oq, D.shape), D, .3).reshape(a.shape)
    r = np.where(np.isfinite(r), r, .055); cr = .0085 * spigolo(a / np.pi, .52, .19) * np.sin(b); r = r + .0042 + .0024 * liscio(np.degrees(b), 70, 92) + cr + .0035 * campana(b, 0, .35); P = Oq + D * r[..., None]; P[..., 2] = np.maximum(P[..., 2], .0118 + .0075 * (1 - np.sin(a)) ** 3 * liscio(mm, 62, 92)); p = lamina(P, 'giu sx dx', dict(giu=.0030, sx=.0020, dx=.0020), fuori=Oq, nome='gam_puntale').osso('LeftToeBase'); o.append(p); T = tela.Tela(p); ferro_scarpa(p, T); q = p.metri; ym_ = q[:, :, 1]; T.linea([(q[1, j, 0], q[0, j, 1] + .011) for j in range(1, 10)], .0030, .0009); T.linea([(q[1, j, 0], q[0, j, 1] + .017) for j in range(1, 10)], .0020, -.0004); [T.ribattino(x, .010, .0028, mat='ottone') for x in (p.metri[0, 1, 0] + .012, p.metri[0, -2, 0] - .012)]
    # sei lame: la davanti copre quella dietro
    yt = np.r_[-.188, -.166, -.146, -.1265, -.1085, -.0920, -.0775, -.0665]; yb = np.r_[-.170, -.146, -.120, -.094, -.068, -.042, -.018, .004]; a0 = np.pi * np.r_[0, .10, .24, .39, .52, .65, .78, .91, 1]
    for i in range(6):
        a, v = gr(a0, np.r_[0, .55, 1]); f = (-.35 if i else -.52) * (1 - v) + v; k = np.minimum(i + 1 + f, 6.55); qt, qb = np.interp(k, np.arange(8), yt), np.interp(k, np.arange(8), yb); pu = campana(a, np.pi * .52, .24) * liscio(v, .5, 1); qt = qt + (.0065 if i < 5 else 0) * pu; O, D, r, _ = centina((qt, qb), a, 0); r = np.where(np.isfinite(r), r, .045); r = r + .0016 + .0036 * v + .0070 * spigolo(a / np.pi, .52, .22); P = O + D * r[..., None]; P[..., 2] = np.maximum(P[..., 2], .0132); C_ = O.copy(); p = lamina(P, 'su', dict(su=.0018), seg=2, fuori=lambda P, C_=C_: C_, nome=f'gam_lamas{i}').osso('LeftFoot'); T = tela.Tela(p); ferro_scarpa(p, T); y1 = p.metri[..., 1].max(); [T.ribattino(x, y1 * .72, .0024, mat='ottone') for x in (p.metri[1, 0, 0] + .010, p.metri[1, -1, 0] - .010)]; o.append(p)
    # tallone
    s = rad(np.r_[92, 108, 126, 144, 162, 180, 198, 216, 234, 252, 268]); S, V = gr(s, np.r_[0, .33, .72, 1]); alto = 3.75 - 1.1 * np.abs((S - np.pi) / rad(88)) ** 1.6; LV = .18 + (alto - .18) * V; P = scarpa_sup(LV, S, .0052 + .0030 * campana(V, .30, .22) * 0 ); P[..., 2] = np.maximum(P[..., 2], .0122); p = lamina(P, 'su sx dx', dict(su=.0020, sx=.0018, dx=.0018), mat_orlo='acciaio_scuro', fuori=lambda P: np.stack([np.full(P.shape[:-1], .194), np.minimum(P[..., 1], .01), np.full(P.shape[:-1], .03)], -1), nome='gam_tallone').osso('LeftFoot'); T = tela.Tela(p); ferro_scarpa(p, T); w = p.metri[0, -1, 0]; [T.ribattino(s_ * (w - .012), .018, .0030, mat='ottone') for s_ in (-1, 1)]; o.append(p)
    # cinghia sotto l'arco: scende dai due lati e passa sotto la suola
    y = -.030; lv = np.r_[2.6, 1.7, .9, .1]; Pd = scarpa_sup(lv, np.full(4, np.arccos(1 - 2 * .70)), .0082); Ps = scarpa_sup(lv, np.full(4, 2 * np.pi - np.arccos(1 - 2 * .70)), .0082); C = np.concatenate([Pd, [[Pd[-1, 0] - .004, Pd[-1, 1], .0045], [Ps[-1, 0] + .004, Ps[-1, 1], .0045]], Ps[::-1]]); N = C - np.array([.1965, 0, .032]); N[:, 1] = 0; o += cinghia(C, N, .015, 'gam_cinghia_p', 'LeftFoot', fibbia_a=.10, coda=.030, passante=False); return o
def ferro_scarpa(p, T): chiaro(p, T, .62); fango(p, T, .080)

# ------------------------------------------------------------------ brache
def brache():
    """calzabraca di lana in un foglio solo: due gambe cucite al cavallo, dalla vita alla caviglia"""
    c = gamba(); n = 16; m = 13; R = L.corpo()['alberi']['tutto']; ang = rad(-45 + 22.5 * np.arange(n)); zc = [.880, .815, .745, .670, .615, .588, .566, .545, .520, .490, .455, .37]; ze = [.945, .980, 1.045]
    V, UV = [], []; righe = []
    def pelvi(z, gioco):
        h = np.linspace(0, np.pi, m); D = np.stack([np.sin(h), -np.cos(h), 0 * h], -1); O = np.tile([0, -.010, z], (m, 1)); O[:, 0] = 0; r = R.distanza(O + [1e-4, 0, 0], D, .4); r = np.where(np.isfinite(r), r, .15); r = np.convolve(np.r_[r[2:0:-1], r, r[-2:-4:-1]], [.1, .2, .4, .2, .1], 'valid'); return O + D * (r + gioco)[:, None]
    for z in ze[::-1]: righe.append(pelvi(z, .014))
    cav = righe[-1]; y0, y1 = cav[0, 1], cav[-1, 1]; interni = np.stack([np.zeros(3), y1 + (y0 - y1) * np.array([.27, .5, .73]), np.array([.920, .912, .920])], 1); righe[-1] = np.concatenate([cav, interni])
    for i, z in enumerate(zc):
        t = tz(z); g = (.0075 + .0045 * float(liscio(z, .80, .87)) if z > .47 else .0045) + .0020 * np.sin(ang * 3 + z * 30) * (z > .47) - .0025 * (z < .46); g = g + (.0045 * np.sin((z - .50) * 190) * campana(sm(ang - np.pi), 0, .9) * campana(z, .555, .05)); r = c.raggio(ang, np.full(n, t)) + g; P = c.punto(ang, np.full(n, t), r); P[:, 0] = np.maximum(P[:, 0], .006); righe.append(P)
    F, U = [], []; ini = np.cumsum([0] + [len(r) for r in righe]); V = np.concatenate(righe); mt = []                    # sviluppo in metri: cucitura di taglio all'interno coscia (colonna 14)
    ycum = 0.
    for i, r in enumerate(righe):
        if i: ycum -= np.linalg.norm(righe[i][3:9] - righe[i - 1][3:9], axis=1).mean()
        ord_ = list(range(14, n)) + list(range(0, 15)) if len(r) == n else None; s = r[ord_] if ord_ else r; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(s, axis=0), axis=1))]; ctr = l[2 + 6] if ord_ else l[6]; mt.append((l - ctr, ycum))
    def uv(i, k, fine):                                                      # k colonna 0..n-1; fine = la colonna 14 presa dal lato di arrivo
        l, y = mt[i]; return (l[k] if len(righe[i]) < n else l[(k + 2) if k < 14 else (16 if fine else k - 14)], y)
    Rb = Raggi(L.corpo()['V'], L.corpo()['Fc'])
    for _ in range(5):                                                      # dove il corpo sporge dal foglio, il foglio si allarga
        for i in range(len(righe) - 1):
            a, b = V[ini[i]:ini[i + 1]], V[ini[i + 1]:ini[i + 1] + (len(righe[i + 1]) if i + 2 < len(ini) else n)]; kk = range(n if len(a) == n else m - 1)
            for k in kk:
                q = [ini[i] + k, ini[i] + (k + 1) % n, ini[i + 1] + (k + 1) % n, ini[i + 1] + k]; Q = V[q]; no = nz(np.cross(Q[2] - Q[0], Q[3] - Q[1])); cg = Q.mean(0); no = no if no @ (cg - np.array([.10, -.01, cg[2]])) > 0 else -no; d = Rb.distanza(cg[None] - no * .004, no[None], .035)[0]
                if np.isfinite(d) and i < len(righe) - 3: V[q] += no * (d + .001) * .8 * (np.abs(V[q][:, :1]) > .02)
    for i in range(len(righe) - 1):
        for k in range(n if len(righe[i]) == n else m - 1):
            k2 = (k + 1) % n; f = (ini[i] + k, ini[i] + k2, ini[i + 1] + k2, ini[i + 1] + k); F.append(f); U += [uv(i, k, False), uv(i, k2, k2 == 14), uv(i + 1, k2, k2 == 14), uv(i + 1, k, False)]
    U = np.array(U); a, b, d = (V[F[40][k]] for k in (0, 1, 3)); p = L.Pezzo(V, F, U, np.zeros(len(F)), 'lana_scura', 'x')
    if np.cross(b - a, d - a) @ (a - np.array([.12, 0, a[2]])) < 0: L._rovescia(p)
    q = L.Pezzo(p.V * [-1, 1, 1], p.F, p.UV * [-1, 1] - [.62, 0], p.tipo, 'lana_scura', 'y'); L._rovescia(q); w = L.unisci([p, q], 'gam_brache'); w.isola[:] = 0; w = L.salda(w, 1e-5); W = L.pesi_dal_corpo(w.V, ['Hips', 'LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg'], vicini=20, sfuma=.03, liscia=2, F=w.F); w.pesi(**W); w.foglio = 'B'; w.densita = .7; w.angolo = 80
    T = tela.Tela(w, passo=.0012); 
    for s, x in ((1, 0), (-1, -.62)):                                        # cucitura dietro, pieghe orizzontali dietro il ginocchio
        d = [(x + s * (mt[i][0][12] if len(righe[i]) == n else mt[i][0][9]), mt[i][1]) for i in range(len(righe))]; T.linea(d, .005, -.0012); T.cucitura([(a + s * .005, b) for a, b in d], .012, .008, .0010, mat='corda', solco=False)
    X, Y = T.X, T.Y; yk = np.interp(.555, [r[3:9, 2].mean() for r in righe][::-1], [m_[1] for m_ in mt][::-1]); pi = macchie(T, (9, 26, 1), 3, 4); T.alza(.0036 * (np.abs((pi * 6) % 1 - .5) * 2 - .5) * np.exp(-((Y - yk) / .10) ** 2)); T.alza(.0030 * (macchie(T, (16, 5, 1), 3, 8) - .5) * 2); return [w]

def destro(p):
    """ginocchiello destro: stessa forma, texture sua (consumato e lucido davanti: mille inchini)"""
    q = L.specchia(p, 'gam_ginocchiello_dx'); q.specchio_di = None; q.tele = None; q.metri, q.griglia = p.metri, p.griglia; return q
def disegna_coppa(p, dx):
    """scanalature a ventaglio sull'ala; sinistro: colpi parati in diagonale; destro: metallo nudo e lucido davanti, righe orizzontali fitte (mille inchini)"""
    T = tela.Tela(p, passo=.0004); xm, ym = p.metri[4, 6]; x1 = p.metri[4, 11, 0]; x2 = p.metri[4, -1, 0]; g = np.random.default_rng(4 if dx else 9)
    for k in (-.80, -.46, .46, .80): u = np.linspace(.10, .90, 10); T.linea([(x1 + (x2 - x1) * a, ym + k * a ** .8 * .050) for a in u], .0052, .0012)          # costole a ventaglio, a sbalzo
    d = np.sqrt(((T.X - xm) / .036) ** 2 + ((T.Y - ym + .004) / .042) ** 2); m = macchie(T, 60, 3, 12)
    if dx:
        k = liscio(1.30 - d - .6 * (m - .5), .05, .70); T.maschera('lama', k * .45); T.colore((.90, .875, .82), k * .80); T.alza(-.0006 * np.exp(-(((T.X - xm - .016) / .016) ** 2 + ((T.Y - ym - .016) / .012) ** 2)))
        for i in range(34): x0, y0 = xm + g.normal(0, .016), ym - .006 + g.normal(0, .018); l = g.uniform(.008, .026); T.linea([(x0 - l / 2, y0 + g.normal(0, .001)), (x0 + l / 2, y0 + g.normal(0, .002))], .0006, -.00013)
    else:
        for i in range(5): x0, y0 = xm + g.normal(0, .024), ym + g.normal(0, .024); l = g.uniform(.014, .036); T.linea([(x0 - l / 2, y0 + l * .35), (x0 + l / 2, y0 - l * .35)], .0008, -.0003)
    return p
def ginocchio(): lame, cop = ginocchiello(); return lame + ferri_ginocchio(cop) + [cop]
GRUPPI = dict(cosciale=cosciale, ginocchio=ginocchio, schiniere=schiniere, scarpa=scarpa, brache=brache)
def monta(g):
    cop = g['ginocchio'][-1]; s = g['cosciale'] + g['ginocchio'][:-1] + g['schiniere'] + g['scarpa']; [setattr(x, 'densita', .7) for x in s if 'cinghia' in x.nome]; d = [L.specchia(x) for x in s]; cop.tele = None; cdx = destro(cop); disegna_coppa(cop, False); disegna_coppa(cdx, True); tutti = g['brache'] + s + [cop] + d + [cdx]; [[v.__dict__.pop(k, None) for k in ('X', 'Y')] for x in tutti for v in (getattr(x, 'tele', None) or {}).values()]; return tutti
def costruisci(): return monta({k: f() for k, f in GRUPPI.items()})
if __name__ == '__main__':
    import time, parti_io as IO; t0 = time.time(); pz = costruisci(); print(sum(p.tri() for p in pz), 'triangoli', round(time.time() - t0, 1), 's')
    for p in pz:
        if '_dx' not in p.nome: print('  ', p.nome, p.tri(), end=';')
    IO.salva('gambe', pz)
    if 'no' not in sys.argv:
        from vedi import vedi; ce = (.0, 0, .48); vedi(pz, 'prove/gambe_giro.png', [dict(az=a, el=5, centro=ce, alto=1.05, nome=str(a)) for a in (0, 40, 90, 180, 215, 270)], corpo=False, w=330, h=620, colonne=6)
