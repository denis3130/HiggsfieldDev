# busto.py: corazza lombarda 1415-1425 (petto, panziera, dorso a tre piastre), falde, scarselle, bretelle, farsetto. Superfici comuni da misure.py.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np, lamiera as L, misure as M, tela, scheletro as SC
from lamiera import rad, liscio, campana, curva, nz
Y0 = M.Y0
gr = lambda u, v: np.meshgrid(u, v)
asse = lambda P: np.stack([P[..., 0] * 0, np.full(P.shape[:-1], Y0), P[..., 2]], -1)
def sega(a): return np.degrees(np.arctan2(np.sin(a), np.cos(a)))                     # gradi con segno, 0 davanti, + sua sinistra
def fiamma(x, h, w=.0120): return h * np.exp(-(np.abs(x) / w) ** 1.05)                # punta a fiamma: h alta, larga circa 2.4 w
# ------------------------------------------------------------------ attrezzi
def sfoltisci(pz, tieni):
    """butta le facce non volute e i vertici rimasti soli"""
    ini = np.cumsum([0] + [len(f) for f in pz.F]); k = np.where(tieni)[0]; UV = np.concatenate([pz.UV[ini[i]:ini[i + 1]] for i in k]); F = [pz.F[i] for i in k]; u = np.unique(np.concatenate([np.array(f) for f in F])); m = -np.ones(len(pz.V), int); m[u] = np.arange(len(u)); pz.V = pz.V[u]; pz.F = [tuple(int(m[i]) for i in f) for f in F]; pz.UV = UV; pz.tipo = pz.tipo[k]; pz.mat = pz.mat[k]; pz.isola = pz.isola[k]; pz.W = {n: w[u] for n, w in pz.W.items()}; return pz
def lama(P, sp=.0024, orlo=0, seg=4, via=(), anello=1, mat='acciaio', nome='', fuori=asse, nascondi=None, uv=None):
    """piastra con i lati in `via` senza bordo né interno (stanno sotto altre piastre): niente triangoli che non si vedono. anello: righe di interno vicino al bordo (None = tutto)"""
    nv, nu = P.shape[:2]; f = 1.0 if anello is None else (anello / (min(nv, nu) / 2) if anello else 0); vecchia = L.metri_griglia
    if uv is not None: L.metri_griglia = lambda P, *k: np.stack(uv, -1)
    try: pz = L.piastra(P, sp=sp, orlo=orlo, seg=seg, interno=f, fuori=fuori, mat=mat, nome=nome)
    finally: L.metri_griglia = vecchia
    m = 2 * (nu - 1) + 2 * (nv - 1); lato = np.array(['giu'] * (nu - 1) + ['dx'] * (nv - 1) + ['su'] * (nu - 1) + ['sx'] * (nv - 1)); q = (nv - 1) * (nu - 1); r = orlo if isinstance(orlo, (int, float)) else max(orlo.values()); k_ = seg if r > 0 else 2
    t = np.ones(len(pz.F), bool); i, k = np.divmod(np.arange(q), nu - 1)
    if nascondi is not None: t[:q] = ~nascondi[i, k]
    bordo = ~np.isin(lato, list(via)); t[q:q + k_ * m] = np.tile(bordo, k_)
    if f > 0:
        prof = max(1, int(round((min(nv, nu) / 2) * f))) if f < 1 else 10 ** 6; I, K = np.meshgrid(np.arange(nv), np.arange(nu), indexing='ij'); ti = np.minimum.reduce([I, nv - 1 - I, K, nu - 1 - K]) <= prof; fc = ti[:-1, :-1] & ti[:-1, 1:] & ti[1:, 1:] & ti[1:, :-1]; i, k = np.where(fc); n2 = len(i); s = np.zeros(n2, bool)
        for l_, d in (('giu', i), ('su', nv - 2 - i), ('sx', k), ('dx', nu - 2 - k)):
            if l_ not in via or f == 1.0: s |= d < prof
        t[q + k_ * m:q + k_ * m + n2] = s; t[q + k_ * m + n2:] = bordo; assert len(t) == q + k_ * m + n2 + m, (len(t), q, k_ * m, n2, m)
    return sfoltisci(pz, t)
