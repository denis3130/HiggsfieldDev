"""Chiude una mano su un'arma finche' la tocca davvero: cerca posa del polso e angoli delle dita con penetrazione nulla, polpastrelli a contatto e giunture naturali.
Legge direttamente i modelli «tdn1» del gioco (braccio.json e l'arma). Uso: python strumenti/mani/presa.py [nome ...]  (elenco in prese.py) -> dati/pose.json"""
import sys, os, json, base64, math
import numpy as np
from scipy import ndimage as nd
from scipy.optimize import least_squares
QUI = os.path.dirname(os.path.abspath(__file__)); G = os.path.join(QUI, '..', '..')
DITA = ['pollice', 'indice', 'medio', 'anulare', 'mignolo']; OSSA_DITA = ['palmo'] + [d + k for d in DITA for k in '123']
def deb(s, t): return np.frombuffer(base64.b64decode(s), t)
def leggi_pezzo(p):
    q = deb(p['pos']['b'], np.uint16).reshape(-1, 4)[:, :3]; P = np.array(p['pos']['o']) + np.array(p['pos']['s']) * q; N = deb(p['nor'], np.int8).reshape(-1, 4)[:, :3] / 127.; T = deb(p['idx'], np.uint32 if p['i32'] else np.uint16).reshape(-1, 3); return P, N, T
def rq(q): x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def qr(R):
    t = np.trace(R)
    if t > 0: s = math.sqrt(t + 1) * 2; q = [(R[2, 1] - R[1, 2]) / s, (R[0, 2] - R[2, 0]) / s, (R[1, 0] - R[0, 1]) / s, s / 4]
    else: i = int(np.argmax(np.diag(R))); j, k = (i + 1) % 3, (i + 2) % 3; s = math.sqrt(max(1e-12, 1 + R[i, i] - R[j, j] - R[k, k])) * 2; q = [0, 0, 0, (R[k, j] - R[j, k]) / s]; q[i] = s / 4; q[j] = (R[j, i] + R[i, j]) / s; q[k] = (R[k, i] + R[i, k]) / s
    q = np.array(q); q = q / np.linalg.norm(q); return q if q[3] >= 0 else -q
def rv(v):
    t = np.linalg.norm(v)
    if t < 1e-9: return np.eye(3)
    k = v / t; K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


