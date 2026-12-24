# stoffe_fisica.py: la stoffa pesante che cade sul corpo. Griglia di punti legati col cartamodello, attorno all'asse del busto (coordinate polari: th gradi, 180 = dietro, 90 = la sua sinistra).
# La stoffa non si ripiega mai su se stessa (ogni filo orizzontale tiene almeno `piatto` della sua lunghezza lungo il giro): le pareti delle pieghe restano leggibili e la maglia leggera combacia con quella fitta.
import numpy as np, numba as nb, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
Y0 = -.030; NT, ZA, DZ, NZ = 180, .20, .01, 141                                  # campo dei raggi: 2 gradi per 1 cm

@nb.njit(fastmath=True, cache=True)
def leggi(F, x, y, z):
    """valore del campo F[z, th] nel punto (interpolato)"""
    th = np.arctan2(x, -(y - Y0)); u = th / (2 * np.pi) * NT
    if u < 0: u += NT
    i = int(u); a = u - i; i = i % NT; i1 = (i + 1) % NT; v = min(max((z - ZA) / DZ, 0.), NZ - 1.001); j = int(v); b = v - j
    return (F[j, i] * (1 - a) + F[j, i1] * a) * (1 - b) + (F[j + 1, i] * (1 - a) + F[j + 1, i1] * a) * b
@nb.njit(fastmath=True, cache=True)
def leggi_tutti(F, P):
    o = np.zeros(len(P))
    for k in range(len(P)): o[k] = leggi(F, P[k, 0], P[k, 1], P[k, 2])
    return o

@nb.njit(fastmath=True, cache=True)
def _lega(P, W, j, i, b, a, r, k, verso):
    """verso 0: lunghezza esatta; 1: non meno di r; -1: non più di r"""
    dx = P[b, a, 0] - P[j, i, 0]; dy = P[b, a, 1] - P[j, i, 1]; dz = P[b, a, 2] - P[j, i, 2]; d = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-12
    if (verso == 1 and d >= r) or (verso == -1 and d <= r): return
    w = W[j, i] + W[b, a]
    if w == 0: return
    e = (d - r) / d * k / w; u = W[j, i] * e; v = W[b, a] * e
    P[j, i, 0] += dx * u; P[j, i, 1] += dy * u; P[j, i, 2] += dz * u; P[b, a, 0] -= dx * v; P[b, a, 1] -= dy * v; P[b, a, 2] -= dz * v

@nb.njit(fastmath=True, cache=True)
def _arco(l, ro):
    """corda / arco di un filo lungo l piegato col raggio minimo ro"""
    x = l / (2 * ro); return max(np.sin(x) / x, .30) if x < 2.4 else .30
