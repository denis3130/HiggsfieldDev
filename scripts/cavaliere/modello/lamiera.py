# lamiera.py: pezzi d'armatura come superfici vere (niente scatole): griglia (u,v) sul corpo, spessore, orlo arrotolato in un pezzo solo, UV in metri.
# Spazio Blender (metri, z su, guarda -y, la sua sinistra +x). Si modella la SINISTRA e si specchia (specchia()).
import math
import numpy as np
from raggi import Raggi
import corpo as C

def nz(v): v = np.asarray(v, float); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def liscio(x, a, b): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)      # 0 prima di a, 1 dopo b
def campana(x, c, w): return np.exp(-((np.asarray(x, float) - c) / w) ** 2)
def spigolo(x, c, w): return np.maximum(0, 1 - np.abs(np.asarray(x, float) - c) / w)                            # cresta viva: 1 in c, 0 oltre w
def curva(xs, ys):
    """spline cubica monotona per controllare una misura: curva([0,.5,1],[.1,.12,.09])(t)"""
    from scipy.interpolate import PchipInterpolator
    f = PchipInterpolator(xs, ys, extrapolate=False); x0, x1 = xs[0], xs[-1]; return lambda x: f(np.clip(x, x0, x1))
rad = np.radians

# ------------------------------------------------------------------ corpo e arti
_D = None
def corpo():
    global _D
    if _D is None:
        d = C.carica(); F = d['F'][d['G'] == d['nid']['body']]; W = d['W']; w = {}
        som = lambda *n: sum(W[k] for k in W if any(k.startswith(x) or k == x for x in n))
        w['tronco'] = som('Hips', 'Spine', 'neck') + .5 * som('LeftShoulder', 'RightShoulder'); w['braccio'] = som('LeftArm', 'LeftForeArm', 'LeftHand') + W['LeftShoulder']; w['gamba'] = som('LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase') + .6 * W['Hips']; w['testa'] = W['Head'] + W['neck']
        alb = {'tutto': Raggi(d['V'], F)}
        for k, x in w.items(): alb[k] = Raggi(d['V'], F[(x[F] > .35).sum(1) >= 3])
        _D = dict(d, Fc=F, alberi=alb)
    return _D
def J(nome): return corpo()['J'][nome]                    # giunto MakeHuman, p.es. J('lowerleg01.L____head')

class Arto:
    """asse da A a B; angolo 0 = verso `fronte`, +90 gradi = verso `lato` (asse x fronte, girato se serve). t in metri da A lungo l'asse."""
    def __init__(s, A, B, fronte, lato=None, parte='tutto', t0=-.1, t1=None, rmax=.3, nt=90, nth=72, armoniche=5, morbido=2.0):
        s.A = np.asarray(A, float); B = np.asarray(B, float); s.L = np.linalg.norm(B - s.A); s.a = (B - s.A) / s.L; f = np.asarray(fronte, float); s.f = nz(f - s.a * (f @ s.a)); s.s = np.cross(s.a, s.f)
        if lato is not None and s.s @ np.asarray(lato, float) < 0: s.s = -s.s
        t1 = s.L + .1 if t1 is None else t1; s.ts = np.linspace(t0, t1, nt); s.th = np.linspace(-np.pi, np.pi, nth, endpoint=False); alb = corpo()['alberi'][parte]; R = np.full((nt, nth), np.nan)
        T_, H_ = np.meshgrid(s.ts, s.th, indexing='ij'); O_ = s.A + s.a * T_[..., None]; D_ = np.cos(H_)[..., None] * s.f + np.sin(H_)[..., None] * s.s; R = alb.distanza(O_, D_, rmax).reshape(nt, nth); R[np.isinf(R)] = np.nan
        for i in range(nt):                                                    # buchi: dal giro, poi dalle righe vicine
            b = np.isnan(R[i])
            if b.all(): continue
            if b.any(): x = np.where(~b)[0]; R[i] = np.interp(np.arange(nth), np.r_[x - nth, x, x + nth], np.tile(R[i][x], 3))
        ok = np.where(~np.isnan(R[:, 0]))[0]
        for i in range(nt):
            if np.isnan(R[i, 0]): R[i] = R[ok[np.abs(ok - i).argmin()]]
        Q = np.fft.rfft(R, axis=1); Q[:, armoniche + 1:] = 0; R = np.fft.irfft(Q, nth, axis=1)
        from scipy.ndimage import gaussian_filter1d
        s.R = gaussian_filter1d(R, morbido, axis=0, mode='nearest')
    def raggio(s, th, t):
        """raggio del corpo (liscio) all'angolo th (radianti) e altezza t (metri)"""
        th, t = np.broadcast_arrays(np.asarray(th, float), np.asarray(t, float)); n = len(s.th); x = ((th + np.pi) / (2 * np.pi) * n) % n; i = np.floor(x).astype(int); a = x - i; y = np.clip((t - s.ts[0]) / (s.ts[1] - s.ts[0]), 0, len(s.ts) - 1.001); j = y.astype(int); b = y - j; g = lambda jj, ii: s.R[jj, ii % n]
        return (g(j, i) * (1 - a) + g(j, i + 1) * a) * (1 - b) + (g(j + 1, i) * (1 - a) + g(j + 1, i + 1) * a) * b
    def punto(s, th, t, r): th, t, r = np.broadcast_arrays(*(np.asarray(x, float) for x in (th, t, r))); return s.A + s.a * t[..., None] + r[..., None] * (np.cos(th)[..., None] * s.f + np.sin(th)[..., None] * s.s)

