# fiale.py: le tre fiale d'acquavite nella fondina di cuoio sul cinturone (davanti a sinistra) e la quarta nel pugno sinistro. Blender: z su, guarda -y, SUA sinistra = +x, metri.
# Tutto parte dal cinturone VERO (parti_io.leggi('armi'), pezzo arm_arme): se cambia, basta rilanciare questo file.
#   python parti/fiale.py            -> ws/parti/fiale.pkl e ws/ossa_extra_fiale.json
import sys, os, json; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import cv2, numpy as np, lamiera as L, misure as M, tela, scheletro as SC, parti_io as IO
from lamiera import rad, liscio, campana, curva, nz
A = np.array; UP = A([0, 0, 1.]); CAV = os.path.dirname(os.path.dirname(QUI))
# ------------------------------------------------------------------ il cinturone vero
class Cinturone:
    """faccia esterna del cinturone letta dal pezzo e lisciata (il pezzo e' un poligono: qui passa per gli spigoli). th in radianti"""
    def __init__(s, a0=14, a1=88):
        from raggi import Raggi; from vedi import triangoli
        P = {p.nome: p for p in IO.leggi('armi')}; p = s.p = P['arm_arme']; R = Raggi(p.V, triangoli(p)[0]); s.g = np.arange(a0, a1 + .5, 1.); th = rad(s.g); z = np.arange(.94, 1.12, .0005); H, Z = np.meshgrid(th, z, indexing='ij'); D = np.stack([-np.sin(H), np.cos(H), 0 * H], -1); O = np.stack([0 * H, 0 * H + M.Y0, Z], -1)
        r = .40 - R.distanza((O - D * .40).reshape(-1, 3), D.reshape(-1, 3), .33).reshape(H.shape); ri = R.distanza((O - D * .12).reshape(-1, 3), -D.reshape(-1, 3), .2).reshape(H.shape) + .12; r = np.where(np.isfinite(r) & (r > 0), r, np.nan); q = []
        for i in range(len(th)): k = np.where(np.isfinite(r[i]))[0]; z0, z1 = z[k[0]], z[k[-1]]; b, c = np.polyfit(z[k[4:-4]], r[i, k[4:-4]], 1); w = ri[i, k]; w = w[np.isfinite(w)]; q.append((z0, z1, b * z0 + c, b * z1 + c, w.min() if len(w) else b * z0 + c - .0044))
        q = A(q); pf = lambda v, su: (lambda y: y + (max(0, (v - y)[8:-8].max()) if su else 0))(np.polyval(np.polyfit((s.g - 50) / 40, v, 5), (s.g - 50) / 40)); s.z0, s.z1, s.r0, s.r1, s.ri = pf(q[:, 0], 0), pf(q[:, 1], 0), pf(q[:, 2], 1), pf(q[:, 3], 1), pf(q[:, 4], 0); s.crudo = q
    def __call__(s, th, k, g=0.):
        """punto a quota relativa k (0 = bordo basso, 1 = bordo alto), staccato di g dalla faccia esterna"""
        th, k, g = np.broadcast_arrays(np.asarray(th, float), np.asarray(k, float), np.asarray(g, float)); a = np.degrees(th); f = lambda v: np.interp(a, s.g, v); r = f(s.r0) * (1 - k) + f(s.r1) * k; P = np.stack([r * np.sin(th), M.Y0 - r * np.cos(th), f(s.z0) * (1 - k) + f(s.z1) * k], -1); return P + s.fuori(th) * g[..., None]
    def terna(s, th):
        """(lungo la cinghia verso il fodero, su, fuori)"""
        th = np.asarray(th, float); e = lambda t, k: s.__call0(t, k); t = nz(e(th + .06, .5) - e(th - .06, .5)); u = nz(e(th, 1.) - e(th, 0.)); n = nz(np.cross(t, u)); n = n * np.sign((n * np.stack([np.sin(th), -np.cos(th), 0 * th], -1)).sum(-1, keepdims=True)); u = np.cross(n, t); return t, u * np.sign(u[..., 2:]), n
    def __call0(s, th, k): a = np.degrees(th); f = lambda v: np.interp(a, s.g, v); r = f(s.r0) * (1 - k) + f(s.r1) * k; return np.stack([r * np.sin(th), M.Y0 - r * np.cos(th), f(s.z0) * (1 - k) + f(s.z1) * k], -1)
    def fuori(s, th): return s.terna(th)[2]
    def spesso(s, th): a = np.degrees(th); return np.interp(a, s.g, s.r0) - np.interp(a, s.g, s.ri)
    def pesi(s, C):
        """pesi delle ossa del cinturone nel punto C: la fondina (rigida) si muove come il cuoio a cui e' infilata"""
        d = np.linalg.norm(s.p.V - C, axis=1); i = np.argsort(d)[:12]; w = np.exp(-(d[i] / .02) ** 2); w /= w.sum(); o = {n: float((x[i] * w).sum()) for n, x in s.p.W.items()}; o = {n: x for n, x in o.items() if x > .02}; t = sum(o.values()); return {n: x / t for n, x in o.items()}
