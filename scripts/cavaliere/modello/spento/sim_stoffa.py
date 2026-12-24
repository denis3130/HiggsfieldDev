# stoffe_sim.py: la stoffa vera. Una griglia di punti cuciti col suo cartamodello, appesa alle borchie, stretta in vita, che cade sulla corazza e sulle gambe.
import numpy as np, numba as nb, os, sys, hashlib
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import misure as M, lamiera as L
from lamiera import curva, liscio, nz, rad

@nb.njit(fastmath=True, cache=True)
def _lato(P, W, j, i, b, a, r, k, solo):
    dx, dy, dz = P[b, a, 0] - P[j, i, 0], P[b, a, 1] - P[j, i, 1], P[b, a, 2] - P[j, i, 2]; d = (dx * dx + dy * dy + dz * dz) ** .5 + 1e-9
    if solo and d > r: return
    w = W[j, i] + W[b, a]
    if w == 0: return
    e = (d - r) / d * k / w; u, v = W[j, i] * e, W[b, a] * e
    P[j, i, 0] += dx * u; P[j, i, 1] += dy * u; P[j, i, 2] += dz * u; P[b, a, 0] -= dx * v; P[b, a, 1] -= dy * v; P[b, a, 2] -= dz * v

@nb.njit(fastmath=True, cache=True)
def _campo(H, x0, z0, q, x, z):
    u, v = (x - x0) / q, (z - z0) / q; n, m = H.shape; u = min(max(u, 0.), m - 1.001); v = min(max(v, 0.), n - 1.001); i, j = int(u), int(v); a, b = u - i, v - j
    return (H[j, i] * (1 - a) + H[j, i + 1] * a) * (1 - b) + (H[j + 1, i] * (1 - a) + H[j + 1, i + 1] * a) * b

