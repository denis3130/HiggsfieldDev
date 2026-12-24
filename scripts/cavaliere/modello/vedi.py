# vedi.py: anteprima in meno di un secondo, senza Blender (z-buffer in numba, luce da studio, ombra, contatto, dettagli delle Tele).
# from vedi import vedi, GIRO
# vedi(pezzi, 'prove/x.png', [dict(az=20, el=5, centro=(0,0,1.3), alto=.9, nome='tre quarti')], corpo=True, posa=None, w=440, h=600)
#   az 0 davanti, 90 la sua sinistra, 180 dietro, 270 la sua destra; alto = metri inquadrati in verticale; centro in spazio Blender
#   posa: None (riposo), nome in POSE ('guardia','corsa','capriola','braccia_su','fendente','accovacciato','testa_giu'...), oppure {osso: (gradi x, y, z) nel riferimento dell'osso}
#   nero=True sagoma; fili=True spigoli della maglia; tinta='creta' tutto grigio opaco (per giudicare le forme)
import os, sys, math, time
import numpy as np, numba as nb, cv2
import dipingi as D
from tela import leggi
CAV = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
METALLI = dict(acciaio=.40, acciaio_scuro=.46, ferro=.6, lama=.26, ottone=.38, maglia=.5)
_lin = lambda c: np.where(np.asarray(c) <= .04045, np.asarray(c) / 12.92, ((np.asarray(c) + .055) / 1.055) ** 2.4)
_CREMA = dict(corpo='#8A6B58', creta='#8D8983', occhio='#D8D4CB', fuoco='#FFB347', barba='#3B3029', iride='#6E7568')

@nb.njit(fastmath=True, cache=True)
def _raster(S, Q, W, H, zb, ti, b0, b1):
    for t in range(len(S)):
        x0, y0, x1, y1, x2, y2 = S[t, 0, 0], S[t, 0, 1], S[t, 1, 0], S[t, 1, 1], S[t, 2, 0], S[t, 2, 1]; a = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(a) < 1e-9: continue
        i0 = max(int(math.floor(min(x0, x1, x2))), 0); i1 = min(int(math.ceil(max(x0, x1, x2))), W - 1); j0 = max(int(math.floor(min(y0, y1, y2))), 0); j1 = min(int(math.ceil(max(y0, y1, y2))), H - 1); ia = 1 / a
        for j in range(j0, j1 + 1):
            for i in range(i0, i1 + 1):
                px, py = i + .5, j + .5; w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) * ia; w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) * ia; w2 = 1 - w0 - w1
                if w0 < -1e-6 or w1 < -1e-6 or w2 < -1e-6: continue
                q = w0 * Q[t, 0] + w1 * Q[t, 1] + w2 * Q[t, 2]                    # 1/profondità
                if q > zb[j, i]: zb[j, i] = q; ti[j, i] = t; b0[j, i] = w0 * Q[t, 0] / q; b1[j, i] = w1 * Q[t, 1] / q

@nb.njit(cache=True)
def _norm_angolo(V, T, cosa):
    n = len(T); N = np.zeros((n, 3)); A = np.zeros((n, 3))
    for t in range(n):
        a, b, c = V[T[t, 0]], V[T[t, 1]], V[T[t, 2]]; u = b - a; v = c - a; x = np.array([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]); l = math.sqrt((x * x).sum()) + 1e-20; N[t] = x / l
        for k in range(3):
            p, q, r = V[T[t, k]], V[T[t, (k + 1) % 3]], V[T[t, (k + 2) % 3]]; e, f = q - p, r - p; d = (e * f).sum() / (math.sqrt((e * e).sum() * (f * f).sum()) + 1e-20); A[t, k] = math.acos(min(1., max(-1., d))) * (l ** .5)
    cn = np.zeros(len(V) + 1, np.int64)
    for t in range(n):
        for k in range(3): cn[T[t, k] + 1] += 1
    cn = np.cumsum(cn); pos = cn[:-1].copy(); inc = np.zeros(3 * n, np.int64)
    for t in range(n):
        for k in range(3): inc[pos[T[t, k]]] = t * 3 + k; pos[T[t, k]] += 1
    O = np.zeros((n, 3, 3))
    for t in range(n):
        for k in range(3):
            s = np.zeros(3); v = T[t, k]
            for i in range(cn[v], cn[v + 1]):
                u = inc[i] // 3
                if (N[u] * N[t]).sum() >= cosa: s += N[u] * A[u, inc[i] % 3]
            l = math.sqrt((s * s).sum()); O[t, k] = s / l if l > 1e-12 else N[t]
    return O