def striscia(C, N, larg, sp=.003, mat='cuoio', nome='', tappi=(1, 1), prof=None, smusso=.0016):
    """cinghia leggera: profilo aperto sotto (appoggia sul ferro)"""
    C, N = np.asarray(C, float), nz(N); n = len(C); t = nz(np.gradient(C, axis=0)); N = nz(N - t * (N * t).sum(1, keepdims=True)); b = np.cross(t, N); w = np.broadcast_to(np.asarray(larg, float), (n,)) / 2; prof = prof or [(-1, 0, 0), (-1, smusso, sp), (1, -smusso, sp), (1, 0, 0)]; R = np.stack([C + b * (w * a + d)[:, None] + N * h for a, d, h in prof], 1); k_ = len(prof); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; pl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R[n // 2], axis=0), axis=1))]; pl -= pl[-1] / 2; F, UV = [], []
    for i in range(n - 1):
        for k in range(k_ - 1): F.append((i * k_ + k, (i + 1) * k_ + k, (i + 1) * k_ + k + 1, i * k_ + k + 1)); UV += [(pl[k], l[i]), (pl[k], l[i + 1]), (pl[k + 1], l[i + 1]), (pl[k + 1], l[i])]
    for i, ve in ((0, 0), (n - 1, 1)):
        if tappi[ve]: f = [i * k_ + k for k in range(k_)]; f = f if ve else f[::-1]; F.append(tuple(f)); UV += [(pl[x % k_], l[i] + (.003 if ve else -.003) * (0 < x % k_ < k_ - 1)) for x in f]
    pz = L.Pezzo(R.reshape(-1, 3), F, UV, np.zeros(len(F)), mat, nome); f = pz.F[1 if k_ == 4 else k_ // 2]; n0 = np.cross(pz.V[f[1]] - pz.V[f[0]], pz.V[f[3]] - pz.V[f[0]])
    if n0 @ N[0] < 0: L._rovescia(pz)
    pz.angolo = 50; return pz
def tubetto(C, r, lati, N, chiuso=False, mat='ottone'): return L.tubo(C, r, lati, chiuso=chiuso, tappi=False, mat=mat, su=N)
def fibbia(c, n, t, larg, r=.0021):
    """telaio a D bombato + ardiglione, 100 triangoli"""
    n = nz(n); t = nz(t - n * (t @ n)); b = np.cross(t, n); w, h = larg / 2 + .0040, larg * .46; x = w * np.array([1, .90, .55, -.55, -.90, -1, -1, -.90, -.55, .55, .90, 1]); y = h * np.array([.52, .88, 1, 1, .88, .52, -.52, -.88, -1, -1, -.88, -.52]); tel = tubetto(c + b * x[:, None] + t * y[:, None] + n * (.0016 + .0012 * (1 - (x / w) ** 2))[:, None], r, 4, n, True); u = np.array([-.8, .1, 1.12]); ard = tubetto(c + t * (u * h)[:, None] + n * np.array([.0030, .0052, .0044])[:, None], np.array([.0019, .0018, .0012]), 3, n); return [tel, ard]
def cinghia(C, N, larg=.020, sp=.0030, fib=.5, coda=.040, nome='', tappi=(1, 1)):
    """cinghia con fibbia, coda con la punta, passante: tutto in un pezzo"""
    C, N = np.asarray(C, float), nz(N); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; at = lambda s_: (np.stack([np.interp(s_, l, C[:, k]) for k in range(3)], -1), nz(np.stack([np.interp(s_, l, N[:, k]) for k in range(3)], -1))); y1 = l[-1]; fine_ = y1 if fib is None else min(y1, fib * y1 + .55 * coda); k = np.r_[np.where(l < fine_ - .002)[0]]; Cs, Ns = at(np.r_[l[k], fine_]); st = striscia(Cs, Ns, larg, sp, nome=nome, tappi=tappi); T = tela.Tela(st, passo=.0004)
    for s in (-1, 1): T.cucitura([(s * (larg / 2 - .0030), .003), (s * (larg / 2 - .0030), fine_ - .003)], .0052, .0034, .0005, mat='corda')
    out = [st]
    if fib is not None:
        f = fib * y1; p, n = at(f); q, _ = at(f + .004); t = nz(q - p); u = np.linspace(0, 1, 5); s_ = np.clip(f + u * coda, 0, y1); c2, n2 = at(s_); over = np.maximum(f + u * coda - y1, 0); c2 = c2 + nz(C[-1] - C[-2]) * over[:, None]; cd = striscia(c2 + n2 * (sp * np.array([1.05, 1.05, 1.05, .62, .22]) + .0011 * np.sin(u * 3.1) + .0004)[:, None], n2, larg * .94 * np.array([1, 1, 1, .92, .30]), .0022, nome=nome + 'c', tappi=(0, 1)); T2 = tela.Tela(cd, passo=.0004); [T2.ribattino(0, .016 + i * .010, .0017, -.0014, mat='nero', sede=False) for i in range(3)]
        k = 2; b = np.cross(t, n); w = larg / 2 + .0012; h = sp * 1.05 + .0045; pc, pn = c2[k] , n2[k]; ps = striscia(pc + b * np.array([-w - .0004, -w + .001, w - .001, w + .0004])[:, None] + pn * np.array([-.001, h, h, -.001])[:, None], np.stack([-b + pn * .3, -b * .4 + pn, b * .4 + pn, b + pn * .3]), .0070, .0012, nome=nome + 'p', tappi=(0, 0)); out += [cd, ps] + fibbia(p + n * sp, n, t, larg)
    q = L.unisci(out, nome) if len(out) > 1 else st; q.angolo = 58; return q
def cordone(C, N, w, h, mat='acciaio', nome=''): a = np.linspace(0, np.pi, 5); return striscia(C, N, 2 * w, h, mat, nome, (0, 0), [(-np.cos(x), 0, h * np.sin(x) - .0006) for x in a])
def orlo_param(pts, n, peso):
    """bordo superiore (gradi, quota) ricampionato: più colonne dove `peso`(gradi) è alto"""
    p = np.asarray(pts, float); m = np.stack([p[:, 0] * .0030, p[:, 1]], 1); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(m, axis=0), axis=1))]; fa, fz = curva(l, p[:, 0]), curva(l, p[:, 1]); s = np.linspace(0, l[-1], 800); c = np.r_[0, np.cumsum((.5 * (peso(fa(s))[1:] + peso(fa(s))[:-1])) * np.diff(s))]; q = np.interp(np.linspace(0, c[-1], n), c, s); return fa(q), fz(q)
def colonne(lim, n, punte=(), passi=(.0045, .010, .018), scala=.0030):
    """colonne regolari da -lim a lim (gradi) con infittimento attorno alle punte"""
    g = [np.linspace(-lim, lim, n)]
    if len(punte): d = np.degrees(np.r_[0, passi, -np.array(passi)] * rad(1) / rad(scala) / 1) ; d = np.r_[0, passi, -np.array(passi)] / scala; q = np.concatenate([c + d for c in punte]); b = g[0]; b = b[np.min(np.abs(b[:, None] - np.array(punte)[None]), 1) > passi[-1] / scala * 1.35]; g = [np.unique(np.round(np.r_[b, q, -lim, lim], 4))]
    return g[0][np.abs(g[0]) <= lim + 1e-6]
# ------------------------------------------------------------------ superfici
LIM = 97.                                                                              # giunzione petto / dorso, gradi dal davanti
def r_petto(a, z):
    """raggio della faccia esterna del petto: più globoso di misure.busto in basso, sui fianchi sale sopra il dorso"""
    th = rad(a); q = np.abs(sega(th)); k = liscio(z, 1.11, 1.17) * liscio(z, 1.485, 1.42); tondo = .0060 * campana(q, 48, 15) * liscio(z, 1.45, 1.40); chiglia = .0095 * np.exp(-(q / 15.) ** 1.15) * k
    return M.busto(th, z) + .0125 * campana(z, 1.262, .058) * liscio(q, 88, 15) + chiglia - tondo - .0058 * campana(z, 1.136, .040) + .0045 * campana(z, 1.285, .055) * liscio(q, 55, 85) + .0048 * liscio(q, 78, 92) - .0055 * np.exp(-(((np.asarray(a) - 33) * .0032) ** 2 + (z - 1.318) ** 2) / .026 ** 2) - .0040 * np.exp(-(((np.asarray(a) - 61) * .0032) ** 2 + (z - 1.360) ** 2) / .022 ** 2)
def z_panziera(a):
    """orlo alto della panziera: basso sui fianchi, chiglia a fiamma al centro fino a 1.333"""
    x = np.abs(a) * .0032; t = x / .078; return 1.232 + .012 * (1 - np.clip(np.abs(a) / LIM, 0, 1) ** 2) + .089 * curva([0, .05, .12, .24, .40, .62, .85, 1, 3], [1, .86, .71, .53, .335, .135, .03, 0, 0])(t)