class Mano:
    def __init__(s, file=os.path.join(G, 'assets', 'braccia', 'braccio.json'), passo=1):
        j = json.load(open(file)); s.n = [o['n'] for o in j['ossa']]; s.p = [o['p'] for o in j['ossa']]; s.t = np.array([o['t'] for o in j['ossa']]); s.R = np.array([rq(o['r']) for o in j['ossa']]); W = []
        for i in range(len(s.n)):
            M = np.eye(4); M[:3, :3], M[:3, 3] = s.R[i], s.t[i]; W.append(M if s.p[i] < 0 else W[s.p[i]] @ M)
        s.W0 = np.array(W); s.ip = s.n.index('polso'); inv = np.linalg.inv(s.W0); p = [q for q in j['pezzi'] if j['materiali'][q['m']]['nome'] == 'guanto'][0]; P, N, T = leggi_pezzo(p)
        I = deb(p['skin']['i'], np.uint8).reshape(-1, 4).astype(int); w = deb(p['skin']['w'], np.uint8).reshape(-1, 4) / 255.; _, u = np.unique(np.round(P * 1e5).astype(np.int64), axis=0, return_index=True); P, N, I, w = P[u], N[u], I[u], w[u]
        ok = np.isin(I[:, 0], [i for i, n in enumerate(s.n) if n == 'polso' or n in OSSA_DITA]) & (((P - s.W0[s.ip][:3, 3]) @ s.W0[s.ip][:3, 1]) > .004); P, N, I, w = P[ok][::passo], N[ok][::passo], I[ok][::passo], w[ok][::passo]
        s.P, s.N, s.I, s.w = P, N, I, w; h = np.concatenate([P, np.ones((len(P), 1))], 1); s.B = np.stack([np.einsum('nij,nj->ni', inv[I[:, k]], h) * w[:, k:k + 1] for k in range(4)], 1)  # punti gia' nel sistema dell'osso, pesati
        s.BN = np.stack([np.einsum('nij,nj->ni', inv[I[:, k]][:, :3, :3], N) * w[:, k:k + 1] for k in range(4)], 1); s.dom = I[np.arange(len(I)), w.argmax(1)]; s.file = file
        s.cat = [i for i, n in enumerate(s.n) if n in OSSA_DITA]; s.locale = {}
        for i, n in enumerate(s.n):  # lato del palmo di ogni falange: normale contro la Z dell'osso (dorso); per il pollice contro la sua Z
            k = s.dom == i; q = s.P[k] - s.W0[i][:3, 3]; loc = q @ s.W0[i][:3, :3]; nl = s.N[k] @ s.W0[i][:3, :3]; s.locale[n] = (np.where(k)[0], loc, nl)
        s.lungo = {d: s.locale[d + '3'][1][:, 1].max() for d in DITA}
    def maglia(s, posa):  # tutta la maglia (guanto e pelle fino a 12 cm dal polso) nella posa salvata
        j = json.load(open(s.file)); fuori = []; W = s.W0.copy(); A = np.eye(4); A[:3, :3] = rq(posa['q']); A[:3, 3] = posa['p']; W[s.ip] = A; D = np.array(posa['dita']).reshape(-1, 4)
        for i, n in enumerate(s.n):
            if n in OSSA_DITA: M = np.eye(4); M[:3, :3] = rq(D[OSSA_DITA.index(n)]); M[:3, 3] = s.t[i]; W[i] = W[s.p[i]] @ M
        inv = np.linalg.inv(s.W0); braccio = [i for i, n in enumerate(s.n) if n in ('spalla', 'gomito', 'giro1', 'giro2')]
        for i in braccio: W[i] = A @ inv[s.ip] @ s.W0[i]
        for p in j['pezzi']:
            P, N, T = leggi_pezzo(p); I = deb(p['skin']['i'], np.uint8).reshape(-1, 4).astype(int); w = deb(p['skin']['w'], np.uint8).reshape(-1, 4) / 255.; h = np.concatenate([P, np.ones((len(P), 1))], 1); MM = W @ inv; Q = sum(np.einsum('nij,nj->ni', MM[I[:, k]][:, :3], h) * w[:, k:k + 1] for k in range(4)); k = ((P - s.W0[s.ip][:3, 3]) @ s.W0[s.ip][:3, 1]) > -.12; fuori.append((Q, T[k[T].all(1)]))
        return fuori
    # x: [px,py,pz, rx,ry,rz, palmo, pollice(3 base, 2 pieghe), per ogni altro dito: apertura, piega1, piega2, piega3]
    NX = 6 + 1 + 5 + 16
    def ossa(s, x, M0):
        W = s.W0.copy(); A = np.eye(4); A[:3, :3] = M0[:3, :3] @ rv(x[3:6]); A[:3, 3] = M0[:3, 3] + x[:3]; W[s.ip] = A; L = {}
        L['palmo'] = rx(-x[6]); L['pollice1'] = rv(x[7:10]); L['pollice2'] = rx(x[10]); L['pollice3'] = rx(x[11])
        for k, d in enumerate(DITA[1:]): q = x[12 + 4 * k:16 + 4 * k]; L[d + '1'] = rz(q[0]) @ rx(-q[1]); L[d + '2'] = rx(-q[2]); L[d + '3'] = rx(-q[3])
        for i in s.cat: M = np.eye(4); M[:3, :3] = s.R[i] @ L[s.n[i]]; M[:3, 3] = s.t[i]; W[i] = W[s.p[i]] @ M
        return W, L
    def pelle(s, W): return sum(np.einsum('nij,nj->ni', W[s.I[:, k]][:, :3], s.B[:, k]) for k in range(4))
    def normali(s, W): return sum(np.einsum('nij,nj->ni', W[s.I[:, k]][:, :3, :3], s.BN[:, k]) for k in range(4))