def arti():
    """assi pronti (lato sinistro): gamba, coscia, braccio, avambraccio, tronco. Per le braccia l'angolo 0 è FUORI (dorso), +90 = davanti"""
    j = J; dors = np.array([.757, .005, .654])                       # dorso della mano sinistra a riposo
    return dict(coscia=Arto(j('upperleg01.L____head'), j('lowerleg01.L____head'), [0, -1, 0], [1, 0, 0], 'gamba'), stinco=Arto(j('lowerleg01.L____head'), j('foot.L____head'), [0, -1, 0], [1, 0, 0], 'gamba'),
        braccio=Arto(j('upperarm01.L____head'), j('lowerarm01.L____head'), [.74, 0, .67], [0, -1, 0], 'braccio', rmax=.16), avambraccio=Arto(j('lowerarm01.L____head'), j('wrist.L____head'), dors, None, 'braccio', rmax=.14),
        tronco=Arto([0, -.004, .95], [0, -.004, 1.62], [0, -1, 0], [1, 0, 0], 'tronco', t0=-.12, t1=.70, rmax=.34, armoniche=6))

# ------------------------------------------------------------------ pezzi
class Pezzo:
    """V (n,3); F facce (quad o tri, normali in fuori); UV per angolo di faccia, in METRI; tipo per faccia: 0 faccia esterna, 1 orlo, 2 interno; mat: nome del materiale per faccia"""
    def __init__(s, V, F, UV, tipo, mat='acciaio', nome=''):
        s.V = np.asarray(V, float); s.F = [tuple(int(i) for i in f) for f in F]; s.UV = np.asarray(UV, float).reshape(-1, 2); s.tipo = np.asarray(tipo, int); s.mat = np.array([mat] * len(s.F), dtype=object) if isinstance(mat, str) else np.asarray(mat, object); s.nome = nome; s.W = {}; s.dettagli = []; s.isola = np.zeros(len(s.F), int)
    def tri(s): return sum(len(f) - 2 for f in s.F)
    def pesi(s, **k): s.W = {n: (np.full(len(s.V), float(w)) if np.ndim(w) == 0 else np.asarray(w, float)) for n, w in k.items()}; return s
    def osso(s, nome): s.W = {nome: np.ones(len(s.V))}; return s
    def oggetto(s, nome=None, angolo=40):
        import studio as ST
        ms = sorted(set(s.mat)); return ST.oggetto(nome or s.nome or 'pezzo', s.V, s.F, uv=s.UV, mats=ms, slot=[ms.index(m) for m in s.mat], angolo=angolo)

def normali_griglia(P, chiuso_u=False):
    if chiuso_u: du = np.roll(P, -1, 1) - np.roll(P, 1, 1)
    else: du = np.gradient(P, axis=1)
    return nz(np.cross(du, np.gradient(P, axis=0)))

def metri_griglia(P, chiuso_u=False):
    """sviluppo in piano: x = lunghezza lungo la riga dal centro, y = lunghezza lungo la colonna di mezzo"""
    L = np.concatenate([np.zeros((len(P), 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2), 1)], 1); m = L[:, -1:] / 2; x = L - m
    H = np.concatenate([np.zeros((1, P.shape[1])), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)], 0); y = .5 * H + .5 * H.mean(1, keepdims=True); return np.stack([x, y], -1)