@nb.njit(fastmath=True, cache=True)
def simula(P, W, R, taglio, passi, giri, piega, rigida, chiuso, H, hx, hz, hq, gambe, Rg, tmax, zfa, fmax, y0, vento, freno, attrito, X0, guida, peso):
    """P (nv,nu,3) punti, W inverso della massa (0 = cucito), R (nv,nu,2) cartamodello in metri; taglio[j,i]=1: tra colonna i e i+1 la stoffa è divisa. H campo di altezze (schiena); gambe (2 assi A,a) con raggi Rg[k,t,th]"""
    nv, nu = W.shape; V = np.zeros_like(P); dt2 = 9.8 / 3600. * peso
    for q in range(passi):
        Q = P.copy()
        for j in range(nv):
            for i in range(nu):
                if W[j, i] > 0:
                    for c in range(3): P[j, i, c] += V[j, i, c] * freno
                    P[j, i, 2] -= dt2; P[j, i, 1] += dt2 * vento * (1 + .6 * np.sin(q * .05 + i * .11)); P[j, i, 0] += dt2 * vento * .3 * np.sin(q * .03 + j * .1) + (X0[j, i, 0] - P[j, i, 0]) * guida[j, i]; P[j, i, 1] += (X0[j, i, 1] - P[j, i, 1]) * guida[j, i] * .5
        for g in range(giri):
            for jj in range(nv):
                j = jj if g % 2 == 0 else nv - 1 - jj
                for ii in range(nu):
                    i = ii if (g // 2) % 2 == 0 else nu - 1 - ii
                    if i + 1 < nu and not taglio[j, i]:
                        _lato(P, W, j, i, j, i + 1, np.hypot(R[j, i + 1, 0] - R[j, i, 0], R[j, i + 1, 1] - R[j, i, 1]), 1., False)
                        if j + 1 < nv: _lato(P, W, j, i, j + 1, i + 1, np.hypot(R[j + 1, i + 1, 0] - R[j, i, 0], R[j + 1, i + 1, 1] - R[j, i, 1]), .25, False); _lato(P, W, j, i + 1, j + 1, i, np.hypot(R[j + 1, i, 0] - R[j, i + 1, 0], R[j + 1, i, 1] - R[j, i + 1, 1]), .25, False)
                    if j + 1 < nv: _lato(P, W, j, i, j + 1, i, np.hypot(R[j + 1, i, 0] - R[j, i, 0], R[j + 1, i, 1] - R[j, i, 1]), 1., False)
                    for k in (2, piega):
                        if i + k < nu:
                            ok = True
                            for z in range(k): ok = ok and not taglio[j, i + z]
                            if ok: _lato(P, W, j, i, j, i + k, (.95 if k == 2 else rigida) * np.hypot(R[j, i + k, 0] - R[j, i, 0], R[j, i + k, 1] - R[j, i, 1]), .30, True)
                    if j + 6 < nv: _lato(P, W, j, i, j + 6, i, .97 * np.hypot(R[j + 6, i, 0] - R[j, i, 0], R[j + 6, i, 1] - R[j, i, 1]), .22, True)
            for j in range(nv):
                for i in range(nu):
                    if W[j, i] == 0: continue
                    x, y, z = P[j, i, 0], P[j, i, 1], P[j, i, 2]
                    if H.shape[0] > 2:
                        h = _campo(H, hx, hz, hq, x, z)
                        if y < h: P[j, i, 1] = h
                    else:
                        th = np.arctan2(x, -(y - y0)); r = np.hypot(x, y - y0)
                        if z > zfa:                                          # sotto le falde: mai fuori dalla loro superficie
                            u = (th + np.pi) / (2 * np.pi) * fmax.shape[1]; iu = int(u) % fmax.shape[1]; v = min(max((z - zfa) / .01, 0), fmax.shape[0] - 1); m = fmax[int(v), iu]
                            if r > m: P[j, i, 0] *= m / r; P[j, i, 1] = y0 + (P[j, i, 1] - y0) * m / r
                    for k in range(len(gambe)):
                        A, a, f, s = gambe[k, 0], gambe[k, 1], gambe[k, 2], gambe[k, 3]; dx, dy, dz = P[j, i, 0] - A[0], P[j, i, 1] - A[1], P[j, i, 2] - A[2]; t = dx * a[0] + dy * a[1] + dz * a[2]
                        if t < 0 or t > tmax: continue
                        ux, uy, uz = dx - a[0] * t, dy - a[1] * t, dz - a[2] * t; r = np.sqrt(ux * ux + uy * uy + uz * uz) + 1e-9; u = (np.arctan2(ux * s[0] + uy * s[1] + uz * s[2], ux * f[0] + uy * f[1] + uz * f[2]) + np.pi) / (2 * np.pi) * Rg.shape[2]; iu = int(u) % Rg.shape[2]; it = min(int(t / .01), Rg.shape[1] - 1); m = Rg[k, it, iu]
                        if r < m: e = (m - r) / r; P[j, i, 0] += ux * e; P[j, i, 1] += uy * e; P[j, i, 2] += uz * e
        for j in range(nv):
            for i in range(nu):
                for c in range(3): V[j, i, c] = P[j, i, c] - Q[j, i, c]
                if H.shape[0] > 2 and P[j, i, 1] < _campo(H, hx, hz, hq, P[j, i, 0], P[j, i, 2]) + .001:
                    for c in range(3): V[j, i, c] *= 1 - attrito
    return P

def campo_schiena(extra=(), q=.008, x=(-.36, .36), z=(.20, 1.58)):
    """altezza y della schiena vista da dietro: corazza e falde dalle misure comuni, cotta e gambe dai pezzi degli altri (se ci sono)"""
    CAMPO = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'prove', 'stoffe_campo.npz')
    if os.path.exists(CAMPO) and not os.environ.get('CAMPO'): d = np.load(CAMPO); return d['h'], x[0], z[0], q
    from raggi import Raggi; from vedi import triangoli; import parti_io as IO; from scipy.ndimage import gaussian_filter, maximum_filter
    X, Z = np.meshgrid(np.arange(x[0], x[1] + q, q), np.arange(z[0], z[1] + q, q)); base = np.where((np.abs(X) < .20) & (Z > .95), M.dorso_mantello(np.clip(X, -.17, .17), np.maximum(Z, .955)), -.2); pz = [p for p in IO.altri('stoffe') if any(k in ' '.join(p.W) for k in ('Leg', 'neck', 'Ginocchio', 'Hips', 'Falda', 'Spine')) and not any(k in p.nome for k in ('fodero', 'elmo', 'coppo', 'gonnella', 'elm_v', 'elm_co', 'tirante'))] + list(extra); VV, FF, o = [], [], 0
    for p in pz: T = triangoli(p)[0]; VV.append(p.V); FF.append(T + o); o += len(p.V)
    r = Raggi(np.concatenate(VV), np.concatenate(FF)); c = np.array([0]); n = X.size; O = np.stack([X.ravel(), np.full(n, .5), Z.ravel()], 1); d = r.distanza(O, np.tile([0., -1, 0], (n, 1)), 1.); y = np.where(np.isfinite(d), .5 - d, -.2).reshape(X.shape); lim = np.where(Z > .95, base + .030, .25); y = np.where((np.abs(Z - 1.122) < .034), np.minimum(y, base + .001), y); y = np.minimum(y, np.where(base > -.19, lim, .15)); h = np.maximum(base, y); sotto = -.03 + (np.interp(Z, [.2, .45, .70, .95], [.140, .158, .172, .172])) * np.clip(1 - np.abs(X / .30) ** 2.6, 0, 1) ** (1 / 2.6); k = liscio(Z, .975, .93); h = h * (1 - k) + np.maximum(sotto, np.minimum(h, .165)) * k; h = np.maximum(gaussian_filter(h, 1.6), h - .0015); np.savez(CAMPO, h=h); return h, x[0], z[0], q

def assi_gambe(gioco=.034, tetto=.108, n=48):
    c = M.CO; t = np.arange(0, c.L + .06, .01); th = -np.pi + (np.arange(n) + .5) / n * 2 * np.pi; Th, Tt = np.meshgrid(th, t); r = np.minimum(c.raggio(Th, Tt), tetto) + gioco * liscio(Tt, .0, .12) - .012 * (1 - liscio(Tt, 0, .12)); g = np.array([[c.A, c.a, c.f, c.s], [c.A * [-1, 1, 1], c.a * [-1, 1, 1], c.f * [-1, 1, 1], c.s * [-1, 1, 1]]]); return g, np.stack([r, r]), float(t[-1])