class Campo:
    """distanza con segno (m) da un'arma, su una griglia: negativa dentro"""
    def __init__(s, file, specchio=False, passo=.0012, escludi=(), margine=.03, solo=None, mani=(), ingombri=()):
        j = json.load(open(file)); s.j = j; Pt = []; s.maglie = []
        for p in j['pezzi']:
            if p['n'] in escludi or (solo and p['n'] not in solo): continue
            P, N, T = leggi_pezzo(p); P = P * ([-1, 1, 1] if specchio else 1); s.maglie.append((p['n'], P, T)); a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; l = np.maximum(np.linalg.norm(b - a, axis=1), np.maximum(np.linalg.norm(c - a, axis=1), np.linalg.norm(c - b, axis=1))); n = np.clip(np.ceil(l / (passo * .55)).astype(int), 1, 200)
            for m in np.unique(n):
                k = n == m; g = [(i / m, h / m) for i in range(m + 1) for h in range(m + 1 - i)]; g = np.array(g); Pt.append((a[k][:, None] + (b - a)[k][:, None] * g[None, :, :1] + (c - a)[k][:, None] * g[None, :, 1:]).reshape(-1, 3))
        for P, T in mani:  # maglia di una mano in posa (coordinate dell'arma)
            P = P * ([-1, 1, 1] if specchio else 1); a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; g = np.array([(i / 4, h / 4) for i in range(5) for h in range(5 - i)]); Pt.append((a[:, None] + (b - a)[:, None] * g[None, :, :1] + (c - a)[:, None] * g[None, :, 1:]).reshape(-1, 3))
        for a, b in ingombri:  # scatole dove la mano non puo' stare (per esempio la corsa del carrello)
            a, b = np.array(a, float), np.array(b, float); n = np.maximum(2, np.ceil((b - a) / (passo * .8)).astype(int)); q = np.stack(np.meshgrid(*[np.linspace(a[i], b[i], n[i]) for i in range(3)], indexing='ij'), -1).reshape(-1, 3); q = q[((q <= a + 1e-9) | (q >= b - 1e-9)).any(1)]; Pt.append(q * ([-1, 1, 1] if specchio else 1))
        Pt = np.concatenate(Pt); s.o = Pt.min(0) - margine; s.h = passo; dim = np.ceil((Pt.max(0) + margine - s.o) / passo).astype(int) + 1; occ = np.zeros(dim, bool); i = np.round((Pt - s.o) / passo).astype(int); occ[i[:, 0], i[:, 1], i[:, 2]] = True
        muro = nd.binary_dilation(occ, iterations=1); et, _ = nd.label(~muro); fuori = et == et[0, 0, 0]; pieno = nd.binary_erosion(~fuori, iterations=1) | occ; s.D = ((nd.distance_transform_edt(~pieno) - nd.distance_transform_edt(pieno)) * passo + passo * .5 * np.where(pieno, 1, -1)).astype(np.float32); s.pieno = pieno
    def __call__(s, P):
        q = (P - s.o) / s.h; lim = np.array(s.D.shape) - 1.001; c = np.clip(q, 0, lim); fuori = np.linalg.norm((q - c) * s.h, axis=1); i = c.astype(int); f = c - i; r = 0
        for a in (0, 1):
            for b in (0, 1):
                for d in (0, 1): r = r + s.D[i[:, 0] + a, i[:, 1] + b, i[:, 2] + d] * (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if d else 1 - f[:, 2])
        return r + fuori


def base(fw, su):  # polso: Y = verso le dita, Z = dorso
    y = np.array(fw, float); y /= np.linalg.norm(y); z = np.array(su, float); z -= y * (z @ y); z /= np.linalg.norm(z); return np.stack([np.cross(y, z), y, z], 1)


#            apertura  piega1       piega2       piega3
LIMITI = dict(ap=(-.30, .30), p1=(-.45, 1.75), p2=(-.05, 1.95), p3=(-.10, 1.35))
RAGGI = {'pollice': (.0135, .0118, .0105), 'indice': (.0115, .0098, .0085), 'medio': (.0115, .0100, .0088), 'anulare': (.0110, .0096, .0084), 'mignolo': (.0100, .0086, .0076)}