def r_dorso(ad, z):
    """ad = gradi dal centro della schiena, + verso la sua sinistra"""
    th = rad(180 - ad); q = np.abs(ad); return M.busto(th, z) + .0038 * np.exp(-(q / 7.) ** 2) * liscio(z, 1.13, 1.2) * liscio(z, 1.49, 1.44) - .0065 * campana(q, 52, 15) * liscio(z, 1.44, 1.38) + .0045 * campana(q, 34, 13) * campana(z, 1.405, .05) - .0058 * campana(z, 1.136, .040) + .0045 * campana(z, 1.285, .055) * liscio(q, 55, 80)
def P_dorso(ad, z, g): th = rad(180 - ad); r = r_dorso(ad, z) + g; return np.stack(np.broadcast_arrays(r * np.sin(th), Y0 - r * np.cos(th), z), -1)
def P_petto(a, z, g=0.): th = rad(a); r = r_petto(a, z) + g; return np.stack(np.broadcast_arrays(r * np.sin(th), Y0 - r * np.cos(th), z), -1)
def rib(T, pts, r=.0036, h=.0016, mat=None): [T.ribattino(x, y, r, h, mat=mat) for x, y in pts]
def svolgi(fun, z, lim=125.):
    """sviluppo: angolo -> metri lungo la sezione alla quota z. Le Tele di tutte le piastre usano (sviluppo dell'angolo, quota)"""
    a = np.linspace(-lim, lim, 401); P = fun(a, np.full(401, z)); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; l -= np.interp(0, a, l); return lambda x: np.interp(x, a, l)
def giunto(a, z, g):
    """superficie a cavallo della giunzione dei fianchi: petto fino a LIM, poi dorso (a con segno)"""
    a, z = np.broadcast_arrays(np.asarray(a, float), np.asarray(z, float)); s = np.sign(a); q = np.abs(a); return np.where((q < LIM + .8)[..., None], P_petto(a, z, g), P_dorso(s * (180 - q), z, g + .0032 * liscio(q, LIM + 14, LIM + 1)))
# ------------------------------------------------------------------ usura (mai specchiata: il lato sinistro prende i colpi e il calore dei ceri)
import cv2
def nube(T, scala, seme): r = np.random.default_rng(seme); k = max(scala / T.passo, 1); g = cv2.resize(r.random((int(T.h / k) + 3, int(T.w / k) + 3)).astype(np.float32), (T.w, T.h), interpolation=cv2.INTER_CUBIC); return np.clip(g, 0, 1)
def graffi(T, segni, seme=5):
    """segni = [(x, y, lunghezza, gradi)]: solco sottile con lo spigolo lucido, che nasce e muore piano"""
    r = np.random.default_rng(seme)
    for x, y, l, g in segni:
        u = np.linspace(-.5, .5, 9); d = np.array([np.cos(rad(g)), np.sin(rad(g))]); P = np.array([x, y]) + d * (u * l)[:, None] + np.array([-d[1], d[0]]) * (.035 * l * (u ** 2 - .1) * r.choice([-1, 1]))[:, None]; e = T.distanza_linea(P, massimo=.006); k = np.clip(1.15 - ((T.X - x) * d[0] + (T.Y - y) * d[1]) ** 2 / (l / 2) ** 2, 0, 1); w = r.uniform(.0005, .0010); T.H -= (.00016 * k * np.clip(1 - e / w, 0, 1)).astype(np.float32); T.colore((.70, .685, .65), .85 * k * np.clip(1.2 - e / w, 0, 1)); T.colore((.16, .145, .13), .35 * k * np.exp(-((e - w * 1.7) / (w * .5)) ** 2))
def calore(T, x, y, r, forza=.5, seme=3):
    """colori del ferro scaldato attorno a un punto: fuliggine, blu, viola, paglia"""
    q = np.hypot(T.X - x, (T.Y - y) * .85) / r + .35 * (nube(T, .035, seme) - .5) + .12 * (nube(T, .009, seme + 1) - .5)
    for c, m, w in (((.52, .40, .22), .92, .13), ((.34, .22, .25), .72, .11), ((.23, .28, .37), .50, .14)): T.colore(c, forza * np.exp(-((q - m) / w) ** 2))
    T.maschera('fuliggine', np.clip(.60 * liscio(q, .40, .05), 0, 1))
def goccia(T, x, y, r, coda):
    """goccia di cera colata: striscia che finisce in una testa tonda"""
    t = np.clip((T.Y - y) / coda, 0, 1); w = r * (.42 + .10 * np.sin(t * 9 + x * 300)); d = np.hypot(T.X - x - .0015 * np.sin(t * 5 + y * 90), np.minimum(T.Y - y, 0) + np.maximum(T.Y - y - coda, 0)); a = 1 - (np.hypot(T.X - x, T.Y - y) / r) ** 2; b = 1 - (d / w) ** 2; k = np.sqrt(np.clip(np.maximum(a, b * .8), 0, 1)); T.H = np.where(k > 0, np.maximum(T.H, 0) * .3 + .0030 * k, T.H).astype(np.float32); T.maschera('cera', np.clip(k * 6, 0, 1))