def normali_angolo(V, T, gradi=40):
    """normali per angolo di triangolo (n,3,3): lisce dove le facce si piegano meno di `gradi`"""
    return _norm_angolo(np.asarray(V, np.float64), np.asarray(T, np.int64), math.cos(math.radians(gradi)))

def triangoli(pz):
    """(T, angoli, faccia): triangoli, indice dell'angolo per le UV, faccia di provenienza"""
    T, A, f_ = [], [], []; c = 0
    for i, f in enumerate(pz.F):
        n = len(f)
        if n == 4:                                                       # diagonale più corta: niente pieghe strane sulle piastre curve
            a, b, d, e = (pz.V[x] for x in f); g = ((a - d) ** 2).sum() <= ((b - e) ** 2).sum(); k = ((0, 1, 2), (0, 2, 3)) if g else ((0, 1, 3), (1, 2, 3))
        else: k = [(0, j, j + 1) for j in range(1, n - 1)]
        for q in k: T.append([f[x] for x in q]); A.append([c + x for x in q]); f_.append(i)
        c += n
    return np.array(T, np.int64), np.array(A, np.int64), np.array(f_, np.int64)

# ---------------------------------------------------------------- pose
_S = None
def scheletro():
    global _S
    if _S is None: import scheletro as SC; _S = SC.costruisci()
    return _S
POSE = {}
def _carica_pose():
    f = os.path.join(CAV, 'ws/pose.npz')
    if not POSE and os.path.exists(f): z = np.load(f, allow_pickle=True); POSE.update({k: z[k].item() for k in z.files})
    return POSE
def matrici_posa(posa):
    """{osso: 4x4 in spazio Blender} che porta un punto dal riposo alla posa. Le ossa non nominate seguono il genitore, quelle dell'armatura si calcolano da sole"""
    import glb, derivate as DV; S = scheletro(); G = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.]]); Rw, Pw, M = {}, {}, {}
    if isinstance(posa, str): posa = _carica_pose()[posa]
    q = posa.get('_quat', {}); L = {}
    for n in S['nomi']:
        g = S['genitore'][n]; L[n] = glb.mat(np.asarray(q[n])) if n in q else S['R'][n] if g is None else S['R'][g].T @ S['R'][n]
        if n in posa: a = np.radians(posa[n]); cx, sx, cy, sy, cz, sz = math.cos(a[0]), math.sin(a[0]), math.cos(a[1]), math.sin(a[1]), math.cos(a[2]), math.sin(a[2]); L[n] = L[n] @ (np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]))
    d = DV.calcola({n: x[None] for n, x in L.items()}, S); [L.__setitem__(n, x[0]) for n, x in d.items() if n not in posa]
    for n in S['nomi']:
        g = S['genitore'][n]; pl = np.asarray(posa.get('_bacino', S['P'][n])) if g is None else S['R'][g].T @ (S['P'][n] - S['P'][g]); pl = np.asarray(posa['_pos'][n]) if n in posa.get('_pos', {}) else pl; Rw[n] = L[n] if g is None else Rw[g] @ L[n]; Pw[n] = pl if g is None else Pw[g] + Rw[g] @ pl; A = np.eye(4); A[:3, :3] = Rw[n] @ S['R'][n].T; A[:3, 3] = Pw[n] - A[:3, :3] @ S['P'][n]; M[n] = G.T @ A @ G
    return M
def deforma(V, W, M):
    if not W: return V
    o = np.zeros_like(V); s = np.zeros(len(V))
    for n, w in W.items():
        i = np.where(w > 1e-4)[0]
        if len(i) and n in M: o[i] += w[i, None] * (V[i] @ M[n][:3, :3].T + M[n][:3, 3]); s[i] += w[i]
    r = s < 1e-6; o[~r] /= s[~r, None]; o[r] = V[r]; return o