# ------------------------------------------------------------------ misure
RV, RT = .0121, .0143                                      # raggio del vetro e della tasca (fuori)
CZ = .0270                                                 # centro del corpo della fiala, dal fondo
PASSO, CENTRO = .0298, 47.                                 # distanza tra le fiale (sulla faccia del cinturone); angolo in gradi di quella di mezzo
PENDE = [(-6., 2.), (.5, .5), (5., 3.5)]                   # inclinazione di ognuna in gradi: di lato (+ = verso il fodero), in fuori
QUOTA = .80                                                # altezza del centro delle fiale sul cinturone (0 = bordo basso, 1 = bordo alto)
SP, GS = .0022, .0005                                      # spessore della striscia, aria sul cinturone
LARGO, PASSANTE = .0545, .0118                             # mezza lunghezza della striscia, larghezza dei passanti
_c = None
def cint():
    global _c
    if _c is None: _c = Cinturone()
    return _c
def angolo(s):
    """dalla distanza lungo il cinturone (0 = fiala di mezzo) all'angolo"""
    g = np.linspace(16, 86, 281); P = cint()(rad(g), .5); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; return rad(np.interp(np.asarray(s, float) + np.interp(CENTRO, g, l), l, g))
def posti():
    """per ogni fiala: centro del corpo, asse (verso il tappo), fuori, lato. Il cinturone scende verso il fodero e guarda un po' in su: le fiale lo seguono solo in parte (stanno quasi dritte)"""
    c = cint(); o = []
    for i, (la, fu) in enumerate(PENDE):
        th = angolo((i - 1) * PASSO); t, u, n = c.terna(th); fu = fu + .40 * np.degrees(np.arcsin(np.clip(n[2], -.4, .4))); u = nz(u * .30 + nz(UP - n * n[2]) * .70); t = nz(np.cross(u, n)); t = t if t @ c.terna(th)[0] > 0 else -t; a = nz(u + t * np.tan(rad(la)) + n * np.tan(rad(fu))); f = nz(n - a * (n @ a)); C = c(th, QUOTA, GS + SP + .0006 + RV); o.append(dict(th=float(th), C=C, a=a, f=f, b=nz(np.cross(a, f)), n=n, t=t, u=u))
    return o
def osso(p, y, z, padre='Hips'): return dict(padre=padre, p=SC.b2g(p).round(5).tolist(), y=SC.b2g(nz(y)).round(5).tolist(), z=SC.b2g(nz(z)).round(5).tolist())
MANO = dict(su=.0320, z=0., x=-.0040)                          # la fiala nel pugno: quanto esce dalla parte del pollice, e scarto dal centro della presa
def mano():
    """asse della fiala nel pugno sinistro: (centro del corpo, asse, fuori, lato) nella posa di riposo; collo dalla parte del pollice"""
    p, R = M.G('PresaS'), M._S['R']['PresaS']; X, Y, Z = (SC.g2b(R[:, k]) for k in range(3)); return p + Y * MANO['su'] + Z * MANO['z'] + X * MANO['x'], Y, Z, X
def portante():
    """l'osso che muove il cinturone dove sta la fondina (Hips, oppure Falda se il cinturone segue la falda). Fondina intera e fiale stanno su quello: un pezzo rigido, cosi' le fiale non escono mai dalle tasche"""
    c = cint(); w = {}; [w.__setitem__(n, w.get(n, 0) + x) for q in posti() for n, x in c.pesi(q['C']).items()]; return max(w, key=w.get)
def ossa():
    B = portante(); e = {f'Fiala{i + 1}': osso(q['C'], q['a'], q['f'], B) for i, q in enumerate(posti())}; C, Y, Z, X = mano(); e['FialaMano'] = osso(C, Y, Z, 'LeftHand'); f = os.path.join(os.environ.get('FIALE_OSSA') or os.path.join(CAV, 'ws'), 'ossa_extra_fiale.json'); json.dump(e, open(f + '.tmp', 'w'), indent=1); os.replace(f + '.tmp', f); return e