# ------------------------------------------------------------------ corazza
def petto():
    o = []; n = 22; at, zt = orlo_param([(0, 1.462), (8, 1.4622), (18, 1.4655), (28, 1.4775), (34, 1.4905), (38, 1.4975), (41.5, 1.4975), (45, 1.486), (49.5, 1.452), (54.5, 1.415), (62, 1.379), (72, 1.352), (84, 1.338), (LIM, 1.3345)], n, lambda a: 1 + 1.0 * campana(a, 42, 10) + .5 * campana(a, 24, 9)); u = np.linspace(0, 1, n); ab = LIM * (.65 * u + .35 * at / LIM); sim = lambda x, s=-1: np.r_[s * x[:0:-1], x]; at, ab, zt = sim(at), sim(ab), sim(zt, 1); V = np.linspace(0, 1, 8)[:, None]; A = ab + (at - ab) * V ** 1.1; zb = z_panziera(ab) - .020; Z = zb + (zt - zb) * V; sv = svolgi(P_petto, 1.36); p = lama(P_petto(A, Z), .0026, uv=(sv(A), Z), orlo= dict(su=.0043, giu=0, sx=0, dx=0), seg=3, via=('giu',), nome='bus_petto').osso('Spine'); T = tela.Tela(p); g = lambda a, z: (float(sv(a)), float(z))
    for s in (-1, 1): rib(T, [g(s * a, z) for a, z in ((36.0, 1.474), (89., 1.281))])
    graffi(T, [(.085, 1.405, .105, 38), (.060, 1.352, .070, 46), (.118, 1.330, .125, 33), (.030, 1.300, .052, 41), (.150, 1.300, .060, 52), (-.070, 1.340, .045, 35), (.020, 1.425, .040, 30)]); calore(T, .150, 1.475, .085, .42)
    o.append(p)
    # costola d'arresto a V sotto lo scollo
    a = np.linspace(-33, 33, 15); z = 1.4290 + .024 * (np.abs(a) / 33) ** 1.25; C = P_petto(a, z); N = nz(C - asse(C)); N = nz(N + [0, 0, .25]); c = cordone(C, N, .0042 * (1 - .55 * liscio(np.abs(a), 24, 33)), .0068, nome='bus_costola').osso('Spine'); o.append(c)
    # panziera: sopra il petto, punta a fiamma
    a = np.r_[0, 1.0, 2.6, 4.8, 7.6, 11, 14.8, 18.6, 22.8, 28, 35, 43, 54, 66, 78, 88, LIM - .6]; a = np.r_[-a[:0:-1], a]; V = np.r_[0, .21, .36, .52, .69, .85, 1][:, None]; zp = z_panziera(a); Z = 1.096 + (zp - 1.096) * V; A = np.broadcast_to(a, Z.shape); w = liscio(np.abs(A), 86, 97); P = P_petto(A, Z, .0052 - .0012 * w + .0030 * campana(Z, 1.156, .010) - .0120 * liscio(Z, 1.130, 1.098)); sv = svolgi(P_petto, 1.2); q = lama(P, .0026, dict(su=.0032, giu=0, sx=0, dx=0), 3, uv=(sv(A), Z), via=('giu',), nome='bus_panziera'); q = pesi_vita(q); T = tela.Tela(q); g = lambda a, z: (float(sv(a)), float(z))
    b = np.r_[-np.linspace(1, 92, 40)[::-1], 0, np.linspace(1, 92, 40)]; T.linea([g(x, z_panziera(np.array(x)) - .0095) for x in b], .0022, -.0009)
    for s in (-1, 1): rib(T, [g(s * x, float(z_panziera(np.array(x * 1.))) - .019) for x in (17, 33, 52, 70, 88)], mat='ottone'); rib(T, [g(s * 90, 1.168)])
    graffi(T, [(.060, 1.200, .110, 36), (.105, 1.175, .055, 44), (-.050, 1.190, .060, 32), (.012, 1.235, .045, 48)], 8)
    o.append(q)
    # cinghia centrale: dal petto alla fibbia sulla panziera
    z = np.linspace(1.318, 1.392, 7); C = P_petto(0 * z, z, .0008); N = np.gradient(C, axis=0); N = np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1); o.append(cinghia(C, N, .021, .0030, fib=.66, coda=.044, nome='bus_cing_centro').osso('Spine')); return o
def bordi_dorso(ad, k):
    """orli alti della seconda e terza piastra del dorso: tre punte a fiamma"""
    x = ad * .0026; c = 34 * .0026; q = np.abs(ad) / (180 - LIM); f = fiamma(x, .014) + fiamma(np.abs(x) - c, .010); return (1.338 - .030 * q ** 2.2 if k == 2 else 1.236 - .012 * q ** 2) + f
def dorso():
    o = []; n = 19; E = 180 - LIM; at, zt = orlo_param([(0, 1.505), (14, 1.5055), (28, 1.507), (38, 1.5055), (45.5, 1.502), (49, 1.489), (53, 1.460), (57.5, 1.424), (64, 1.381), (73, 1.350), (E, 1.3355)], n, lambda a: 1 + 1.2 * campana(a, 48, 9)); u = np.linspace(0, 1, n); ab = E * (.7 * u + .3 * at / E); sim = lambda x, s=-1: np.r_[s * x[:0:-1], x]; at, ab, zt = sim(at), sim(ab), sim(zt, 1); V = np.r_[0, .18, .35, .52, .68, .84, 1][:, None]; A = ab + (at - ab) * V ** 1.1; zb = 1.300 - .012 * (np.abs(ab) / E) ** 2; Z = zb + (zt - zb) * V; sv = svolgi(lambda a, z: P_dorso(a, z, 0), 1.38); p = lama(P_dorso(A, Z, -.0015 - .0034 * liscio(np.abs(A), 72, 83)), .0026, uv=(-sv(A), Z), orlo=dict(su=.0043, giu=0, sx=0, dx=0), seg=3, via=('giu', 'sx', 'dx'), nome='bus_dorso1').osso('Spine'); T = tela.Tela(p); g = lambda a, z: (-float(sv(a)), float(z))
    for s in (-1, 1): rib(T, [g(s * a, z) for a, z in ((38, 1.478), (46, 1.472), (56, 1.405), (66, 1.360))])
    graffi(T, [(-.095, 1.405, .090, -42), (-.120, 1.365, .060, -35), (-.060, 1.375, .045, -50), (.080, 1.390, .050, -38)], 11); calore(T, -.140, 1.490, .085, .42, 7); [goccia(T, x, y, r, c) for x, y, r, c in ((-.112, 1.398, .0048, .090), (-.094, 1.432, .0042, .060), (-.126, 1.425, .0036, .045), (-.079, 1.452, .0034, .035))]
    o.append(p)
    def fascia(k, z0, lim, nv, ossa, gi, nome):
        a = colonne(lim, 13, (0, -34, 34), scala=.0026); zt = bordi_dorso(a, k); V = np.linspace(0, 1, nv)[:, None]; Z = z0 + (zt - z0) * V; A = np.broadcast_to(a, Z.shape); q = np.abs(A) / E; G = gi + .0018 * V - .0042 * liscio(np.abs(A), 70, 83) - .0200 * liscio(Z, 1.130, 1.080); sv = svolgi(lambda a, z: P_dorso(a, z, 0), 1.25); p = lama(P_dorso(A, Z, G), .0026, 0, uv=(-sv(A), Z), via=('giu', 'sx', 'dx'), anello=0, nome=nome); p = pesi_vita(p); T = tela.Tela(p); g = lambda a, z: (-float(sv(a)), float(z)); b = np.linspace(-80, 80, 90); T.linea([g(x, float(bordi_dorso(np.array(x), k)) - .0085) for x in b], .0020, -.0008); [rib(T, [g(s * x, float(bordi_dorso(np.array(x * 1.), k)) - .0175) for x in (18, 34, 50, 66)]) for s in (-1, 1)]; return p, T, g
    p, T, g = fascia(2, 1.190, 83, 4, 'Spine', .0012, 'bus_dorso2'); graffi(T, [(-.090, 1.290, .070, -40), (-.140, 1.285, .050, -30), (.060, 1.270, .045, -44)], 12); goccia(T, -.104, 1.296, .0040, .030); o.append(p); p, T, g = fascia(3, 1.078, 90, 5, 'Spine', .0042, 'bus_dorso3'); graffi(T, [(-.080, 1.185, .080, -38), (-.150, 1.195, .045, -48), (.090, 1.180, .040, -35)], 13); o.append(p); return o