# ---------------------------------------------------------------- scena
_corpo = None
def pezzo_corpo():
    global _corpo
    if _corpo is None:
        import lamiera as L; d = L.corpo(); u = np.unique(d['Fc']); m = -np.ones(len(d['V']), int); m[u] = np.arange(len(u)); F = m[d['Fc']]; _corpo = L.Pezzo(d['V'][u], F, np.zeros((F.size, 2)), np.zeros(len(F)), 'corpo', 'corpo'); _corpo.W = {k: w[u] for k, w in d['W'].items() if w[u].max() > 0}; _corpo.angolo = 180
    return _corpo
_memo, _memoN = {}, {}
def _normali_pelle(p, T, N, M):
    """normali del riposo (n,3,3) girate dai pesi delle ossa"""
    if not p.W: return N
    R = np.zeros((len(p.V), 3, 3)); s = np.zeros(len(p.V))
    for n, w in p.W.items():
        i = np.where(w > 1e-4)[0]
        if len(i) and n in M: R[i] += w[i, None, None] * M[n][:3, :3]; s[i] += w[i]
    R[s < 1e-6] = np.eye(3); O = np.einsum('tkij,tkj->tki', R[T], N); return O / (np.linalg.norm(O, axis=2, keepdims=True) + 1e-20)
def _prepara(p, M):
    k = id(p); 
    if k not in _memo or _memo[k][0] != len(p.F): _memo[k] = (len(p.F), triangoli(p))
    T, A, f = _memo[k][1]; V = p.V if M is None else deforma(p.V, p.W, M); kn = (k, len(p.F), getattr(p, 'angolo', 40), float(p.V[0].sum() + p.V[-1].sum()))
    if _memoN.get(k, (None,))[0] != kn: _memoN[k] = (kn, normali_angolo(p.V, T, getattr(p, 'angolo', 40)), p)
    N = _memoN[k][1]; return V, T, A, f, N if M is None else _normali_pelle(p, T, N, M)

def _inquadra(v, w, h):
    az, el = math.radians(v.get('az', 0)), math.radians(v.get('el', 5)); c = np.array(v.get('centro', (0, 0, .95)), float); alto = v.get('alto', 2.05); dist = v.get('dist', max(alto * 3.6, .5)); av = -np.array([math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)]); de = np.cross(av, [0, 0, 1]); de /= np.linalg.norm(de); su = np.cross(de, av); return c - av * dist, de, su, av, h / alto * dist, dist