# ------------------------------------------------------------------ attrezzi
def loft(R, mat='cuoio', nome='', tipo=0, tappo=(False, False), chiuso=True, angolo=40, salta=None):
    """superficie per anelli R (n,m,3), normali verso l'esterno degli anelli. tappo: chiude il primo e l'ultimo anello ('fondo' = guarda dentro, nero: il fondo di una tasca). mat e tipo per fascia o unici; salta(i, k) = faccia da non fare. UV in metri: x = 0 a meta' giro (la prima colonna e' la cucitura)"""
    R = np.asarray(R, float); n, m = R.shape[:2]; mm = m if chiuso else m - 1; Q = np.concatenate([R, R[:, :1]], 1) if chiuso else R; l = np.concatenate([np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(Q, axis=1), axis=2), 1)], 1); x = l - l[:, -1:] / 2; h = np.concatenate([np.zeros((1, Q.shape[1])), np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=2), 0)], 0).mean(1); F, UV, ti, ma = [], [], [], []; g = lambda v, i: v[i] if isinstance(v, (list, tuple, np.ndarray)) else v
    for i in range(n - 1):
        for k in range(mm):
            if salta and salta(i, k): continue
            k2 = (k + 1) % m; F.append((i * m + k, i * m + k2, (i + 1) * m + k2, (i + 1) * m + k)); UV += [(x[i, k], h[i]), (x[i, k + 1], h[i]), (x[i + 1, k + 1], h[i + 1]), (x[i + 1, k], h[i + 1])]; ti.append(g(tipo, i)); ma.append(g(mat, i))
    p = L.Pezzo(R.reshape(-1, 3), F, UV, ti, ma, nome); V = p.V; c = R.mean(1); ce = A([(c[f[0] // m] + c[f[2] // m]) / 2 for f in p.F]); no = A([np.cross(V[f[2]] - V[f[0]], V[f[3]] - V[f[1]]) for f in p.F]); s = ((A([V[list(f)].mean(0) for f in p.F]) - ce) * no).sum()
    if s < 0: L._rovescia(p)
    p.righe = h; p.angolo = angolo; o = p
    for w, i in enumerate((0, n - 1)):
        if not tappo[w]: continue
        q = R[i]; c = q.mean(0); a = nz(q[0] - c); d = nz(c - R[1 if i == 0 else n - 2].mean(0) + 1e-12) * (-1 if tappo[w] == 'fondo' else 1); b = np.cross(d, a); uv = np.stack([(q - c) @ a, (q - c) @ b], 1); area = np.sum(uv[:, 0] * np.roll(uv[:, 1], -1) - np.roll(uv[:, 0], -1) * uv[:, 1]); j = list(range(m)) if area > 0 else list(range(m))[::-1]; p.F.append(tuple(i * m + k for k in j)); p.UV = np.r_[p.UV, uv[j] + [0, -.2 - .1 * w]]; p.tipo = np.r_[p.tipo, 0]; p.mat = np.append(p.mat, 'nero' if tappo[w] == 'fondo' else g(mat, 0 if w == 0 else n - 2)); p.isola = np.r_[p.isola, w + 1]
    return pulisci(o)
def pulisci(p):
    """butta i vertici che nessuna faccia usa"""
    u = np.unique([x for f in p.F for x in f]); m = -np.ones(len(p.V), int); m[u] = np.arange(len(u)); p.V = p.V[u]; p.F = [tuple(int(m[x]) for x in f) for f in p.F]; return p
def insieme(lista, nome, angolo=None):
    """come L.unisci, ma tiene le Tele e stacca le isole nel piano UV"""
    out, tele, b, x = [], {}, 0, 0.
    for p in lista:
        q = L.Pezzo(p.V, p.F, p.UV.copy(), p.tipo, p.mat, p.nome); q.isola = p.isola.copy(); q.W = p.W; dx = x - q.UV[:, 0].min(); q.UV[:, 0] += dx; x = q.UV[:, 0].max() + .05
        for k, t in (getattr(p, 'tele', None) or {}).items(): t.x0 += dx; t.x1 += dx; t.X = t.X + np.float32(dx); tele[k + b] = t
        b += int(p.isola.max()) + 1; out.append(q)
    r = L.unisci(out, nome); r.tele = tele; r.angolo = angolo or max(getattr(p, 'angolo', 40) for p in lista); r.densita_interno = 1.; return r
def giro(C, a, f, b, h, r, m, gira=0.): fi = np.arange(m) / m * 2 * np.pi - np.pi + gira; h, r = np.asarray(h, float), np.asarray(r, float); return C + a * h[:, None, None] + r[:, None, None] * (np.cos(fi)[None, :, None] * f + np.sin(fi)[None, :, None] * b)
esa = lambda s: A([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
# ------------------------------------------------------------------ una fiala
PROF = [(.0000, .0086), (.0024, .0113), (.0090, .0121), (.0260, .0118), (.0425, .0121), (.0478, .0114), (.0516, .0096), (.0545, .0070), (.0575, .0059), (.0640, .0058)]        # vetro: altezza dal fondo, raggio (spalla tonda)
def storto(seme, f, b, h):
    """di quanto il vetro soffiato devia dall'asse alla quota h: ghiera, spago e tappo lo seguono"""
    x = np.random.default_rng(140 + seme).uniform(0, 6.28); return (np.cos(x) * f + np.sin(x) * b) * .0009 * (np.asarray(h, float)[..., None] / .06) ** 2
AMBRA = ('#100803', '#46290D', '#946428', '#E0BE86'); ARIA = ('#1C170E', '#63563A')
def vetro(C, a, f, b, seme, m=10, livello=.80, aperta=False):
    """bottiglietta soffiata a bocca (quelle in tasca sono piu' magre sotto l'orlo, dove non si vede: cosi' non bucano la tasca nemmeno nel modello sfoltito del telefono): corpo appena storto, spalla tonda, collo; dentro la Tela il liquido fino al livello (piano nel mondo), l'aria, il fondo spesso, le bolle"""
    g = np.random.default_rng(40 + seme); h, r = A(PROF).T; h, r = h.copy(), r.copy(); r = r if aperta else np.where(h < .012, r * .80, r); e = g.uniform(0, 6.28, 5); R = giro(C - a * CZ, a, f, b, h, r, m); fi = np.arange(m) / m * 2 * np.pi - np.pi; w = campana(h, .026, .022); k = 1 + w[:, None] * (.026 * np.cos(2 * fi + e[0])[None] + .020 * np.cos(3 * fi[None] + e[1] + h[:, None] * 60)); c = C - a * CZ + a * h[:, None]; R = c[:, None] + (R - c[:, None]) * k[..., None]; R = R + storto(seme, f, b, h)[:, None]; mat = 'vetro'
    if aperta: h2, r2 = A([.0648, .0655, .0652, .0560]), A([.0071, .0066, .0047, .0040]); R = np.concatenate([R, giro(C - a * CZ, a, f, b, h2, r2, m) + storto(seme, f, b, A(.064))]); h, r = np.r_[h, h2], np.r_[r, r2]; mat = ['vetro'] * (len(h) - 2) + ['nero']
    p = loft(R, mat, 'vetro', tappo=(True, False), angolo=60); T = tela.Tela(p, passo=.00025); H = np.interp(T.Y, p.righe, h).astype(np.float32); Rr = np.interp(T.Y, p.righe, r).astype(np.float32); X = T.X; fi = X / np.maximum(Rr, .003); ru = lambda s, k, q: cv2.GaussianBlur(np.random.default_rng(seme * 7 + s).normal(size=T.X.shape).astype(np.float32), (0, 0), sigmaX=k / T.passo, sigmaY=q / T.passo); n1 = ru(1, .0035, .006); n1 /= n1.std(); n2 = ru(2, .0009, .0050); n2 /= n2.std()
    liv = .0560 * livello; pend = max(a[2], .3); liv = liv - ((UP @ f) / pend * np.cos(fi) + (UP @ b) / pend * np.sin(fi)) * Rr if not aperta else liv + .0010 * np.cos(fi - 1); d = H - liv; mx = lambda x, y, t: x + (y - x) * np.asarray(t, np.float32)[..., None]; pieno = lambda c: np.broadcast_to(esa(c), H.shape + (3,)); scuro, medio, chiaro, luce = (esa(x) for x in AMBRA)
    # il liquido: scuro verso il fondo e sul lato in ombra, chiaro dove la luce lo attraversa (di fianco, vicino al livello)
    lum = np.clip(.36 + .30 * np.cos(fi - .8) - .14 * np.cos(2 * fi) + .26 * liscio(H, .004, .030) - .10 * liscio(d, -.007, -.002) + .08 * n1, 0, 1); liq = mx(mx(pieno(AMBRA[0]), medio, liscio(lum, .0, .55)), chiaro, liscio(lum, .42, 1.0) * .85)
    aria = mx(pieno(ARIA[0]), esa(ARIA[1]), np.clip(.30 + .24 * np.cos(fi - .8) + .10 * n1 + .14 * np.clip(n2, 0, 2) * campana(H, liv + .004, .005), 0, 1)); C_ = mx(liq, aria, liscio(d, -.0002, .0003))
    C_ = mx(C_, luce, .80 * np.exp(-((d - .0001) / .00055) ** 2) * np.clip(.78 + .22 * np.cos(fi - .8), 0, 1)); C_ = mx(C_, scuro, .60 * np.exp(-((d + .0017) / .0009) ** 2))                                              # menisco chiaro, ombra sotto
    C_ = mx(C_, esa('#0A0401'), .85 * liscio(H, .0066, .0022)); C_ = mx(C_, chiaro, .60 * np.exp(-((H - .0076) / .0013) ** 2) * np.clip(.55 + .45 * np.cos(fi - .4), 0, 1))                    # fondo spesso con la sua mezzaluna di luce
    for _ in range(9): x, y, q = g.uniform(-.034, .034), g.uniform(.014, .040), g.uniform(.00045, .0010); dd = np.hypot(X - x, H - y); C_ = mx(C_, luce, .60 * np.exp(-(dd / q) ** 2)); T.H += (.00012 * np.exp(-(dd / q) ** 2)).astype(np.float32)
    T.C = np.dstack([cv2.GaussianBlur(np.ascontiguousarray(C_, np.float32), (0, 0), .8), np.ones(H.shape, np.float32)])
    if aperta: T.C[..., 3] = (T.Y < p.righe[-2] - .0002).astype(np.float32)
    T.H += (.00010 * n1 * campana(H, .026, .026)).astype(np.float32); T.maschera('fuliggine', np.clip(.35 * liscio(H, .0560, .0585) * liscio(n1, -.6, 1.2) + .30 * liscio(n1 + .8 * n2, 1.3, 2.4), 0, .5)); p.righe = None; return p
def turacciolo(C, a, f, b, seme, m=8, fuori_=.0820):
    """ghierina d'ottone sull'orlo del collo, sughero scuro, due giri di spago col nodo e due capi"""
    g = np.random.default_rng(70 + seme); K = C - a * CZ + storto(seme, f, b, A(.062)); o = []
    gh = loft(giro(K, a, f, b, [.0610, .0619, .0643, .0667, .0677], [.0058, .0074, .0081, .0074, .0056], m), 'ottone', 'ghierina', [1, 0, 0, 1], angolo=80); T = tela.Tela(gh, passo=.0002); yg = gh.righe[2]; [T.linea([(-.03, y), (.03, y)], .0008, -.00025) for y in (gh.righe[1] + .0007, gh.righe[3] - .0007)]; n = cv2.GaussianBlur(g.normal(size=T.X.shape).astype(np.float32), (0, 0), 6); n /= n.std(); T.colore(esa('#CFA962'), .88 * np.clip(1.35 - np.abs(T.Y - yg) / .0026, 0, 1) * liscio(n, -2.2, .2)); o.append(gh)                      # bombata, cosi' prende la luce dall'alto; la mano la tiene lucida: senza, la patina dell'ottone la fa nera
    q = nz(a + f * g.uniform(-.08, .08) + b * g.uniform(-.08, .08)); s = loft(giro(K + (a - q) * .0665, q, f, b, [.0655, fuori_ - .0016, fuori_], [.0057, .0066, .0050], m, .2), 'legno', 'sughero', tappo=(False, True), angolo=50); h_ = s.righe
    for iso in (0, 2):
        T = tela.Tela(s, iso, passo=.00025); n = cv2.GaussianBlur(g.normal(size=T.X.shape).astype(np.float32), (0, 0), 3.2); n /= n.std(); n2 = cv2.GaussianBlur(g.normal(size=T.X.shape).astype(np.float32), (0, 0), 1.8); n2 /= n2.std(); c = esa('#6A513A') * (1 + .15 * n[..., None]); buchi = liscio(n2, 1.25, 1.8); c = c * (1 - .60 * buchi[..., None]); c = c * (1 - .50 * liscio(T.Y, h_[1] - .004, h_[0])[..., None]) if iso == 0 else c * .78; T.C = np.dstack([np.clip(c, 0, 1).astype(np.float32), np.ones(T.X.shape, np.float32)]); T.H -= (.00030 * buchi).astype(np.float32)
    o.append(s); sp = loft(giro(K, a, f, b, [.0562, .0569, .0604, .0610], [.0058, .0077, .0075, .0059], m), 'corda', 'spago', [1, 0, 1], angolo=80); T = tela.Tela(sp, passo=.0002); ym = (sp.righe[1] + sp.righe[2]) / 2; T.linea([(-.03, ym), (.03, ym + .0004)], .0010, -.0007, mat='nero'); T.colore(esa('#A8926A'), .78 * np.clip(np.abs(T.Y - ym) / .0009 - .35, 0, 1)); o.append(sp)
    an = g.uniform(-.7, .7); d = f * np.cos(an) + b * np.sin(an); l = np.cross(a, d); N = K + a * .0585 + d * .0082; o.append(L.tornio([(.0, -.0019), (.0019, .0), (.0, .0019)], 5, (N, l), 'corda', 'nodo', su=d))
    for sg, lu in ((-1, .0095), (1, .0070)): u = np.linspace(0, 1, 3)[:, None]; P = N + l * sg * (.0012 + .0042 * u) - a * lu * u ** 1.3 + d * (.0010 + .0024 * u * (1 - u) * 2 + .0018 * u); o.append(L.tubo(P, [.0009, .0009, .0012], 3, mat='corda', nome='capo', su=d))
    return o
def fiala(C, a, f, b, nome, seme=0, tappo=True, livello=.8, fuori_=.0820):
    o = [vetro(C, a, f, b, seme, 10, livello, not tappo)]; o += turacciolo(C, a, f, b, seme, 8, fuori_) if tappo else []; p = insieme(o, nome, 60); p.densita = 3.; return p
# ------------------------------------------------------------------ la fondina
def tasca(q, i):
    """tasca di cuoio modellata sulla fiala: fondo tondo tirato verso la striscia, bocca tagliata a mano piu' bassa davanti e un po' slabbrata, orlo ripiegato e cucito"""
    C, a, f, b = q['C'], q['a'], q['f'], q['b']; m = 12; fi = np.arange(m) / m * 2 * np.pi - np.pi; t = A([-.0318, -.0304, -.0262, -.0120, -.0024, -.0012, .0008, .0017, .0021, .0014, -.0130]); r = A([.0062, .0108, .0138, RT, RT + .0001, RT + .0008, RT + .0008, .0147, .0137, .0127, .0122]); g = np.random.default_rng(5 + i); e = g.uniform(0, 6.28, 4)
    bocca = .0030 * (1 - np.cos(fi)) - .0024 + .0007 * np.sin(2 * fi + e[0]) + .0004 * np.sin(3 * fi + e[3]); w = liscio(t, -.013, -.0022); w[-1] = 1.; ce = C + a * t[:, None] - f * (.0050 * (1 - np.clip(r / RT, 0, 1)) ** .8 * (t < -.02))[:, None]; sla = (.0010 * np.exp(-((fi - (.5, -.4, .3)[i]) / .75) ** 2))[None] * liscio(t, -.0060, .0010)[:, None]; sla[-1] = 0.
    k = 1 + (.026 * np.cos(2 * fi + e[1]) + .020 * np.cos(3 * fi + e[2]))[None] * liscio(t, .0005, -.008)[:, None]; k[-1] = 1.; R = ce[:, None] + (r[:, None] * k + sla)[..., None] * (np.cos(fi)[None, :, None] * f + np.sin(fi)[None, :, None] * b) + a * (bocca[None] * w[:, None])[..., None]
    nas = lambda j, c: ((R[j:j + 2][:, [c, (c + 1) % m]] - C) @ f).max() < -.0128                     # dietro, dentro la striscia: non si vede
    p = loft(R, 'cuoio', f'tasca{i}', [0, 0, 0, 0, 0, 0, 0, 0, 2, 2], tappo=(True, 'fondo'), angolo=62, salta=nas); h = p.righe; T = tela.Tela(p, passo=.0003); x = np.linspace(-.040, .040, 60); bo = np.interp(x / RT, fi, bocca); X, Y = T.X, T.Y; O = Y - np.interp(X / RT, fi, bocca).astype(np.float32); ru = lambda s: (lambda n: n / n.std())(cv2.GaussianBlur(g.normal(size=X.shape).astype(np.float32), (0, 0), s))
    yo, yi, yf, yp = h[4], h[7], h[2], (h[2] + h[3]) / 2                                                # O = quota rispetto alla bocca; yo = sotto l'orlo, yi = in cima, yf = spigolo del fondo, yp = pancia
    n, n3, n1, st = ru(9), ru(3), ru(1.3), dict(passo=.0058, lung=.0040, r=.00080, mat='corda'); T.cucitura(np.stack([x, yo - .0026 + bo * .95], 1), **st); T.linea(np.stack([x, yo - .0003 + bo], 1), .0011, -.0006); T.cucitura(np.stack([x, yf + .0026 + 0 * x], 1), **st)
    usu = .80 * np.exp(-((O - yi + .0002) / .0010) ** 2) * liscio(n + .5 * n3, -1.1, .9) + .62 * np.exp(-(((X - .003) / .0125) ** 2 + ((Y - yp) / .0080) ** 2)) * liscio(n + .7 * n3 + .5 * n1, -.4, 1.5) + .60 * np.exp(-((Y - yf + .0008) / .0014) ** 2) * liscio(n + .6 * n3, -.8, 1.3)      # orlo, pancia e spigolo del fondo lucidati dall'uso
    T.maschera('cuoio_chiaro', np.clip(usu, 0, .85)); col = np.zeros_like(X)
    for x0, l, s_ in ((g.uniform(-.012, -.002), .013, .0016), (g.uniform(.004, .014), .020, .0021)): col = np.maximum(col, np.exp(-((X - x0 - .0006 * n) / s_) ** 2) * liscio(O, yi - l, yi - l * .5) * .7)                                                                  # colature d'acquavite
    T.colore((.060, .030, .016), np.clip(col + .45 * np.exp(-((O - yo + .0004) / .0012) ** 2), 0, .8)); gr = [g.uniform(-.020, .020) for _ in range(4)]
    for x0 in gr: y0 = g.uniform(yf + .006, yo - .010); T.linea([(x0, y0), (x0 + g.uniform(-.006, .006), y0 + g.uniform(.002, .007))], .0006, -.0004, mat='cuoio_chiaro')                                                                                              # graffi
    T.H += (.00026 * n * liscio(Y, h[1], h[3]) + .00004 * n1 - .0008 * np.exp(-((X - .010 - .0010 * np.sin(Y * 260)) / .0011) ** 2) * campana(Y, yf + .006, .006) - .0007 * np.exp(-((X + .013 + .0010 * np.sin(Y * 220)) / .0010) ** 2) * campana(Y, yf + .005, .005)).astype(np.float32); p.righe = None; return p
def striscia():
    """la striscia che porta le tre tasche: alta quanto il cinturone ai capi, piu' su dietro le fiale"""
    c = cint(); s = np.r_[-LARGO, -.0495, -.0462, np.linspace(-.0415, .0415, 9), .0462, .0495, LARGO]; nu, nv = len(s), 5; th = angolo(s); cen = liscio(np.abs(s), .0490, .0410); hi = .5 + .46 + .26 * cen; lo = .5 - .46 - .09 * cen; V = np.linspace(0, 1, nv)[:, None]; K = lo + (hi - lo) * V; G = GS + SP + .0003 * np.sin(s * 90) - .0012 * np.clip((K - .95) / .3, 0, 1); P = c(np.broadcast_to(th, K.shape), K, G); p = L.piastra(P, sp=SP, interno=.3, fuori=A([0, M.Y0, 1.02]), mat='cuoio', nome='striscia'); mt = p.metri; T = tela.Tela(p, passo=.0004); q = np.concatenate([mt[0, :] + [0, .0032], mt[1:-1, -1] - [.0032, 0], mt[-1, ::-1] - [0, .0032], mt[1:-1, 0][::-1] + [.0032, 0]]); T.cucitura(q, .0048, .0032, .00055, mat='corda', chiusa=True); p.angolo = 50; return p
def passante(s0, i):
    """anello di cuoio attorno al cinturone, cucito sul capo della striscia, con la borchia"""
    c = cint(); th = float(angolo(s0)); sc = float(c.spesso(A(th))); q = [(.02, GS + SP + .0004), (.50, GS + SP + .0009), (.96, GS + SP + .0004), (1.055, .0012), (1.07, -.0018), (.97, -sc - .0004), (.50, -sc - .0006), (.03, -sc - .0004), (-.07, -.0018), (-.055, .0012)]; k, g = A(q).T; t, u, n = c.terna(A(th)); H = float(np.linalg.norm(c(A(th), 1.) - c(A(th), 0.))); o0 = c(A(th), .5); Q = np.stack([(k - .5) * H, g], 1); tq = nz(np.roll(Q, -1, 0) - np.roll(Q, 1, 0)); nq = np.stack([-tq[:, 1], tq[:, 0]], 1); nq = nq * np.sign((nq * (Q - [0, -sc / 2])).sum(1, keepdims=True)); w, e = PASSANTE / 2, .0021; prof = [(-w, 0), (-w * .93, e * .85), (0, e), (w * .93, e * .85), (w, 0)]
    R = A([[o0 + t * x + u * (Q[j, 0] + nq[j, 0] * y) + n * (Q[j, 1] + nq[j, 1] * y) for j in range(len(Q))] for x, y in prof]); R = np.roll(R, -5, 1)              # anelli lungo la larghezza: la cucitura UV resta dietro
    p = loft(R, 'cuoio', f'passante{i}', [1, 0, 0, 1], angolo=55); T = tela.Tela(p, passo=.0003); yy = (T.y0 + T.y1) / 2; x1 = T.x1 - .006
    for q_ in (-1, 1): T.cucitura([(-x1 * .95, yy + q_ * (w - .0024)), (x1 * .95, yy + q_ * (w - .0024))], .0046, .0031, .0005, mat='corda')
    p.righe = None; return [p, borchia(o0 + n * (GS + SP + .0009 + e - .0003), n, .0036, .0024)]
def borchia(C, n, r, h, m=8): a = np.linspace(0, np.pi / 2, 3); return L.tornio([(r * 1.22, 0), (r * 1.15, h * .30), (r * .98, h * .36)] + [(r * .98 * np.cos(x), h * (.36 + .64 * np.sin(x))) for x in a[1:]], m, (C, n), 'ottone', 'borchia')
def costruisci():
    e = ossa(); Q = posti(); o = [fiala(q['C'], q['a'], q['f'], q['b'], f'fia_{i + 1}', i, True, (.80, .76, .83)[i], (.0820, .0840, .0805)[i]).osso(f'Fiala{i + 1}') for i, q in enumerate(Q)]; c = cint()
    f = [striscia()] + [tasca(q, i) for i, q in enumerate(Q)]; [f.extend(passante(s, i)) for i, s in enumerate((-.0512, .0512))]
    for s in (-.5, .5): th = angolo(s * PASSO); f.append(borchia(c(th, 1.06, GS + SP - .0010), c.fuori(th), .0026, .0019, 7))
    p = insieme(f, 'fia_fondina', 62); p.densita = 1.7; o.append(p.osso(portante())); C, Y, Z, X = mano(); o.append(fiala(C, Y, Z, X, 'fia_mano', 5, False, .93).osso('FialaMano')); o[-1].ombra = False            # quasi sempre nascosta: non deve lasciare ombre dipinte sul palmo
    for p in o: p.foglio = 'A'
    return o
def mosse_storte():
    """le mosse salvate si portano dietro la rotazione a riposo che le fiale avevano quel giorno: se il cinturone cambia, quelle vecchie le storcono nelle tasche. Gradi di troppo, per gruppo di mosse"""
    import glob, scheletro as SC, glb; S = SC.costruisci(); o = {}
    for f_ in sorted(glob.glob(os.path.join(CAV, 'ws/mosse/[!_.]*.npz'))):
        Z = np.load(f_)
        for k in Z.files:
            n = k.split('|')[-1]
            if n in ('Fiala1', 'Fiala2', 'Fiala3') and '|q|' in k: r = glb.quat(S['R'][S['genitore'][n]].T @ S['R'][n]); d = float(np.degrees(2 * np.arccos(np.clip(np.abs(Z[k].astype(float) @ r), 0, 1))).max()); g_ = os.path.basename(f_)[:-4]; o[g_] = max(o.get(g_, 0), round(d, 1))
    return {k: v for k, v in o.items() if v > .5}
if __name__ == '__main__':
    import time; t0 = time.time(); pz = costruisci(); print({p.nome: p.tri() for p in pz}, sum(p.tri() for p in pz), 'triangoli', round(time.time() - t0, 1), 's'); IO.salva('fiale', pz)
    for q in posti(): print('centro', q['C'].round(4), 'asse', q['a'].round(3), 'angolo', round(float(np.degrees(q['th'])), 1))
    print('fondina e fiale sull\'osso', portante(), '; pesi del cinturone nei tre posti', [{k: round(v, 2) for k, v in cint().pesi(q['C']).items()} for q in posti()])
    if not os.environ.get('FIALE_OSSA'):
        st = mosse_storte()
        if st: print('ATTENZIONE: le mosse salvate storcono le fiale di', st, 'gradi: monta.py deve buttare le rotazioni di Fiala1..3 (vedi fiale_sfoltisci.py), oppure si riesportano tutte le mosse')