def cerniere():
    """fianco sinistro: due cerniere a cavallo della giunzione; fianco destro: due cinghie con fibbia"""
    o = []
    for i, z in enumerate((1.306, 1.252)):
        a = np.linspace(LIM - 12, LIM + 13, 9); C = giunto(a, z, .0010); w = .026 * curva([0, .12, .3, .5, .7, .88, 1], [.30, .75, .85, 1, .85, .75, .30])(np.linspace(0, 1, 9)); s = striscia(C, C - asse(C), w, .0022, 'acciaio_scuro', f'bus_cern{i}'); T = tela.Tela(s, passo=.0003); y = s.UV[:, 1].max(); [T.ribattino(0, v, .0034, .0016, mat='ottone') for v in (.010, .022, y - .022, y - .010)]; c = P_petto(np.array([LIM + 1.] * 3), z + np.array([-.015, 0, .015]), .0022); o.append(L.unisci([s, tubetto(c, .0036, 6, np.array([0, -1., 0]), mat='acciaio_scuro')], f'bus_cerniera{i}').osso('Spine'))
        a = -np.linspace(LIM - 13, LIM + 17, 9); C = giunto(a, z, .0008)[::-1]; o.append(cinghia(C, C - asse(C), .020, .0030, .66, .036, f'bus_cing_fianco{i}').osso('Spine'))
    return o
# ------------------------------------------------------------------ falde
# PESI DELLA VITA. Corazza (Spine), falde (Falda) e bacino (Hips) si muovono di 2-4 cm l'uno rispetto all'altro: se ogni pezzo sta su un osso solo, fra uno e l'altro si apre il vuoto.
# Qui tutto quello che sta tra q 1.15 e q .98 segue la stessa legge sfumata in quota, cosi' lame, cinture e stoffa restano a contatto in ogni posa.
# VENTAGLIO: davanti, le lame basse si alzano una piu' dell'altra con la scarsella quando la coscia sale (come quelle vere, che la coscia spinge su): la scarsella resta appesa all'ultima lama.
VENTAGLIO = ((0., 80, 48), (.06, 80, 48), (.36, 87, 58), (.70, 92, 66), (1., 92, 63)); PERNO = (.115, -.090, 1.075)                       # per ogni lama davanti: quanto segue la scarsella e dove (gradi) smette sul fianco; perno delle scarselle (x, y, z Blender)
def finestra(a, a0=91, a1=64): return liscio(a, -24, 20) * liscio(a, a0, a1)                          # quanto la coscia di quel lato spinge le lame, per angolo dal davanti
def pesi_vita(p, k=(0., 91, 64)):
    z = p.V[:, 2]; a = np.degrees(np.arctan2(p.V[:, 0], -(p.V[:, 1] - Y0))); s = liscio(z, 1.050, 1.150); h = (1 - s) * liscio(z, 1.035, .985); L_, R_ = k[0] * finestra(a, *k[1:]), k[0] * finestra(-a, *k[1:]); q = np.maximum(L_ + R_, 1.); L_, R_ = L_ / q, R_ / q; r = np.clip(1 - L_ - R_, 0, 1)
    return p.pesi(**{n: w for n, w in dict(Spine=s * r, Falda=(1 - s - h) * r, Hips=h * r, LeftScarsella=L_, RightScarsella=R_).items() if w.max() > 1e-4})
def P_falda(a, z, g): return M.punto_falda(rad(a), z, g)
def r_vita(a, z):
    """faccia esterna della corazza (petto davanti, dorso dietro) alla vita, a = gradi dal davanti"""
    a = np.asarray(a, float); q = np.degrees(np.arctan2(np.sin(rad(a)), np.cos(rad(a)))); return np.where(np.abs(q) < LIM, r_petto(q, z), r_dorso(np.sign(q) * (180 - np.abs(q)), z) + .0042)
def falde():
    o = []
    for dietro, n, z_f in ((0, 5, .955), (1, 4, .972)):
        h = (1.136 - z_f) / n
        for i in range(n):
            z1 = 1.136 - h * i - (.010 if i == 0 else 0); ult = i == n - 1; z0 = z_f if ult else 1.136 - h * (i + 1) - (.042 if i == 2 else .020); lim = 92. if not dietro else 94.; a = colonne(lim, 13 if dietro or i == 0 else 17, (0,), scala=.0034); x = a * .0034; zt = z1 + fiamma(x, .011, .012); zb = z0 + (.022 * np.exp(-(x / .055) ** 4) + .0157 * liscio(a, 52, 84) if ult and not dietro else 0 * x); nv = 6 if i == 0 else 4; V = np.linspace(0, 1, nv)[:, None]; Z = zb + (zt - zb) * V; A = np.broadcast_to(a, Z.shape); G = .0008 + .0042 * np.clip((Z - (z1 - h)) / h, -1.5, 1.4) - (0 if ult else .0050 * liscio(Z, z1 - h + .001, z1 - h - .016)) + (.0044 * liscio(np.abs(A), 70, 81) if not dietro else -.0045 * liscio(np.abs(A), 82, 92)) + (.004 * liscio(Z, z_f + .02, z_f) if ult else 0) + (.0195 * campana(np.abs(A), 73, 21) * liscio(Z, 1.040, .985) if not dietro and i > 2 else 0)      # un poco di campana sui fianchi: li' la coscia che sale non buca le lame
            if i == 0: ag = A if not dietro else 180 - A; k0 = liscio(Z, 1.101, 1.119); G = G * (1 - k0) + (r_vita(ag, Z) + .0032 - M.falda(rad(ag), Z)) * k0
            P = P_falda(A if not dietro else 180 - A, Z, G); nm = f"bus_falda_{'die' if dietro else 'dav'}{i}"; sv = svolgi(lambda a, z: P_falda(a, z, 0), z1 - .02); sg = -1 if dietro else 1; p = pesi_vita(lama(P, .0030, dict(giu=.0040, su=0, sx=0, dx=0) if ult else 0, 3, uv=(sg * sv(A), Z), anello=1 if ult else 0, via=(() if ult else ('giu',)) + (('sx', 'dx') if dietro else ()), nome=nm), VENTAGLIO[0 if dietro else i]); T = tela.Tela(p); g = lambda a, z: (sg * float(sv(a)), float(z)); b = np.linspace(-88, 88, 61); T.linea([g(x, z1 + float(fiamma(x * .0034, .011, .012)) - .0075) for x in b], .0018, -.0007)
            rib(T, [g(x, z1 - .0185) for x in ((-52, 0, 52) if not dietro else (-40, 0, 40))], .0038, .0018); [rib(T, [g(s * (87 if not dietro else 60), z1 - .0185)], .0030, .0014) for s in (-1, 1)]; o.append(p)
    for i, (z, os_) in enumerate(((1.036, 'Falda'), (.982, 'Hips'))): a = -np.linspace(78, 112, 9); C = P_falda(a, 0 * a + z, .0062 - .0040 * liscio(-a, 91, 96)); C = C[::-1]; o.append(pesi_vita(cinghia(C, C - asse(C), .021, .0034, .66, .034, f'bus_cing_falda{i}')))
    return o