def piastra(P, sp=.0016, orlo=0, seg=5, interno=1.0, fuori=None, mat='acciaio', mat_orlo=None, nome='', chiuso_u=False, alza=.35, ruvido=None):
    """P (nv,nu,3): superficie esterna. orlo: raggio dell'orlo arrotolato in metri, numero o dict(su=,giu=,sx=,dx=) (0 = taglio tondo semplice).
    interno: quanta parte dell'interno costruire (1 = tutto, .3 = solo la fascia vicino al bordo, 0 = niente). fuori: punto o asse rispetto a cui le normali escono."""
    P = np.asarray(P, float); nv, nu = P.shape[:2]
    if chiuso_u: assert np.linalg.norm(P[:, 0] - P[:, -1], axis=1).max() > 1e-6, 'con chiuso_u non ripetere la prima colonna'
    N = normali_griglia(P, chiuso_u); M = metri_griglia(np.concatenate([P, P[:, :1]], 1) if chiuso_u else P)
    if fuori is None: fuori = P.reshape(-1, 3).mean(0) - 3 * nz(N.reshape(-1, 3).mean(0) + 1e-9) * 0
    c = np.asarray(fuori(P) if callable(fuori) else fuori, float); inv = ((P - c) * N).sum() < 0
    if inv: N = -N
    V = [P.reshape(-1, 3)]; F, UV, tipo = [], [], []; id_ = np.arange(nv * nu).reshape(nv, nu); nc = nu if chiuso_u else nu - 1
    def quad(a, b, c_, d, ua, ub, uc, ud, t):
        if inv: F.append((d, c_, b, a)); UV.extend([ud, uc, ub, ua])
        else: F.append((a, b, c_, d)); UV.extend([ua, ub, uc, ud])
        tipo.append(t)
    for i in range(nv - 1):
        for k in range(nc): k2 = (k + 1) % nu; quad(id_[i, k], id_[i, k2], id_[i + 1, k2], id_[i + 1, k], M[i, k], M[i, k + 1], M[i + 1, k + 1], M[i + 1, k], 0)
    # anelli di bordo: lista di (indici, direzione in fuori, raggio, uv, direzione uv)
    ri = lambda x: x if isinstance(x, dict) else dict(su=x, giu=x, sx=x, dx=x); o = ri(orlo); o = {k: o.get(k, 0) for k in ('su', 'giu', 'sx', 'dx')}; anelli = []
    if chiuso_u:
        for lato, i, s in (('giu', 0, -1), ('su', nv - 1, 1)):
            b = nz((P[i] - P[i - s])); t = nz(np.roll(P[i], -1, 0) - np.roll(P[i], 1, 0)); b = nz(b - t * (b * t).sum(1, keepdims=True)); anelli.append((id_[i], b, N[i], np.full(nu, o[lato]), M[i], np.tile([0, s * 1.0], (nu + 1, 1)), s < 0))
    else:
        g = [(0, k) for k in range(nu)] + [(i, nu - 1) for i in range(1, nv)] + [(nv - 1, k) for k in range(nu - 2, -1, -1)] + [(i, 0) for i in range(nv - 2, 0, -1)]; gi = np.array(g); pp = P[gi[:, 0], gi[:, 1]]; nn = N[gi[:, 0], gi[:, 1]]; mm = M[gi[:, 0], gi[:, 1]]
        t = nz(np.roll(pp, -1, 0) - pp); tp = np.roll(t, 1, 0); fu = lambda q, n: nz(np.cross(q, n)); b1, b2 = fu(t, nn), fu(tp, nn); b = b1 + b2; l = np.linalg.norm(b, axis=1, keepdims=True); b = b / np.maximum(l, 1e-9) * np.minimum(2 / np.maximum(l, 1e-9), 1.35)
        if ((pp - P[nv // 2, nu // 2]) * b).sum() < 0: b = -b
        tm = nz(np.roll(mm, -1, 0) - mm); tq = np.roll(tm, 1, 0); r90 = lambda q: np.stack([q[:, 1], -q[:, 0]], 1); bm = r90(tm) + r90(tq); lm = np.linalg.norm(bm, axis=1, keepdims=True); bm = bm / np.maximum(lm, 1e-9) * np.minimum(2 / np.maximum(lm, 1e-9), 1.35)
        if ((mm - M[nv // 2, nu // 2]) * bm).sum() < 0: bm = -bm
        r = np.zeros(len(gi)); r = np.maximum.reduce([np.where(gi[:, 0] == 0, o['giu'], 0), np.where(gi[:, 0] == nv - 1, o['su'], 0), np.where(gi[:, 1] == 0, o['sx'], 0), np.where(gi[:, 1] == nu - 1, o['dx'], 0)]).astype(float)
        if len(set(o.values())) > 1:                                     # passaggio morbido tra lati con orli diversi
            for _ in range(2): r = np.where(r > 0, np.minimum(r, .5 * r + .25 * (np.roll(r, 1) + np.roll(r, -1))), r)
        anelli.append((id_[gi[:, 0], gi[:, 1]], b, nn, r, np.concatenate([mm, mm[:1]]), np.concatenate([bm, bm[:1]]), False))
    base = nv * nu; coda = []
    for ids, b, n, r, uv, duv, rov in anelli:
        m = len(ids); j = P.reshape(-1, 3)[ids]; prec = ids; lp = np.zeros(m); av = r.max() > 0; k_ = seg if av else 2
        a0 = math.pi + math.asin(alza); fi = np.linspace(a0, -math.radians(95), k_ + 1)[1:] if av else np.linspace(math.pi / 2, -math.pi / 2, k_ + 1)[1:]; rr = np.where(r > 0, r, sp / 2); 
        ce = np.where((r > 0)[:, None], j + b * (rr * math.cos(math.asin(alza)))[:, None] + n * (rr * alza)[:, None], j - n * (sp / 2)); ult = j
        for f in fi:
            f_ = np.where(r > 0, f, np.interp(f, [fi[-1], a0 if av else math.pi / 2], [-math.pi / 2, math.pi / 2])); q = ce + rr[:, None] * (np.cos(f_)[:, None] * b + np.sin(f_)[:, None] * n); l2 = lp + np.linalg.norm(q - ult, axis=1); nuovi = base + np.arange(m); base += m; V.append(q)
            for x in range(m):
                y = (x + 1) % m; a_, b_, c_, d_ = prec[x], prec[y], nuovi[y], nuovi[x]; u = [uv[x] + duv[x] * lp[x], uv[x + 1] + duv[x + 1] * lp[y], uv[x + 1] + duv[x + 1] * l2[y], uv[x] + duv[x] * l2[x]]
                if chiuso_u and not rov: quad(d_, c_, b_, a_, u[3], u[2], u[1], u[0], 1) if False else quad(a_, b_, c_, d_, *u, 1) if rov else quad(d_, c_, b_, a_, u[3], u[2], u[1], u[0], 9)
                else: quad(a_, d_, c_, b_, u[0], u[3], u[2], u[1], 9)
            prec, lp, ult = nuovi, l2, q
        coda.append((ids, prec, uv, duv, lp))
    # interno
    if interno > 0:
        Q = P - N * sp; prof = max(1, int(round((min(nv, nu) / 2) * interno))) if interno < 1 else 10 ** 6; tieni = np.zeros((nv, nu), bool)
        for i in range(nv):
            for k in range(nu): tieni[i, k] = min(i if not chiuso_u else i, nv - 1 - i, 10 ** 6 if chiuso_u else min(k, nu - 1 - k)) <= prof
        ni = -np.ones((nv, nu), int); ni[tieni] = base + np.arange(tieni.sum()); V.append(Q[tieni]); base += tieni.sum(); off = np.array([0, M[..., 1].max() + .02])
        for i in range(nv - 1):
            for k in range(nc):
                k2 = (k + 1) % nu; a = [ni[i, k], ni[i, k2], ni[i + 1, k2], ni[i + 1, k]]
                if min(a) >= 0: quad(a[3], a[2], a[1], a[0], M[i + 1, k] + off, M[i + 1, k + 1] + off, M[i, k + 1] + off, M[i, k] + off, 2)
        piatto = ni.reshape(-1)
        for ids, ult, uv, duv, lp in coda:
            m = len(ids)
            for x in range(m):
                y = (x + 1) % m; a_, b_, c_, d_ = ult[x], ult[y], piatto[ids[y]], piatto[ids[x]]; u1, u2 = uv[x] + duv[x] * lp[x], uv[x + 1] + duv[x + 1] * lp[y]; quad(a_, d_, c_, b_, u1, u1 + duv[x] * sp, u2 + duv[x + 1] * sp, u2, 9)
    V = np.concatenate(V); pz = Pezzo(V, F, UV, tipo, mat, nome); _orienta(pz); pz.tipo = np.where(pz.tipo == 9, 1, pz.tipo)
    if mat_orlo: pz.mat[pz.tipo == 1] = mat_orlo
    pz.isola = np.where(pz.tipo == 2, 1, 0); pz.griglia, pz.metri, pz.norm = P, M[:, :nu], N; return pz

def _orienta(pz):
    """rende coerente il verso delle facce partendo da quelle esterne (tipo 0, già giuste)"""
    lati = {}
    for i, f in enumerate(pz.F):
        for a, b in zip(f, f[1:] + f[:1]): lati.setdefault((min(a, b), max(a, b)), []).append((i, a, b))
    fatto = pz.tipo == 0; coda = list(np.where(fatto)[0]); ini = np.cumsum([0] + [len(f) for f in pz.F]); gira = np.zeros(len(pz.F), bool)
    while coda:
        i = coda.pop(); f = pz.F[i][::-1] if gira[i] else pz.F[i]
        for a, b in zip(f, f[1:] + f[:1]):
            for k, a2, b2 in lati[(min(a, b), max(a, b))]:
                if k != i and not fatto[k]: fatto[k] = True; gira[k] = (a2, b2) == (a, b); coda.append(k)
    for i in np.where(gira)[0]: pz.F[i] = pz.F[i][::-1]; s = slice(ini[i], ini[i + 1]); pz.UV[s] = pz.UV[s][::-1]

def tubo(C_, r, lati=8, chiuso=False, tappi=True, mat='cuoio', nome='', su=(0, 0, 1), schiaccia=1.0):
    """tubo lungo una curva C_ (n,3); r numero o array; schiaccia <1 = sezione ovale lungo `su`"""
    C_ = np.asarray(C_, float); n = len(C_); r = np.broadcast_to(np.asarray(r, float), (n,)); t = nz(np.roll(C_, -1, 0) - np.roll(C_, 1, 0)) if chiuso else nz(np.gradient(C_, axis=0)); a = nz(np.cross(t, np.broadcast_to(su, t.shape)) + 1e-9); 
    for i in range(1, n): a[i] = nz(a[i - 1] - t[i] * (a[i - 1] @ t[i]))
    b = np.cross(t, a); h = np.arange(lati) / lati * 2 * np.pi; V = (C_[:, None] + r[:, None, None] * (np.cos(h)[None, :, None] * a[:, None] + schiaccia * np.sin(h)[None, :, None] * b[:, None])).reshape(-1, 3); F, UV = [], []; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.concatenate([C_, C_[:1]]) if chiuso else C_, axis=0), axis=1))]; per = 2 * np.pi * r.mean()
    for i in range(n if chiuso else n - 1):
        i2 = (i + 1) % n
        for k in range(lati): k2 = (k + 1) % lati; F.append((i * lati + k, i * lati + k2, i2 * lati + k2, i2 * lati + k)); UV += [(per * k / lati, L[i]), (per * (k + 1) / lati, L[i]), (per * (k + 1) / lati, L[i + 1]), (per * k / lati, L[i + 1])]
    if tappi and not chiuso:
        for i, ve in ((0, 1), (n - 1, -1)):
            f = [i * lati + k for k in range(lati)]; f = f[::-1] if ve > 0 else f; F.append(tuple(f)); UV += [(per * 1.3 + r[i] * np.cos(h[x % lati]), L[i] + r[i] * np.sin(h[x % lati])) for x in f]
    pz = Pezzo(V, F, UV, np.zeros(len(F)), mat, nome); return pz

def nastro(C_, N, larg, sp=.0028, mat='cuoio', nome='', chiuso=False, bombato=.25):
    """cinghia: striscia larga `larg` lungo la curva C_, appoggiata con normale N, bordi smussati, un pezzo solo"""
    C_, N = np.asarray(C_, float), nz(N); n = len(C_); t = nz(np.roll(C_, -1, 0) - np.roll(C_, 1, 0)) if chiuso else nz(np.gradient(C_, axis=0)); N = nz(N - t * (N * t).sum(1, keepdims=True)); b = np.cross(t, N); w = np.broadcast_to(np.asarray(larg, float), (n,))[:, None] / 2; e = min(.0016, sp * .6)
    prof = [(-1, 0, 0), (-1, 0, sp - e), (-1, e, sp), (0, 0, sp * (1 + bombato)), (1, -e, sp), (1, 0, sp - e), (1, 0, 0)]; R = np.stack([C_ + b * (w * a + d) + N * h for a, d, h in prof], 1); k_ = len(prof); V = R.reshape(-1, 3); pl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R[n // 2], axis=0), axis=1))]; pl -= pl[-1] / 2; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.concatenate([C_, C_[:1]]) if chiuso else C_, axis=0), axis=1))]; F, UV, ti = [], [], []
    for i in range(n if chiuso else n - 1):
        i2 = (i + 1) % n
        for k in range(k_ - 1): F.append((i * k_ + k, i2 * k_ + k, i2 * k_ + k + 1, i * k_ + k + 1)); UV += [(pl[k], L[i]), (pl[k], L[i + 1]), (pl[k + 1], L[i + 1]), (pl[k + 1], L[i])]; ti.append(0 if 1 < k < k_ - 3 else 1)
    if not chiuso:
        for i, ve in ((0, 0), (n - 1, 1)): f = [i * k_ + k for k in range(k_)]; f = f if ve else f[::-1]; F.append(tuple(f)); UV += [(pl[x % k_], L[i] + (.004 if ve else -.004) * (0 < x % k_ < k_ - 1)) for x in f]; ti.append(1)
    pz = Pezzo(V, F, UV, ti, mat, nome); n0 = np.cross(V[pz.F[2][1]] - V[pz.F[2][0]], V[pz.F[2][3]] - V[pz.F[2][0]])
    if n0 @ N[0] < 0: _rovescia(pz)
    return pz
def _rovescia(pz):
    ini = np.cumsum([0] + [len(f) for f in pz.F]); UV = pz.UV.copy()
    for i, f in enumerate(pz.F): UV[ini[i]:ini[i + 1]] = UV[ini[i]:ini[i + 1]][::-1]
    pz.UV = UV; pz.F = [f[::-1] for f in pz.F]

def tornio(prof, lati=24, asse=((0, 0, 0), (0, 0, 1)), mat='ottone', nome='', su=None):
    """solido di rotazione: prof = [(raggio, altezza), ...] lungo l'asse (origine, direzione)"""
    o, d = np.asarray(asse[0], float), nz(asse[1]); a = nz(np.cross(d, su if su is not None else ([1, 0, 0] if abs(d[0]) < .9 else [0, 1, 0]))); b = np.cross(d, a); h = np.arange(lati) / lati * 2 * np.pi; prof = np.asarray(prof, float); n = len(prof)
    V = (o + prof[:, 1][:, None, None] * d + prof[:, 0][:, None, None] * (np.cos(h)[None, :, None] * a + np.sin(h)[None, :, None] * b)).reshape(-1, 3); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]; rm = max(prof[:, 0].max() * .75, 1e-4); F, UV = [], []
    for i in range(n - 1):
        for k in range(lati): k2 = (k + 1) % lati; F.append((i * lati + k, i * lati + k2, (i + 1) * lati + k2, (i + 1) * lati + k)); u0, u1 = rm * h[k], rm * (h[k] + 2 * np.pi / lati); UV += [(u0, L[i]), (u1, L[i]), (u1, L[i + 1]), (u0, L[i + 1])]
    pz = Pezzo(V, F, UV, np.zeros(len(F)), mat, nome)
    if prof[-1, 1] < prof[0, 1]: _rovescia(pz)
    return salda(pz, 1e-6)

def salda(pz, tol=1e-6):
    """unisce i vertici coincidenti e butta le facce degeneri"""
    k = np.round(pz.V / tol).astype(np.int64); _, pr, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); F, UV, ti, ma, iso = [], [], [], [], []; c = 0
    for i, f in enumerate(pz.F):
        g = [inv[x] for x in f]; u = pz.UV[c:c + len(f)]; c += len(f); t = [x for x in range(len(g)) if g[x] != g[x - 1]]
        if len({g[x] for x in t}) >= 3: F.append(tuple(int(g[x]) for x in t)); UV += [u[x] for x in t]; ti.append(pz.tipo[i]); ma.append(pz.mat[i]); iso.append(pz.isola[i])
    q = Pezzo(pz.V[pr], F, UV, ti, ma, pz.nome); q.W = {n: w[pr] for n, w in pz.W.items()}; q.dettagli = pz.dettagli; q.isola = np.array(iso); return q

def specchia(pz, nome=None):
    """dal lato sinistro al destro: x -> -x, facce rovesciate, stesse UV (stessa texture), ossa Left<->Right"""
    q = Pezzo(pz.V * [-1, 1, 1], pz.F, pz.UV.copy(), pz.tipo.copy(), pz.mat.copy(), nome or pz.nome + '_dx'); q.isola = pz.isola.copy(); _rovescia(q); q.dettagli = pz.dettagli; sc = lambda n: n.replace('Left', '@').replace('Right', 'Left').replace('@', 'Right'); q.W = {sc(n): w.copy() for n, w in pz.W.items()}; q.specchio_di = pz.nome; q.tele = getattr(pz, 'tele', None)
    for k in ('foglio', 'densita', 'densita_interno', 'angolo', 'ombra', 'luce'):
        if hasattr(pz, k): setattr(q, k, getattr(pz, k))
    return q

def unisci(lista, nome=''):
    """più pezzi in una maglia sola; le isole UV restano distinte"""
    V, F, UV, ti, ma, iso, det = [], [], [], [], [], [], []; o = 0; b = 0; ossa = sorted({n for p in lista for n in p.W}); W = {n: [] for n in ossa}
    for p in lista:
        V.append(p.V); F += [tuple(i + o for i in f) for f in p.F]; UV.append(p.UV); ti.append(p.tipo); ma.append(p.mat); iso.append(p.isola + b); det += [dict(d, isola=int(d.get('isola', 0)) + b) for d in p.dettagli]; b += int(p.isola.max()) + 1; o += len(p.V)
        for n in ossa: W[n].append(p.W.get(n, np.zeros(len(p.V))))
    q = Pezzo(np.concatenate(V), F, np.concatenate(UV), np.concatenate(ti), np.concatenate(ma), nome); q.isola = np.concatenate(iso); q.W = {n: np.concatenate(w) for n, w in W.items()}; q.dettagli = det; return q

# ------------------------------------------------------------------ condotti (maniche, calze, colli), pesi dal corpo, maglie libere
class Condotto(Arto):
    """come Arto ma l'asse è una curva morbida per i punti dati (spalla, gomito, polso...). t in metri lungo la curva"""
    def __init__(s, punti, fronte, parte='tutto', prima=0., dopo=0., nt=120, nth=72, rmax=.3, armoniche=5, morbido=2.0, piega=.25):
        from scipy.interpolate import CubicSpline
        from scipy.ndimage import gaussian_filter1d
        Q = np.asarray(punti, float); Q = np.r_[[Q[0] + nz(Q[0] - Q[1]) * prima], Q, [Q[-1] + nz(Q[-1] - Q[-2]) * dopo]] if prima or dopo else Q; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; keep = np.r_[True, np.diff(l) > 1e-6]; Q, l = Q[keep], l[keep]; s.L = l[-1]; s.ts = np.linspace(0, s.L, nt); C_ = np.stack([np.interp(s.ts, l, Q[:, k]) for k in range(3)], 1); passo = s.ts[1]; C2 = gaussian_filter1d(C_, piega * .10 / passo, axis=0, mode='nearest'); C2[0], C2[-1] = C_[0], C_[-1]; s.C = C2; s.T = nz(np.gradient(C2, axis=0)); f = np.asarray(fronte, float); F_ = [nz(f - s.T[0] * (f @ s.T[0]))]
        for i in range(1, nt): F_.append(nz(F_[-1] - s.T[i] * (F_[-1] @ s.T[i])))
        s.Fr = np.array(F_); s.Sd = np.cross(s.T, s.Fr); s.th = np.linspace(-np.pi, np.pi, nth, endpoint=False); H_ = s.th[None, :, None]; D_ = np.cos(H_) * s.Fr[:, None] + np.sin(H_) * s.Sd[:, None]; O_ = np.broadcast_to(s.C[:, None], D_.shape); R = corpo()['alberi'][parte].distanza(O_, D_, rmax).reshape(nt, nth); R[np.isinf(R)] = np.nan
        for i in range(nt):
            b = np.isnan(R[i])
            if b.any() and not b.all(): x = np.where(~b)[0]; R[i] = np.interp(np.arange(nth), np.r_[x - nth, x, x + nth], np.tile(R[i][x], 3))
        ok = np.where(~np.isnan(R[:, 0]))[0]
        for i in range(nt):
            if np.isnan(R[i, 0]): R[i] = R[ok[np.abs(ok - i).argmin()]]
        q = np.fft.rfft(R, axis=1); q[:, armoniche + 1:] = 0; s.R = gaussian_filter1d(np.fft.irfft(q, nth, axis=1), morbido, axis=0, mode='nearest'); s.A, s.a, s.f, s.s = s.C[0], s.T[0], s.Fr[0], s.Sd[0]
    def _i(s, X, t): t = np.asarray(t, float); return np.stack([np.interp(t, s.ts, X[:, k]) for k in range(3)], -1)
    def punto(s, th, t, r): th, t, r = np.broadcast_arrays(*(np.asarray(x, float) for x in (th, t, r))); return s._i(s.C, t) + r[..., None] * (np.cos(th)[..., None] * s._i(s.Fr, t) + np.sin(th)[..., None] * s._i(s.Sd, t))
    def asse(s, P):
        """per ogni punto il centro del condotto più vicino: da passare a piastra(fuori=...)"""
        from scipy.spatial import cKDTree
        P = np.asarray(P); return s.C[cKDTree(s.C).query(P.reshape(-1, 3))[1]].reshape(P.shape)

def tubo_veste(c, t0, t1, gioco, nt=30, nth=24, ang0=0., **k):
    """veste tutt'intorno a un Condotto/Arto da t0 a t1 (metri): gioco = distanza dal corpo, numero o funzione(th, t)"""
    th = np.linspace(0, 2 * np.pi, nth, endpoint=False) + ang0; Th, T_ = np.meshgrid(th, np.linspace(t0, t1, nt)); g = gioco(Th, T_) if callable(gioco) else gioco; P = c.punto(Th, T_, c.raggio(Th, T_) + g); return piastra(P, chiuso_u=True, fuori=(c.asse if hasattr(c, 'asse') else (lambda P: c.A + c.a * ((P - c.A) @ c.a)[..., None])), **k)

def pesi_dal_corpo(V, ossa=None, vicini=12, sfuma=.02, liscia=0, F=None):
    """pesi copiati dal corpo (media dei vertici vicini). ossa: tieni solo queste (le altre passano al genitore). Per maniche, calze, camaglio, cuoio morbido"""
    from scipy.spatial import cKDTree
    d = corpo(); u = np.unique(d['Fc']); kt = cKDTree(d['V'][u]); dd, i = kt.query(V, k=vicini); w = np.exp(-((dd - dd[:, :1]) / sfuma) ** 2); w /= w.sum(1, keepdims=True); gen = {'Spine01': 'Spine02', 'Spine02': 'Hips', 'neck': 'Spine', 'Head': 'neck'}; O = {}
    for n, x in d['W'].items():
        if x.max() <= 0: continue
        y = (x[u][i] * w).sum(1); m = n
        while ossa and m not in ossa:
            import scheletro as SC; m = _gen()[m]
            if m is None: m = ossa[0]; break
        O[m] = O.get(m, 0) + y
    if liscia and F is not None:
        E = np.concatenate([np.array([(a, b) for a, b in zip(f, f[1:] + f[:1])]) for f in F]); E = np.r_[E, E[:, ::-1]]; g = np.bincount(E[:, 0], minlength=len(V)).clip(1)
        for _ in range(liscia): O = {n: .5 * x + .5 * np.bincount(E[:, 0], x[E[:, 1]], len(V)) / g for n, x in O.items()}
    s_ = sum(O.values()); return {n: x / s_ for n, x in O.items() if x.max() > 1e-3}
_g = None
def _gen():
    global _g
    if _g is None: import scheletro as SC; _g = SC.costruisci()['genitore']
    return _g

def da_maglia(V, F, mat='cera', nome='', facce=None, tipo=None):
    """una maglia qualunque (triangoli) con UV fatte da xatlas, in metri. facce: riduci a questo numero di triangoli prima"""
    import xatlas
    V, F = np.asarray(V, np.float32), np.asarray(F, np.uint32)
    if facce and len(F) > facce: import fast_simplification as FS; V, F = FS.simplify(V, F.astype(np.int32), target_count=int(facce)); F = F.astype(np.uint32)
    at = xatlas.Atlas(); at.add_mesh(V, F); at.generate(); vm, idx, uv = at[0]; idx = np.asarray(idx).reshape(-1, 3); uv = np.asarray(uv, float) * [at.width, at.height]; a, b = uv[idx[:, 1]] - uv[idx[:, 0]], uv[idx[:, 2]] - uv[idx[:, 0]]; A2 = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum(); q = V[F.astype(int)]; A3 = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1).sum(); vm = np.asarray(vm); return Pezzo(V.astype(float), vm[idx], (uv * np.sqrt(A3 / A2))[idx].reshape(-1, 2), np.zeros(len(idx)) if tipo is None else tipo, mat, nome)