def vedi(pezzi, via=None, viste=None, corpo=True, posa=None, w=440, h=600, colonne=None, nero=False, fili=False, tinta=None, sfondo=(.030, .034, .040), ss=2, dettagli=True, ritorna=False):
    t0 = time.time(); viste = viste or GIRO; pezzi = [p for p in pezzi if p is not None]; tutti = ([pezzo_corpo()] if corpo else []) + list(pezzi); M = None if posa is None else matrici_posa(posa)
    Vs, Ns, Us, Cs, Rs, Ms, Ip, Tf, Ks = [], [], [], [], [], [], [], [], []
    for ip, p in enumerate(tutti):
        V, T, A, f, N = _prepara(p, M); Vs.append(V[T]); Ns.append(N); Us.append(p.UV[A] if len(p.UV) else np.zeros((len(T), 3, 2))); m = p.mat[f] if tinta is None or (corpo and ip == 0) else np.array([tinta] * len(T), object); n = np.unique(m.astype(str), return_inverse=True); c = np.array([_lin(D.esa(D.TINTE[x][1] if x in D.TINTE else _CREMA.get(x, '#8D8983'))) for x in n[0]]); Cs.append(c[n[1]]); Rs.append(np.array([METALLI.get(x, .6 if x != 'cera' else .35) for x in n[0]])[n[1]]); Ms.append(np.array([x in METALLI for x in n[0]])[n[1]]); Ip.append(np.full(len(T), ip)); Tf.append(p.isola[f]); Ks.append(np.array([x == 'fuoco' for x in n[0]])[n[1]])
    P, N, U, C, Ro, Me, Ip, Is, Lu = (np.concatenate(x) for x in (Vs, Ns, Us, Cs, Rs, Ms, Ip, Tf, Ks)); W, H = w * ss, h * ss; L = np.array([1.5, -2.0, 1.7]); L /= np.linalg.norm(L)
    # ombra della chiave
    if not nero: a = np.cross(L, [0, 0, 1]); a /= np.linalg.norm(a); b = np.cross(a, L); q = P.reshape(-1, 3); ca = q.min(0) / 2 + q.max(0) / 2; ra = np.linalg.norm(q - ca, axis=1).max() + .01; ns = 1100 if w * h > 110000 else 700; Sx = np.stack([((P - ca) @ a / ra * .5 + .5) * ns, ((P - ca) @ b / ra * .5 + .5) * ns], -1); Dz = 10 + (P - ca) @ L; zs = np.zeros((ns, ns), np.float64); tmp = np.zeros((ns, ns), np.int32); _raster(Sx, Dz, ns, ns, zs, tmp, np.zeros((ns, ns)), np.zeros((ns, ns)))
    fuori = []
    for v in viste:
        o, de, su, av, foc, dist = _inquadra(v, W, H); R = P - o; z = R @ av; S = np.stack([W / 2 + (R @ de) / z * foc, H / 2 - (R @ su) / z * foc], -1); zb = np.zeros((H, W)); ti = np.full((H, W), -1, np.int32); b0, b1 = np.zeros((H, W)), np.zeros((H, W)); ok = (z > .02).all(1); S[~ok] = -9e9; _raster(S, 1 / np.maximum(z, 1e-3), W, H, zb, ti, b0, b1); im = np.zeros((H, W, 3)) + _lin(np.array(sfondo) * 0 + .15) if not nero else np.full((H, W, 3), .55); jj, ii = np.where(ti >= 0); t = ti[jj, ii]
        if nero: im[jj, ii] = 0
        elif len(t):
            B = np.stack([b0[jj, ii], b1[jj, ii], 1 - b0[jj, ii] - b1[jj, ii]], 1); n = np.einsum('ij,ijk->ik', B, N[t]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; p = np.einsum('ij,ijk->ik', B, P[t]); c, ro, me = C[t].copy(), Ro[t].copy(), Me[t].astype(float); vd = o - p; vd /= np.linalg.norm(vd, axis=1, keepdims=True); dietro = (n * vd).sum(1) < -.15; n[dietro] *= -1
            if dettagli and tinta != 'creta':
                uv = np.einsum('ij,ijk->ik', B, U[t]); ip, isl = Ip[t], Is[t]
                for k, pz in enumerate(tutti):
                    for iso, te in (getattr(pz, 'tele', None) or {}).items():
                        s = np.where((ip == k) & (isl == iso))[0]
                        if not len(s): continue
                        mx = (uv[s, 0] - te.x0) / te.passo - .5; my = (uv[s, 1] - te.y0) / te.passo - .5; sg = max(.6, dist / foc / te.passo * .45); Hh = cv2.GaussianBlur(te.H, (0, 0), sg); gx = leggi(cv2.Sobel(Hh, cv2.CV_32F, 1, 0, ksize=3) / 8 / te.passo, mx, my); gy = leggi(cv2.Sobel(Hh, cv2.CV_32F, 0, 1, ksize=3) / 8 / te.passo, mx, my)
                        tt = t[s]; e1, e2 = P[tt, 1] - P[tt, 0], P[tt, 2] - P[tt, 0]; d1, d2 = U[tt, 1] - U[tt, 0], U[tt, 2] - U[tt, 0]; de_ = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; de_ = np.where(np.abs(de_) < 1e-14, 1e-14, de_); Tu = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / de_[:, None]; Tv = (e2 * d1[:, :1] - e1 * d2[:, :1]) / de_[:, None]; Tu /= np.linalg.norm(Tu, axis=1, keepdims=True) + 1e-9; Tv /= np.linalg.norm(Tv, axis=1, keepdims=True) + 1e-9; q = n[s] - Tu * gx[:, None] - Tv * gy[:, None]; n[s] = q / np.linalg.norm(q, axis=1, keepdims=True)
                        for mat, mm in te.M.items(): a = leggi(cv2.GaussianBlur(mm.astype(np.float32), (0, 0), sg), mx, my); cc = _lin(D.esa(D.TINTE[mat][1] if mat in D.TINTE else _CREMA.get(mat, dict(fuliggine='#0D0B0A', sangue='#30080A', ruggine='#5E3018').get(mat, '#888888')))); c[s] = c[s] * (1 - a[:, None]) + cc * a[:, None]; ro[s] = ro[s] * (1 - a) + METALLI.get(mat, .7) * a; me[s] = me[s] * (1 - a) + (mat in METALLI) * a
                        if te.C is not None: cc = leggi(te.C, mx, my); a = cc[:, 3]; cc = cc[:, :3]; c[s] = c[s] * (1 - a[:, None]) + _lin(cc) * a[:, None]
            sx = ((p - ca) @ np.cross(L, [0, 0, 1]) / np.linalg.norm(np.cross(L, [0, 0, 1])) / ra * .5 + .5) * ns - .5; bb = np.cross(np.cross(L, [0, 0, 1]) / np.linalg.norm(np.cross(L, [0, 0, 1])), L); sy = ((p - ca) @ bb / ra * .5 + .5) * ns - .5; pz_ = 10 + (p - ca) @ L; lit = 0
            for dx, dy in ((-.7, -.7), (.7, -.7), (-.7, .7), (.7, .7)): lit = lit + (leggi(zs, sx + dx, sy + dy, 0) < pz_ + .006 + .35 * ra / ns * 4)
            lit = lit / 4.; nl = np.clip(n @ L, 0, 1) * lit; zz = np.where(ti >= 0, 1 / np.maximum(zb, 1e-9), dist + 1.0).astype(np.float32); ao = 1.
            for r_, k_ in ((.012, 26), (.05, 6)): s_ = max(r_ * foc / dist, 1.); ao = ao * np.clip(1 - np.clip((zz - cv2.GaussianBlur(np.minimum(zz, dist + .3), (0, 0), s_))[jj, ii], 0, .04) * k_, .35, 1)
            r_ = 2 * (n * vd).sum(1, keepdims=True) * n - vd; fr = (1 - np.clip((n * vd).sum(1), 0, 1)) ** 5; en = _ambiente(r_, ro); df = nl[:, None] * np.array([2.1, 1.95, 1.75]) + (.20 + .22 * (n[:, 2:] * .5 + .5)) * np.array([.9, .97, 1.1]) + np.clip(n @ np.array([.55, .78, .3]), 0, 1)[:, None] * np.array([.35, .5, .8]) + np.clip(n @ np.array([-.68, .66, .3]), 0, 1)[:, None] * np.array([.6, .42, .25])
            F0 = .04 * (1 - me[:, None]) + c * 1.25 * me[:, None]; F0 = F0 + (np.maximum(1 - ro[:, None], F0) - F0) * fr[:, None]; col = c * (1 - me[:, None]) * df * .55 + F0 * en * (.45 + .55 * lit[:, None]); col = col * ao[:, None]; lu = Lu[t]; col[lu] = np.array([2.2, 1.1, .35]); im[jj, ii] = col
        if fili:
            e = np.zeros((H, W), np.uint8); vis = np.unique(ti[ti >= 0]); cv2.polylines(e, [np.round(S[k_] * 8).astype(np.int32).reshape(-1, 1, 2) for k_ in vis], True, 255, 1, cv2.LINE_AA, 3); im = im * (1 - .6 * (e[..., None] / 255.))
        im = im if nero else np.clip(im * 1.25, 0, None) / (1 + np.clip(im * 1.25, 0, None) * .55) * 1.25; im = np.where(im <= .0031308, im * 12.92, 1.055 * np.clip(im, 1e-9, None) ** (1 / 2.4) - .055); im = cv2.resize((np.clip(im, 0, 1) * 255).astype(np.uint8), (w, h), interpolation=cv2.INTER_AREA)[..., ::-1].copy()
        if v.get('nome'): cv2.putText(im, v['nome'], (8, 18), 0, .48, (235, 235, 235) if not nero else (20, 20, 20), 1, cv2.LINE_AA)
        fuori.append(im)
    if ritorna: return fuori
    foglio(fuori, via, colonne); print(f'{via}: {len(P)} triangoli, {time.time() - t0:.1f} s'); return via
def _ambiente(d, r):
    """studio finto visto nella direzione d: softbox caldo davanti-sinistra, due strisce dietro, soffitto grigio, pavimento scuro"""
    s = (.5 + r * 1.6); z = d[:, 2]; v = (.16 + .30 * np.clip(z, 0, 1) ** .7 + .05 * np.clip(-z, 0, 1))[:, None] * np.array([1, 1, 1.02])
    for c, w, k in (((1.5, -2, 1.5), .16, (2.3, 2.1, 1.85)), ((-2.2, -1.2, .4), .12, (.6, .75, 1.0)), ((1.8, 1.8, .9), .07, (1.2, 1.6, 2.3)), ((-1.8, 1.7, .8), .07, (2.0, 1.4, .9))): c = np.array(c) / np.linalg.norm(c); v = v + np.exp(-(1 - d @ c) / (w * s))[:, None] * np.array(k)
    return v
def foglio(ims, via, colonne=None):
    n = len(ims); k = colonne or min(n, 5); r = [np.hstack(ims[i:i + k] + [np.zeros_like(ims[0])] * (k - len(ims[i:i + k]))) for i in range(0, n, k)]; via = via if os.path.isabs(via) else os.path.join(CAV, via); os.makedirs(os.path.dirname(via), exist_ok=True); cv2.imwrite(via, np.vstack(r))
GIRO = [dict(az=0, nome='davanti'), dict(az=40, nome='tre quarti sx'), dict(az=90, nome='sinistra'), dict(az=180, nome='dietro'), dict(az=215, nome='dietro tre quarti'), dict(az=270, nome='destra')]

def larghezze(pezzi, quote, corpo=True, posa=None):
    """per ogni quota z (m): estremo sinistro (+x) e destro (-x) visti da dietro, in cm. Serve a controllare la sagoma"""
    M = None if posa is None else matrici_posa(posa); X = np.concatenate([(_prepara(p, M)[0])[_prepara(p, M)[1]] for p in ([pezzo_corpo()] if corpo else []) + list(pezzi)]); o = []
    for z in quote:
        a, b = X, np.roll(X, -1, 1); s = (a[..., 2] - z) * (b[..., 2] - z) < 0; k = (z - a[s][:, 2]) / (b[s][:, 2] - a[s][:, 2]); x = a[s][:, 0] + k * (b[s][:, 0] - a[s][:, 0]); o.append((z, round(100 * x.max(), 1), round(-100 * x.min(), 1)) if len(x) else (z, None, None))
    return o

def incastri(pezzi, pose=(None,), minimo=.002, salta=()):
    """dove i pezzi si attraversano. Per ogni posa e coppia: quanti spigoli di A bucano B, profondità massima in mm, dove. salta: coppie di nomi da ignorare (pezzi cuciti o rivettati insieme)"""
    from raggi import Raggi
    o = []; salta = {frozenset(x) for x in salta}
    for posa in pose:
        M = None if posa is None else matrici_posa(posa); D = {}
        for p in pezzi: V, T, A, f, _ = _prepara(p, M); k = p.tipo[f] < 2; T = T[k]; E = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0); D[p.nome] = (V, T, E, Raggi(V, T), V[np.unique(T)].min(0) - .01, V[np.unique(T)].max(0) + .01)
        n = list(D)
        for a in n:
            for b in n:
                if a == b or frozenset((a, b)) in salta or (D[a][4] > D[b][5]).any() or (D[b][4] > D[a][5]).any(): continue
                V, _, E, *_ = D[a]; p0, p1 = V[E[:, 0]], V[E[:, 1]]; d = p1 - p0; l = np.linalg.norm(d, axis=1); ok = l > 1e-6; t = np.full(len(E), np.inf); t[ok] = D[b][3].distanza(p0[ok], d[ok] / l[ok, None], l.max()); c = t < l * .999
                if not c.any(): continue
                pr = np.minimum(t[c], l[c] - t[c]); 
                if pr.max() > minimo: k = np.where(c)[0][pr.argmax()]; q = p0[k] + d[k] / l[k] * t[k]; o.append((posa if isinstance(posa, str) else 'riposo' if posa is None else 'posa', a, b, int(c.sum()), round(1000 * float(pr.max()), 1), tuple(np.round(q, 3).tolist())))
    return sorted(o, key=lambda x: -x[4])