# ------------------------------------------------------------------ scarselle
def y_falda(x, z, g=0.):
    """y davanti delle falde all'ascissa x"""
    yf, _, w, ef, _ = M._anello(z, M._ZF, [-.186, -.183, -.179, -.172, -.166, -.160, -.158], [.146, .140, .130, .114, .098, .086, .082], [.209, .205, .198, .186, .174, .162, .157], [2.3] * 7, [2.3] * 7); return Y0 - (Y0 - yf) * np.clip(1 - np.abs(x / w) ** ef, .02, 1) ** (1 / ef) - g
def scarsella(c, W, H, tip, nome, osso, laterale=False, nu=13, nv=8):
    """scudo con punta bassa, costola in mezzo, bordo arrotolato. c = ascissa (davanti) o angolo (laterale)"""
    s = np.array([-1, -.90, -.74, -.54, -.32, -.13, 0, .13, .32, .54, .74, .90, 1.]); v = np.r_[0, .18, .40, .62, .82, 1]; S, V = gr(s, v); ztop = .972 - .004 * (1 - np.abs(S) ** 2); h = H - tip * np.abs(S) ** 1.75; Z = ztop - h * V; X = S * W * (1 - .10 * V ** 2 + .035 * np.sin(np.pi * V)); costa = .0085 * np.exp(-np.abs(S) / .20) * liscio(V, -.1, .25) ; bombo = .010 * np.sin(np.pi * np.clip(V, 0, 1)) + .006 * V
    if not laterale: x = c + X; P = np.stack([x, y_falda(x, np.full_like(x, .962)) - .0125 - bombo - costa - .150 * np.maximum(ztop - Z, 0), Z], -1); fu = lambda P: np.stack([P[..., 0] * .75, P[..., 1] * 0 + .02, P[..., 2]], -1)
    else: a = c + X / .0036; P = P_falda(a, np.full_like(a, .962), .0125 + bombo + costa + .020 * np.clip((ztop - Z) / h, 0, 1)); P[..., 2] = Z; fu = asse
    P = P[::-1]; p = lama(P, .0024, .0040, 3, anello=None, uv=((X * 1.08)[::-1], Z[::-1]), nome=nome, fuori=fu).osso(osso); T = tela.Tela(p); x1 = np.abs(p.metri[..., 0]).max(); y1 = p.metri[..., 1].max(); return p, T, P
def scarselle():
    """le due scarselle davanti pendono dall'ULTIMA lama con due cinghie ciascuna: lama, cinghie e scarsella si alzano insieme, il bordo alto resta sempre contro la falda"""
    from scipy.interpolate import griddata; o = []
    for sg, osso in ((1, 'LeftScarsella'), (-1, 'RightScarsella')):
        lab = 'sx' if sg > 0 else 'dx'; p, T, P = scarsella(sg * .0945, .0745, .185, .066, f'bus_scarsella_{lab}', osso); graffi(T, [(.010, .895, .100, 40), (-.012, .860, .080, 47)] if sg > 0 else [(.02, .90, .05, 35)], 21); [goccia(T, x, y, r, c) for x, y, r, c in (() if sg > 0 else ((.030, .885, .0045, .030), (.018, .915, .0038, .018), (.041, .905, .0034, .040)))]; o.append(p)
        for k, dx in enumerate((-.043, .043)):
            x = sg * .0945 + dx; z = np.array([.992, .984, .976, .966, .954, .940, .928, .916]); u = np.full(len(z), x); lam = y_falda(u, z) - .0058; q = griddata(P[..., [0, 2]].reshape(-1, 2), P[..., 1].ravel(), np.stack([u, np.minimum(z, .962)], 1), method='linear') - .0010; t = liscio(z, .978, .964); y = np.where(z > .978, lam, np.where(z < .964, q, lam * (1 - t) + q * t)); C = np.stack([u, y, z], -1); N = np.stack([np.full(len(z), x * .5), np.full(len(z), -.12), 0 * z], -1); q_ = cinghia(C, N, .0215, .0034, .56, .036, f'bus_cing_scars_{lab}{k}'); pesi_vita(q_, VENTAGLIO[4]); g = liscio(q_.V[:, 2], .980, .962); W = {n: w * (1 - g) for n, w in q_.W.items()}; W[osso] = W.get(osso, 0 * g) + g; o.append(q_.pesi(**W))
            z = np.array([.9915, .9855, .9795]); u = np.full(3, x); C = np.stack([u, y_falda(u, z) - .0058 - .0036, z], -1); t = striscia(C, N[:3], .0245, .0016, 'ottone', nome=f'bus_linguetta_{lab}{k}'); T2 = tela.Tela(t, passo=.0003); [T2.ribattino(v, .006, .0034, .0016, mat='ottone') for v in (-.0062, .0062)]; o.append(pesi_vita(t, VENTAGLIO[4]))      # piastrina d'ottone ribattuta: tiene la cinghia sull'ultima lama
    p, T, P = scarsella(-92, .050, .130, .040, 'bus_scarsella_lat', 'Hips', True); p.W = {}; p.pesi(Hips=np.full(len(p.V), .5), RightScarsella=np.full(len(p.V), .5)); o.append(p); z = np.array([1.004, .988, .972, .958, .944, .930]); a = np.full(6, -92.); r = np.interp(z, [.93, .944, .958, .972, 1.005], [.0290, .0262, .0220, .0150, .0085]); C = P_falda(a, np.full(6, .962), r); C[:, 2] = z; q_ = pesi_vita(cinghia(C, C - asse(C), .0215, .0034, .55, .034, 'bus_cing_scars_lat')); g = liscio(q_.V[:, 2], .986, .966); W = {n: w * (1 - g) for n, w in q_.W.items()}; W['Hips'] = W.get('Hips', 0 * g) + .5 * g; W['RightScarsella'] = W.get('RightScarsella', 0 * g) + .5 * g; o.append(q_.pesi(**W)); return o