def sdf_maglia(f, lo, hi, passo=.002, facce=None, mat='cera', nome=''):
    """superficie di un campo di distanza f(P)->d (negativo dentro) nel riquadro lo-hi: per cera colata, gocce, forme fuse"""
    from skimage.measure import marching_cubes
    ax = [np.arange(a, b + passo, passo) for a, b in zip(lo, hi)]; G_ = np.stack(np.meshgrid(*ax, indexing='ij'), -1); d = f(G_.reshape(-1, 3)).reshape(G_.shape[:3]); V, F, _, _ = marching_cubes(d.astype(np.float32), 0, spacing=(passo,) * 3); V = V + np.array(lo); return da_maglia(V, F[:, ::-1] if False else F, mat, nome, facce)
def unione(a, b, k=.004):
    """unione morbida di due distanze"""
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def capsula(P, a, b, r0, r1=None):
    a, b = np.asarray(a, float), np.asarray(b, float); r1 = r0 if r1 is None else r1; d = b - a; h = np.clip((P - a) @ d / (d @ d), 0, 1); return np.linalg.norm(P - a - h[:, None] * d, axis=1) - (r0 + (r1 - r0) * h)
def distanza_maglia(V, F):
    """distanza con segno da una maglia chiusa (o quasi): funzione da usare dentro un sdf"""
    from scipy.spatial import cKDTree
    T = np.asarray(F); q = V[T]; n = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; g = np.array([(i, j, 6 - i - j) for i in range(7) for j in range(7 - i)]) / 6.; S = (q[:, None] * g[None, :, :, None]).sum(2).reshape(-1, 3); nn = np.repeat(n, len(g), 0); kt = cKDTree(S)
    def f(P): d, i = kt.query(P, k=4); v = ((P[:, None] - S[i]) * nn[i]).sum(2); return np.where(np.abs(v[:, 0]) > d[:, 0] * .3, np.sign(v[:, 0]) * d[:, 0], v.mean(1))
    return f