# In questo scheletro la Z delle dita va verso il dorso, quella del pollice verso il polpastrello: l'unghia del pollice sta a -Z. Nelle prese si scrive tutto come per le altre dita (z negativa = polpastrello, asse 2 = verso dell'unghia) e il segno si gira qui.
def su(osso): return -1. if osso.startswith('pollice') else 1.
BASE_POLLICE = np.array([1.4, .55, 1.4])  # quanto può girare la base (giro per asse): attorno a se stesso un pollice vero gira poco, se no finisce con l'unghia contro l'oggetto


def scrivi(mano, x, M0): W, L = mano.ossa(x, M0); m = W[mano.ip]; return dict(p=[round(float(v), 5) for v in m[:3, 3]], q=[round(float(v), 6) for v in qr(m[:3, :3])], dita=[round(float(v), 5) for n in OSSA_DITA for v in qr(mano.R[mano.n.index(n)] @ L[n])])


def gruppi_di(mano):
    g = {}
    for n, (idx, loc, nl) in mano.locale.items():
        if n[:-1] in DITA: k = nl[:, 2] * su(n) < -.35; g[n] = idx[k & (loc[:, 1] > .2 * loc[:, 1].max())]; g[n + '*'] = idx[loc[:, 1] > (.0 if n[-1] != '1' else .35) * loc[:, 1].max()]
    ip, lp, np_ = mano.locale['polso']; i2, l2, n2 = mano.locale['palmo']; g['palmo'] = np.concatenate([ip[np_[:, 2] < -.5], i2[n2[:, 2] < -.5]]); g['mano*'] = np.concatenate([ip, i2]); return g