@nb.njit(fastmath=True, cache=True)
def cade(P, W, Lu, Lv, Rmin, Rmax, Xg, guida, passi, giri, peso, freno, attrito, piatto, ro_u, ro_v, verso_th, An, Da, Dc):
    """P (nv,nu,3); W massa inversa (0 = cucito); Lu (nv,nu-1), Lv (nv-1,nu) lunghezze del cartamodello; Xg forma guida, tirata con forza `guida` (nv,nu) lungo il giro; ro_u, ro_v: raggio minimo delle pieghe lungo il giro e in verticale;
    verso_th: -1 se th cala al crescere di i; An (na,3) punti cuciti e Da (na,nv,nu) distanza massima da ognuno; Dc (nv,nu) distanza massima dalla testa della propria colonna (0 = niente): la stoffa non si allunga"""
    nv, nu = W.shape; V = np.zeros_like(P); g = 9.8 / 3600 * peso; Ld = np.zeros((nv - 1, nu - 1))
    for j in range(nv - 1):
        for i in range(nu - 1): Ld[j, i] = np.sqrt((.5 * (Lu[j, i] + Lu[j + 1, i])) ** 2 + (.5 * (Lv[j, i] + Lv[j, i + 1])) ** 2)
    U2 = np.zeros((nv, nu)); U5 = np.zeros((nv, nu)); V2 = np.zeros((nv, nu)); V4 = np.zeros((nv, nu))
    for j in range(nv):
        for i in range(nu):
            if i + 2 < nu: l = Lu[j, i] + Lu[j, i + 1]; U2[j, i] = l * _arco(l, ro_u[j])
            if i + 5 < nu: l = Lu[j, i] + Lu[j, i + 1] + Lu[j, i + 2] + Lu[j, i + 3] + Lu[j, i + 4]; U5[j, i] = l * _arco(l, ro_u[j] * 1.15)
            if j + 2 < nv: l = Lv[j, i] + Lv[j + 1, i]; V2[j, i] = l * _arco(l, ro_v)
            if j + 4 < nv: l = Lv[j, i] + Lv[j + 1, i] + Lv[j + 2, i] + Lv[j + 3, i]; V4[j, i] = l * _arco(l, ro_v * 1.15)
    for q in range(passi):
        Q = P.copy(); fr = freno if q < passi * .75 else freno * .92
        for j in range(nv):
            for i in range(nu):
                if W[j, i] > 0:
                    for c in range(3): P[j, i, c] += V[j, i, c] * fr
                    P[j, i, 2] -= g
                    if guida[j, i] > 0:
                        x, y = P[j, i, 0], P[j, i, 1] - Y0; r = np.sqrt(x * x + y * y) + 1e-9; tx, ty = -y / r, x / r; e = ((Xg[j, i, 0] - P[j, i, 0]) * tx + (Xg[j, i, 1] - P[j, i, 1]) * ty) * guida[j, i]; P[j, i, 0] += tx * e; P[j, i, 1] += ty * e
        for gi in range(giri):
            for jj in range(nv):
                j = jj if gi % 2 == 0 else nv - 1 - jj
                for ii in range(nu):
                    i = ii if (gi // 2) % 2 == 0 else nu - 1 - ii
                    if j + 1 < nv: _lega(P, W, j, i, j + 1, i, Lv[j, i], 1., 0)
                    if i + 1 < nu:
                        _lega(P, W, j, i, j, i + 1, Lu[j, i], 1., 0)
                        if j + 1 < nv: _lega(P, W, j, i, j + 1, i + 1, Ld[j, i], .15, 0); _lega(P, W, j, i + 1, j + 1, i, Ld[j, i], .15, 0)
                        w = W[j, i] + W[j, i + 1]                        # mai ripiegata: lungo il giro ogni filo avanza almeno di piatto * lunghezza
                        if w > 0:
                            mx = .5 * (P[j, i, 0] + P[j, i + 1, 0]); my = .5 * (P[j, i, 1] + P[j, i + 1, 1]) - Y0; r = np.sqrt(mx * mx + my * my) + 1e-9; tx, ty = -my / r * verso_th, mx / r * verso_th
                            d = (P[j, i + 1, 0] - P[j, i, 0]) * tx + (P[j, i + 1, 1] - P[j, i, 1]) * ty; m = piatto * Lu[j, i]
                            if d < m: e = (m - d) / w * .8; P[j, i, 0] -= tx * e * W[j, i]; P[j, i, 1] -= ty * e * W[j, i]; P[j, i + 1, 0] += tx * e * W[j, i + 1]; P[j, i + 1, 1] += ty * e * W[j, i + 1]
                    if i + 2 < nu: _lega(P, W, j, i, j, i + 2, U2[j, i], .30, 1)
                    if i + 5 < nu: _lega(P, W, j, i, j, i + 5, U5[j, i], .20, 1)
                    if j + 2 < nv: _lega(P, W, j, i, j + 2, i, V2[j, i], .30, 1)
                    if j + 4 < nv: _lega(P, W, j, i, j + 4, i, V4[j, i], .20, 1)
            for j in range(nv):
                for i in range(nu):
                    if W[j, i] == 0: continue
                    for k in range(len(An)):
                        m = Da[k, j, i]
                        if m > 0:
                            dx, dy, dz = P[j, i, 0] - An[k, 0], P[j, i, 1] - An[k, 1], P[j, i, 2] - An[k, 2]; d = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9
                            if d > m: e = m / d; P[j, i, 0] = An[k, 0] + dx * e; P[j, i, 1] = An[k, 1] + dy * e; P[j, i, 2] = An[k, 2] + dz * e
                    m = Dc[j, i]
                    if m > 0:
                        dx, dy, dz = P[j, i, 0] - P[0, i, 0], P[j, i, 1] - P[0, i, 1], P[j, i, 2] - P[0, i, 2]; d = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9
                        if d > m: e = m / d; P[j, i, 0] = P[0, i, 0] + dx * e; P[j, i, 1] = P[0, i, 1] + dy * e; P[j, i, 2] = P[0, i, 2] + dz * e
                    x, y, z = P[j, i, 0], P[j, i, 1] - Y0, P[j, i, 2]; r = np.sqrt(x * x + y * y) + 1e-9; a = leggi(Rmin, P[j, i, 0], P[j, i, 1], z); b = leggi(Rmax, P[j, i, 0], P[j, i, 1], z)
                    m = a if r < a else b if r > b else r
                    if m != r: P[j, i, 0] = x * m / r; P[j, i, 1] = Y0 + y * m / r
        for j in range(nv):
            for i in range(nu):
                for c in range(3): V[j, i, c] = P[j, i, c] - Q[j, i, c]
                r = np.sqrt(P[j, i, 0] ** 2 + (P[j, i, 1] - Y0) ** 2)
                if r < leggi(Rmin, P[j, i, 0], P[j, i, 1], P[j, i, 2]) + .0008:
                    for c in range(3): V[j, i, c] *= 1 - attrito
                l = np.sqrt(V[j, i, 0] ** 2 + V[j, i, 1] ** 2 + V[j, i, 2] ** 2)
                if l > .02:
                    for c in range(3): V[j, i, c] *= .02 / l
    return P
def a_livelli(P, W, Lu, Lv, Rmin, Rmax, guida, An, Da, Dc, passi=(260, 160, 120), giri=(10, 8, 8), passo=(4, 2, 1), peso=.35, freno=.985, attrito=.35, piatto=.46, ro_u=.010, ro_v=.030, verso_th=-1.):
    """prima rada, poi sempre piu fitta: la forma grande si trova in fretta e non si allunga niente"""
    from scipy.interpolate import RectBivariateSpline
    nv, nu = W.shape; X = P.copy(); vj, vi = np.arange(nv), np.arange(nu); ru = np.broadcast_to(np.asarray(ro_u, float), (nv,)).copy()                  # ro_u: un numero, o uno per riga
    for n, g, k in zip(passi, giri, passo):
        assert (nv - 1) % k == 0 and (nu - 1) % k == 0, (nv, nu, k); j, i = vj[::k], vi[::k]; q = X[::k, ::k].copy(); w = W[::k, ::k].copy(); lu = np.add.reduceat(Lu[::k], np.arange(0, nu - 1, k), axis=1); lv = np.add.reduceat(Lv[:, ::k], np.arange(0, nv - 1, k), axis=0)
        r = cade(q.copy(), w, lu.copy(), lv.copy(), Rmin, Rmax, P[::k, ::k].copy(), guida[::k, ::k].copy(), n, g, peso, freno, attrito, piatto, ru[::k].copy(), ro_v, verso_th, An, Da[:, ::k, ::k].copy(), Dc[::k, ::k].copy())
        if k == 1: X = r; break
        d = r - q; X = X + np.stack([RectBivariateSpline(j, i, d[..., c], kx=3, ky=3, s=0)(vj, vi) for c in range(3)], -1); X[W == 0] = P[W == 0]
    return X

def raggi_da(pezzi, lon=.45):
    """campo dei raggi esterni di una lista di pezzi (nan dove non c'è niente)"""
    from raggi import Raggi; from vedi import triangoli
    V, T, o = [], [], 0
    for p in pezzi: t = triangoli(p)[0]; V.append(p.V); T.append(t + o); o += len(p.V)
    R = Raggi(np.concatenate(V), np.concatenate(T)); th = np.arange(NT) * 2 * np.pi / NT; z = ZA + np.arange(NZ) * DZ; Th, Z = np.meshgrid(th, z); d = np.stack([-np.sin(Th), np.cos(Th), 0 * Th], -1).reshape(-1, 3); O = np.stack([0 * Th, 0 * Th + Y0, Z], -1).reshape(-1, 3) - d * lon; x = R.distanza(O, d, lon); return np.where(np.isfinite(x), lon - x, np.nan).reshape(NZ, NT)
def raggi_punti(P, T, lon=.45):
    from raggi import Raggi
    R = Raggi(P, T); th = np.arange(NT) * 2 * np.pi / NT; z = ZA + np.arange(NZ) * DZ; Th, Z = np.meshgrid(th, z); d = np.stack([-np.sin(Th), np.cos(Th), 0 * Th], -1).reshape(-1, 3); O = np.stack([0 * Th, 0 * Th + Y0, Z], -1).reshape(-1, 3) - d * lon; x = R.distanza(O, d, lon); return np.where(np.isfinite(x), lon - x, np.nan).reshape(NZ, NT)
def griglia_tri(nv, nu):
    i = np.arange(nv * nu).reshape(nv, nu); a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); return np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
def polare(P): x, y = P[..., 0], P[..., 1] - Y0; return np.degrees(np.arctan2(x, -y)) % 360, np.hypot(x, y)
def cartesiano(th, r, z): th = np.radians(th); return np.stack(np.broadcast_arrays(r * np.sin(th), Y0 - r * np.cos(th), z), -1)