def ossa():
    """perni delle scarselle: davanti alla falda, all'altezza della cintura d'arme (provati in sezione su cammino, corsa, colpo pesante e ginocchio a terra)"""
    import json; x, y, z = PERNO; d = {s + 'Scarsella': dict(padre='Hips', p=[v * x, z, -y]) for s, v in (('Left', 1), ('Right', -1))}; json.dump(d, open(os.path.join(os.environ.get('CINTURE_OSSA') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../ws'), 'ossa_extra_busto.json'), 'w'))
# ------------------------------------------------------------------ bretelle
def bretelle():
    o = []; alb = L.corpo()['alberi']['tutto']
    for sg, lab in ((1, 'sx'), (-1, 'dx')):
        zA = np.array([1.442, 1.458, 1.474, 1.490]); zB = np.array([1.448, 1.466, 1.484, 1.498]); A = P_petto(np.full(4, 38.5 * sg), zA, .0010 + np.array([0, 0, .001, .0065])); B = P_dorso(np.full(4, 42. * sg), zB, .0004 + np.array([0, 0, .001, .0065])); n = 9; f = np.linspace(0, 1, n + 2)[1:-1]; xy = B[-1, :2] + (A[-1, :2] - B[-1, :2]) * f[:, None]; t = 1.75 - alb.distanza(np.c_[xy, np.full(n, 1.75)], np.tile([0, 0, -1.], (n, 1)), .6); z = np.maximum(t + .0150, B[-1, 2] + (A[-1, 2] - B[-1, 2]) * f + .006); C = np.concatenate([B, np.c_[xy, z], A[::-1]]); from scipy.ndimage import gaussian_filter1d; C2 = gaussian_filter1d(C, 1.0, axis=0, mode='nearest'); C2[:2], C2[-2:] = C[:2], C[-2:]; C = C2; m = len(C); k = np.interp(np.arange(m), [0, 3, 7, m - 8, m - 4, m - 1], [0, .25, 1, 1, .25, 0])[:, None]; NB, NA = nz(B[0] - asse(B[0])), nz(A[0] - asse(A[0])); N = nz(np.where((np.arange(m) < m / 2)[:, None], NB, NA) * (1 - k) + np.array([0, 0, 1.]) * k); ll = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
        st = cinghia(C, N, .027, .0032, 1 - .014 / ll[-1], .040, f'bus_bretella_{lab}').osso('Spine'); o.append(st); l = ll
        for k, f in enumerate((.24, .42, .60)):
            s_ = f * l[-1] + np.array([-.0135, -.005, .005, .0135]); c = np.stack([np.interp(s_, l, C[:, j]) for j in range(3)], -1); n_ = nz(np.stack([np.interp(s_, l, N[:, j]) for j in range(3)], -1)); e = striscia(c + n_ * (.0032 + .0010 * np.array([1.6, .8, .4, .0]))[:, None], n_, .034 * np.array([.80, 1, 1, .92]), .0022, 'acciaio', f'bus_scaglia_{lab}{k}'); T = tela.Tela(e, passo=.0004); [T.ribattino(x, .0135, .0028, .0013, mat='ottone') for x in (-.009, .009)]; o.append(e.osso('Spine'))
    return o
# ------------------------------------------------------------------ farsetto
def posizioni(T, pz, isola=0):
    """punto 3D sotto ogni texel della Tela"""
    from vedi import triangoli
    Tr, A, f = triangoli(pz); k = pz.isola[f] == isola; Tr, A = Tr[k], A[k]; Q = np.full((T.h, T.w, 3), np.nan, np.float32)
    for t, a in zip(Tr, A):
        u = T.px(pz.UV[a]); i0, j0 = np.maximum(np.floor(u.min(0)).astype(int) - 2, 0); i1, j1 = np.ceil(u.max(0)).astype(int) + 3; X, Y = np.meshgrid(np.arange(i0, min(i1, T.w)), np.arange(j0, min(j1, T.h))); d = (u[1, 0] - u[0, 0]) * (u[2, 1] - u[0, 1]) - (u[2, 0] - u[0, 0]) * (u[1, 1] - u[0, 1])
        if abs(d) < 1e-9: continue
        w1 = ((X - u[0, 0]) * (u[2, 1] - u[0, 1]) - (u[2, 0] - u[0, 0]) * (Y - u[0, 1])) / d; w2 = ((u[1, 0] - u[0, 0]) * (Y - u[0, 1]) - (X - u[0, 0]) * (u[1, 1] - u[0, 1])) / d; w0 = 1 - w1 - w2; m = (w0 > -.35) & (w1 > -.35) & (w2 > -.35); q = pz.V[t]; v = w0[..., None] * q[0] + w1[..., None] * q[1] + w2[..., None] * q[2]; R = Q[Y[0, 0]:Y[-1, 0] + 1, X[0, 0]:X[0, -1] + 1]; dentro = (w0 >= -.01) & (w1 >= -.01) & (w2 >= -.01); m &= dentro | np.isnan(R[..., 0]); R[m] = v[m]
    return Q
def canali(d, passo, h=.0030): t = np.abs((d / passo + .5) % 1 - .5) * 2; return h * np.sqrt(np.clip(1 - (1 - t) ** 2.2, 0, 1)).astype(np.float32) - h, (np.clip((.10 - t) / .06, 0, 1)).astype(np.float32)
def OZ(q): return np.interp(q, [0, 28, 40, 47, 53, 62, 75, 90, 104, 116, 124, 129, 142, 180], [1.462, 1.478, 1.497, 1.480, 1.425, 1.372, 1.343, 1.335, 1.345, 1.378, 1.430, 1.482, 1.505, 1.505])
def farsetto():
    d = L.corpo(); V, F = d['V'], d['Fc']; F = np.asarray(F); T3 = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F; c = V[T3].mean(1); S = M.G('LeftArm'); a = nz(M.G('LeftForeArm') - S); cc = c * [np.sign(1), 1, 1]; cs = np.abs(c[:, 0:1]) * [1, 0, 0] + c * [0, 1, 1]; t = (cs - S) @ a; ang = np.degrees(np.abs(np.arctan2(c[:, 0], -(c[:, 1] - Y0)))); orlo = np.interp(ang, [0, 28, 40, 47, 53, 62, 75, 90, 104, 116, 124, 129, 142, 180], [1.462, 1.478, 1.497, 1.480, 1.425, 1.372, 1.343, 1.335, 1.345, 1.378, 1.430, 1.482, 1.505, 1.505]); sotto = (c[:, 2] < orlo - .022) & (t < .005); k = (t < .098) & ~sotto & (c[:, 2] > 1.29) & (c[:, 2] < 1.592)
    inn = np.zeros(len(V)); inn[np.unique(F)] = 1; k &= (c[:, 2] < 1.60); G = T3[k]; u, inv = np.unique(G, return_inverse=True); W = V[u].copy(); G = inv.reshape(-1, 3); n = np.zeros_like(W); q = W[G]; fn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); [np.add.at(n, G[:, j], fn) for j in range(3)]; n = nz(n); W = W + n * .0095
    E = np.unique(np.sort(np.concatenate([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]]), 1), axis=0); E = np.r_[E, E[:, ::-1]]; g = np.bincount(E[:, 0], minlength=len(W)).clip(1)
    for _ in range(4): W = .5 * W + .5 * np.stack([np.bincount(E[:, 0], W[E[:, 1], j], len(W)) / g for j in range(3)], 1)
    an = np.degrees(np.arctan2(W[:, 0], -(W[:, 1] - Y0))); q_ = np.abs(an); r0 = np.hypot(W[:, 0], W[:, 1] - Y0); rs = np.where(q_ < LIM, r_petto(an, W[:, 2]), r_dorso(np.sign(an) * (180 - q_), W[:, 2])) - .0095; oz = np.interp(q_, [0, 28, 40, 47, 53, 62, 75, 90, 104, 116, 124, 129, 142, 180], [1.462, 1.478, 1.497, 1.480, 1.425, 1.372, 1.343, 1.335, 1.345, 1.378, 1.430, 1.482, 1.505, 1.505]); tt = (W * [1, 1, 1] - 0); sotto_ = liscio(W[:, 2], oz + .012, oz - .004); rn = np.where(r0 > rs, r0 + (rs - r0) * sotto_, r0) / np.maximum(r0, 1e-6); W[:, 0] *= rn; W[:, 1] = Y0 + (W[:, 1] - Y0) * rn
    p = L.da_maglia(W, G, 'lino', 'bus_farsetto', facce=800); p.foglio = 'B'; p.angolo = 180; p.pesi(**L.pesi_dal_corpo(p.V, ['Hips', 'Spine02', 'Spine', 'neck', 'LeftShoulder', 'RightShoulder', 'LeftArm', 'RightArm'], sfuma=.03)); an = np.degrees(np.abs(np.arctan2(p.V[:, 0], -(p.V[:, 1] - Y0)))); so = liscio(p.V[:, 2], OZ(an) + .035, OZ(an) + .002) * liscio((np.abs(p.V[:, 0:1]) * [1, 0, 0] + p.V * [0, 1, 1] - S) @ a, .035, -.02); W_ = {n_: x * (1 - so) for n_, x in p.W.items()}; W_['Spine'] = W_.get('Spine', 0) + so; p.pesi(**W_); T = tela.Tela(p, passo=.0006); Q = posizioni(T, p); ok = ~np.isnan(Q[..., 0]); q = np.where(ok[..., None], Q, 0); xs = np.abs(q[..., 0]); rel = np.stack([xs - S[0], q[..., 1] - S[1], q[..., 2] - S[2]], -1); f = nz(np.array([1., 0, 0]) - a * a[0]); s = np.cross(a, f); phi = np.degrees(np.arctan2(rel @ s, rel @ f)); ta = rel @ a; h, m = canali(phi * .00092, .0165); h2, m2 = canali(np.arctan2(q[..., 0], -(q[..., 1] + .036)) * .085, .0165); w = liscio(xs, .095, .115).astype(np.float32); T.H += np.where(ok, h * w + h2 * (1 - w), 0).astype(np.float32); T.colore((.16, .135, .105), np.where(ok, (m * w + m2 * (1 - w)) * .6, 0))
    basso = (rel @ nz(np.array([0, 0, -1.]) - a * -a[2])) / (np.linalg.norm(rel - ta[..., None] * a, axis=-1) + 1e-6); mg = liscio(basso, .30, .42) * (xs > .10) * ok; T.maschera('maglia', mg); T.H *= (1 - mg).astype(np.float32); T.H += (.0012 * campana(mg, .5, .25)).astype(np.float32) * ok
    # vita: tra corazza e falde
    th, v = gr(np.linspace(0, 2 * np.pi, 22, endpoint=False), np.linspace(0, 1, 5)); z = 1.015 + .200 * v; r = np.where(z > 1.125, M.busto(th, z), M.falda(th, z)) - .013; r = r - .008 * liscio(z, 1.09, 1.13); P = np.stack([r * np.sin(th), Y0 - r * np.cos(th), z], -1); w = L.piastra(P, chiuso_u=True, fuori=asse, interno=0, mat='lino', nome='bus_farsetto_vita'); w = sfoltisci(w, w.tipo == 0); w.foglio = 'B'; w.densita = .6; pesi_vita(w); T = tela.Tela(w, passo=.0008); h, m = canali(T.X, .024); T.H += h; T.colore((.16, .135, .105), m * .6); return [p, w]
def costruisci(): return petto() + dorso() + cerniere() + falde() + scarselle() + bretelle() + farsetto()
if __name__ == '__main__':
    import time, parti_io as IO; t0 = time.time(); pz = costruisci(); [print(f'{p.nome:26s}{p.tri():6d}') for p in pz]; print('TOTALE', sum(p.tri() for p in pz), round(time.time() - t0, 1), 's'); ossa(); IO.salva('busto', pz)
    if '--no' not in sys.argv:
        from vedi import vedi; V = [dict(az=a, el=5, centro=(0, -.03, 1.17), alto=.78, nome=n) for a, n in ((0, 'davanti'), (40, '3/4'), (90, 'sinistra'), (145, 'dietro 3/4 sx'), (180, 'dietro'), (270, 'destra'))]; vedi(pz, 'prove/busto_giro.png', V, w=480, h=560, colonne=3)