def risolvi(mano, campo, c, verboso=True):
    """1. il polso si sistema perche' il palmo appoggi; 2. medio, anulare e mignolo si chiudono falange per falange fino al contatto; 3. indice e pollice cercano il loro punto.
    c: polso, dita (verso delle dita), dorso; chiudi={dito: apertura}; punti={dito: dict(p=bersaglio del polpastrello, verso=..., x0=...)}; fisse={dito: [ap,p1,p2,p3]}"""
    M0 = np.eye(4); M0[:3, :3] = base(c['dita'], c['dorso']); M0[:3, 3] = c['polso']; x = np.zeros(Mano.NX); x[6] = c.get('coppa', .10); K = {d: 12 + 4 * i for i, d in enumerate(DITA[1:])}; g = gruppi_di(mano); iR = {n: i for i, n in enumerate(mano.n)}
    x[7:12] = c.get('pollice', [0, 0, 0, .15, .1])
    ap = lambda d: (lambda q: q.get('ap', 0) if isinstance(q, dict) else q)(c.get('chiudi', {}).get(d, 0)); dr = [.7, .9, .55] if c.get('grezza') else [.15, .15, .10]
    for d in DITA[1:]: x[K[d]:K[d] + 4] = c.get('fisse', {}).get(d, [ap(d)] + dr)
    if c.get('grezza'): return scrivi(mano, x, M0), x, None
    molle = c.get('molle', .0012); sotto = lambda q: np.clip(-q - molle, 0, None)
    if not c.get('polso_fermo'):
        def res(z):
            y = x.copy(); y[:6] = z; W, _ = mano.ossa(y, M0); d = campo(mano.pelle(W)); m = d[g['mano*']]; r = [sotto(m) * 260., z * np.array([14, 14, 14, .45, .45, .45]), [(np.sort(d[g['palmo']])[:25].mean() + .0004) * 700.]]
            for o, loc, t, w in c.get('appoggi', ()): r.append((W[iR[o]][:3, :3] @ np.array(loc) + W[iR[o]][:3, 3] - np.array(t)) * 100. * w)
            return np.concatenate([np.atleast_1d(np.asarray(k, float)).reshape(-1) for k in r])
        s = least_squares(res, np.zeros(6), x_scale=[.01] * 3 + [.2] * 3, diff_step=1e-4, max_nfev=40); x[:6] = s.x
    def dist(y, nomi): W, _ = mano.ossa(y, M0); q = np.concatenate([g[n] for n in nomi]); P = sum(np.einsum('nij,nj->ni', W[mano.I[q, k]][:, :3], mano.B[q, k]) for k in range(4)); d = campo(P); L = np.cumsum([0] + [len(g[n]) for n in nomi]); return [np.sort(d[a:b])[:4].mean() for a, b in zip(L, L[1:])]
    # le dita avvolgono: ogni falange cerca la superficie, senza entrarci; ognuna accanto alla vicina
    fatte = []
    for d, q in c.get('chiudi', {}).items():
        k = K[d]; q = q if isinstance(q, dict) else dict(ap=q); lo = np.array([LIMITI[n][0] for n in ('ap', 'p1', 'p2', 'p3')]); hi = np.array([LIMITI[n][1] for n in ('ap', 'p1', 'p2', 'p3')]); peso = np.array(q.get('falangi', (.35, 1., 1.))); idx = np.concatenate([g[d + n + '*'] for n in '123']); tag = np.concatenate([np.full(len(g[d + n + '*']), i) for i, n in enumerate('123')]); pol = np.concatenate([np.isin(g[d + n + '*'], g[d + n]) for n in '123']); vic = q.get('accanto', fatte[-1] if fatte else None); meglio = None
        def asse(W, h): J = [W[iR[h + n]][:3, 3] for n in '123'] + [W[iR[h + '3']][:3, 3] + W[iR[h + '3']][:3, 1] * (mano.lungo[h] - .008)]; return np.array([J[a] + (J[a + 1] - J[a]) * u for a in range(3) for u in (.25, .6, .95)])
        for x0 in q.get('x0', ([0, .6, .8, .5], [0, .9, 1.2, .7], [0, .4, 1.3, .8])):
            x0 = np.clip(np.array(x0, float) + [q.get('ap', 0), 0, 0, 0], lo + 1e-3, hi - 1e-3); rif = np.array([q.get('ap', 0), .75, 1.05, .65])
            def res(z):
                y = x.copy(); y[k:k + 4] = z; W, _ = mano.ossa(y, M0); P = sum(np.einsum('nij,nj->ni', W[mano.I[idx, h]][:, :3], mano.B[idx, h]) for h in range(4)); D = campo(P); r = [sotto(D) * 300., (z - rif) * np.array([.35, .05, .05, .08]), [(z[3] - .62 * max(z[2], 0)) * .25]]
                r.append([np.clip(np.sort(D[(tag == i) & pol])[:4].mean() + .0008, -.002, .02) * 130. * peso[i] for i in range(3)])
                if vic: E = np.linalg.norm(asse(W, d)[3:] - asse(W, vic)[3:], axis=1) - (np.repeat(RAGGI[d], 3) + np.repeat(RAGGI[vic], 3))[3:] * .97; r.append(np.where(E < 0, E * 110., E * 28.))
                return np.concatenate([np.atleast_1d(np.asarray(h, float)).reshape(-1) for h in r])
            s = least_squares(res, x0, bounds=(lo, hi), diff_step=1e-4, max_nfev=40)
            if meglio is None or s.cost < meglio.cost: meglio = s
        x[k:k + 4] = meglio.x; fatte.append(d)
        if verboso: print(f"  {d}: costo {meglio.cost:.3f}", meglio.x.round(2).tolist())
    for d, q in c.get('punti', {}).items():
        J = slice(7, 12) if d == 'pollice' else slice(K[d], K[d] + 4); lo, hi = (np.r_[-BASE_POLLICE, -.35, -.35], np.r_[BASE_POLLICE, 1., 1.35]) if d == 'pollice' else (np.array([LIMITI[k][0] for k in ('ap', 'p1', 'p2', 'p3')]), np.array([LIMITI[k][1] for k in ('ap', 'p1', 'p2', 'p3')])); meglio = None
        for x0 in q['x0']:
            x0 = np.clip(np.array(x0, float), lo + 1e-3, hi - 1e-3); w = np.array([.10] * 3 + [.10, .12]) if d == 'pollice' else np.array([.30, .06, .06, .06])
            def res(z):
                y = x.copy(); y[J] = z; W, _ = mano.ossa(y, M0); i = np.concatenate([g[d + k + '*'] for k in '123']); P = sum(np.einsum('nij,nj->ni', W[mano.I[i, k]][:, :3], mano.B[i, k]) for k in range(4)); D = campo(P); F = W[iR[d + '3']]; r = [sotto(D) * 300., (z - x0) * w * q.get('priori', 1.)]
                r.append((F[:3, :3] @ np.array(q.get('loc', [0, mano.lungo[d] * .55, -RAGGI[d][2] * su(d)])) + F[:3, 3] - np.array(q['p'])) * 100. * q.get('peso', 1.))
                if 'verso' in q: v = np.array(q['verso'], float); r.append((F[:3, 1] - v / np.linalg.norm(v)) * q.get('peso_verso', .5))
                if 'dorso' in q: v = np.array(q['dorso'], float); r.append((F[:3, 2] * su(d) - v / np.linalg.norm(v)) * q.get('peso_dorso', .35))
                if 'tocca' in q: L = np.cumsum([0] + [len(g[d + k + '*']) for k in '123']); r.append([(np.sort(D[L[k]:L[k + 1]])[:4].mean() + .0006) * 400. * w for k, w in enumerate(q['tocca']) if w])
                if d != 'pollice': r.append([(z[3] - .6 * max(z[2], 0)) * .15])
                # non attraversa le altre dita
                A = [W[iR[d + k]][:3, 3] for k in '123'] + [F[:3, 3] + F[:3, 1] * (mano.lungo[d] - .008)]; A = np.array([A[a] + (A[a + 1] - A[a]) * u for a in range(3) for u in (.25, .6, .95)]); ra = np.repeat(RAGGI[d], 3)
                for h in DITA:
                    if h == d: continue
                    B = [W[iR[h + k]][:3, 3] for k in '123'] + [W[iR[h + '3']][:3, 3] + W[iR[h + '3']][:3, 1] * (mano.lungo[h] - .008)]; B = np.array([B[a] + (B[a + 1] - B[a]) * u for a in range(3) for u in (.25, .6, .95)]); E = np.linalg.norm(A[:, None] - B[None], axis=2) - (ra[:, None] + np.repeat(RAGGI[h], 3)[None]) * .90; E[:3, :3] = 1; r.append(np.clip(-E, 0, None).reshape(-1) * 100.)
                return np.concatenate([np.atleast_1d(np.asarray(k, float)).reshape(-1) for k in r])
            s = least_squares(res, x0, bounds=(lo, hi), diff_step=1e-4, max_nfev=50)
            if meglio is None or s.cost < meglio.cost: meglio = s
        x[J] = meglio.x
        if verboso: print(f"  {d}: costo {meglio.cost:.3f}", meglio.x.round(2).tolist())
    W, L = mano.ossa(x, M0); print('  base del pollice', W[iR['pollice1']][:3, 3].round(3), 'lungo', round(float(np.linalg.norm(mano.t[iR['pollice2']]) + np.linalg.norm(mano.t[iR['pollice3']]) + mano.lungo['pollice']), 3), 'punta', (W[iR['pollice3']][:3, 3] + W[iR['pollice3']][:3, 1] * mano.lungo['pollice']).round(3)); d = campo(mano.pelle(W)); print(f"  penetrazione max {max(0, -d.min()) * 1000:.1f} mm, punti oltre 2 mm: {(d < -.002).sum()} su {len(d)}; contatti mm:", {n: round(float(np.sort(d[g[n]])[:5].mean() * 1000), 1) for n in ['palmo'] + [f + k for f in c.get('chiudi', {}) for k in '123'] + [f + '3' for f in c.get('punti', {})]}); print('  polso', x[:6].round(3).tolist(), 'dita', {f: x[K[f]:K[f] + 4].round(2).tolist() for f in DITA[1:]})
    return scrivi(mano, x, M0), x, None


def insieme(mano, campo, c, verboso=True):
    """polso, palmo e dita tutti insieme, partendo da una posa gia' vicina (c['x0'] degli angoli). c: polso, dita, dorso, coppa, pollice, x0={dito:[ap,p1,p2,p3]}, tocca={gruppo:peso}, punti=[(osso,[loc],[bersaglio],peso)], versi=[(osso,asse,verso,peso)], accanto=1"""
    M0 = np.eye(4); M0[:3, :3] = base(c['dita'], c['dorso']); M0[:3, 3] = c['polso']; x0 = np.zeros(Mano.NX); x0[6] = c.get('coppa', .12); x0[7:12] = c.get('pollice', [0, 0, 0, .15, .1]); K = {d: 12 + 4 * i for i, d in enumerate(DITA[1:])}; g = gruppi_di(mano); iR = {n: i for i, n in enumerate(mano.n)}
    for d in DITA[1:]: x0[K[d]:K[d] + 4] = c.get('x0', {}).get(d, [0, .7, .9, .55])
    if c.get('grezza'): return scrivi(mano, x0, M0), x0, None
    if c.get('prima'):  # prima un dito alla volta col polso fermo, da piu' partenze: poi tutto insieme si sistema da li'
        x0 = risolvi(mano, campo, {**{k: v for k, v in c.items() if k not in ('punti', 'fisse', 'chiudi', 'pollice')}, 'polso_fermo': 1, 'pollice': c.get('pollice', [0, 0, 0, .15, .1]), **c['prima']}, verboso)[1].copy()
    L1 = [LIMITI[k][0] for k in ('ap', 'p1', 'p2', 'p3')]; H1 = [LIMITI[k][1] for k in ('ap', 'p1', 'p2', 'p3')]; lo = np.concatenate([[-.06] * 3, [-.7] * 3, [0], -BASE_POLLICE, [-.35, -.35], L1 * 4]); hi = np.concatenate([[.06] * 3, [.7] * 3, [.4], BASE_POLLICE, [1., 1.35], H1 * 4]); x0 = np.clip(x0, lo + 1e-3, hi - 1e-3); fer = c.get('polso_libero', 1.)
    pr = np.concatenate([np.full(3, 14. / fer), np.full(3, .45 / fer), [.2], np.full(3, .10), [.10, .12], np.tile([.30, .06, .06, .06], 4)]) * c.get('priori', 1.); tocca = c.get('tocca') or {**{d + n: w for d in DITA[1:] for n, w in zip('123', (.35, 1., 1.))}, 'palmo': 1., 'pollice2': .4, 'pollice3': .8}; molle = c.get('molle', .0012); coppie = c.get('coppie', [('indice', 'medio'), ('medio', 'anulare'), ('anulare', 'mignolo')])
    def asse(W, h): J = [W[iR[h + n]][:3, 3] for n in '123'] + [W[iR[h + '3']][:3, 3] + W[iR[h + '3']][:3, 1] * (mano.lungo[h] - .008)]; return np.array([J[a] + (J[a + 1] - J[a]) * u for a in range(3) for u in (.25, .6, .95)])
    def res(x, parti=False):
        W, _ = mano.ossa(x, M0); D = campo(mano.pelle(W)); r = [np.clip(-D - molle, 0, None) * 230., (x - x0) * pr, (x[15::4] - .62 * np.clip(x[14::4], 0, None)) * .22, [np.clip(np.sort(D[g[n]])[:4].mean() + .0008, -.002, .03) * 110. * w for n, w in tocca.items()]]
        for o, loc, t, w in c.get('punti', ()): r.append((W[iR[o]][:3, :3] @ (np.array(loc) * [1, 1, su(o)]) + W[iR[o]][:3, 3] - np.array(t)) * 100. * w)
        for o, k, v, w in c.get('versi', ()): r.append((W[iR[o]][:3, k] * (su(o) if k == 2 else 1) - np.array(v) / np.linalg.norm(v)) * w)
        S = {d: asse(W, d) for d in DITA}; R = {d: np.repeat(RAGGI[d], 3) for d in DITA}
        for a, b in coppie: E = np.linalg.norm(S[a][3:] - S[b][3:], axis=1) - (R[a] + R[b])[3:] * .97; r.append(np.where(E < 0, E * 110., E * (22. * c.get('accanto', 1.))))
        for b in ('indice', 'medio', 'anulare'): E = np.linalg.norm(S['pollice'][3:, None] - S[b][None], axis=2) - (R['pollice'][3:, None] + R[b][None]) * .92; r.append(np.clip(-E, 0, None).reshape(-1) * 90.)
        if parti: return [round(float((np.asarray(q) ** 2).sum()) / 2, 3) for q in r]
        return np.concatenate([np.atleast_1d(np.asarray(q, float)).reshape(-1) for q in r])
    s = least_squares(res, x0, bounds=(lo, hi), x_scale=np.concatenate([[.01] * 3, np.full(Mano.NX - 3, .25)]), diff_step=1e-4, max_nfev=c.get('passi', 45)); x = s.x; W, _ = mano.ossa(x, M0); d = campo(mano.pelle(W))
    if verboso: print(f"  costo {s.cost:.2f}, parti {res(x, True)}\n  penetrazione max {max(0, -d.min()) * 1000:.1f} mm, oltre 2 mm: {(d < -.002).sum()} su {len(d)}; mm:", {n: round(float(np.sort(d[g[n]])[:5].mean() * 1000), 1) for n in tocca}); print('  polso', x[:6].round(3).tolist(), 'palmo', x[6].round(2), 'pollice', x[7:12].round(2).tolist(), 'dita', {f: x[K[f]:K[f] + 4].round(2).tolist() for f in DITA[1:]})
    return scrivi(mano, x, M0), x, None


def pollice(mano, campo, posa):
    """quanto distano dall'oggetto il polpastrello e l'unghia del pollice (mm): il polpastrello deve essere il più vicino"""
    W = mano.W0.copy(); A = np.eye(4); A[:3, :3] = rq(posa['q']); A[:3, 3] = posa['p']; W[mano.ip] = A; q = np.array(posa['dita']).reshape(-1, 4)
    for i in mano.cat: M = np.eye(4); M[:3, :3] = rq(q[OSSA_DITA.index(mano.n[i])]); M[:3, 3] = mano.t[i]; W[i] = W[mano.p[i]] @ M
    w = W[mano.n.index('pollice3')]; return [float(campo((w[:3, :3] @ np.array([0, .016, -z * su('pollice3')]) + w[:3, 3])[None])[0] * 1000) for z in (.0105, -.0105)]


if __name__ == '__main__':
    import time, prese; scelte = [a for a in sys.argv[1:] if a[0] != '-'] or list(prese.PRESE); f = os.path.join(G, 'dati', 'pose.json'); D = json.load(open(f)) if os.path.exists(f) else {}; mano = Mano(passo=3); campi = {}
    for n in scelte:
        c = prese.PRESE[n]; t = time.time(); print(n); k = (c['arma'], bool(c.get('specchio')), tuple(c.get('escludi', ())), c.get('sopra'), tuple(c.get('solo', ())))
        if c['arma'] is None: r = prese.libera(mano, c)
        else:
            if k not in campi: campi[k] = Campo(os.path.join(G, 'assets', 'armi', c['arma'] + '.json'), k[1], escludi=k[2], solo=k[4] or None, mani=mano.maglia(D[k[3]]) if k[3] else (), ingombri=c.get('ingombri', ()))
            fai = insieme if c.get('insieme') else risolvi; D[n + '_x0'] = fai(mano, campi[k], {**c, 'grezza': 1})[0] if '--grezza' in sys.argv else None
            r = fai(mano, campi[k], c)[0] if '--grezza' not in sys.argv else D[n + '_x0']; a, b = pollice(mano, campi[k], r); print(f"  pollice: polpastrello a {a:.1f} mm dall'oggetto, unghia a {b:.1f} mm" + ('   <-- ATTENZIONE: è girato al contrario' if b < a else ''))
        D = json.load(open(f)) if os.path.exists(f) else {}; D[n] = r; json.dump(D, open(f + '.tmp', 'w'), separators=(',', ':')); os.replace(f + '.tmp', f); print(f'  {time.time() - t:.1f} s', flush=True)
