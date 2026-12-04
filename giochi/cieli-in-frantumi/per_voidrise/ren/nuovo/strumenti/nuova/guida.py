# guida.py: the surface the locks lie on. Real hair is a layer of about even thickness over the skull, so the body
# of the hair is the scalp pushed out by a thickness that changes slowly around the head; the thickness in each
# direction comes from his drawings (the rounded hull without spikes, inviluppo.py) and is then smoothed, so the
# surface stays round like the skull under it (no flat top, no box corners).
import os, sys, numpy as np, scipy.ndimage as ndi
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
import rifai, viste, calotta, inviluppo

H = calotta.H
C0 = np.array([0.0, 1.645, -0.005])
TH = np.radians(np.arange(0, 157, 3.0)); PH = np.radians(np.arange(-180, 181, 3.0))

def direzioni():
    T, P = np.meshgrid(TH, PH, indexing='ij')
    return np.stack([np.sin(T) * np.sin(P), np.cos(T), np.sin(T) * np.cos(P)], -1)     # phi 0: front (+z), 90: +x

def dist_piena():
    """distance to the skin everywhere (the cached one stops at 3 cm)"""
    phi_p, ax = calotta.sdf_pelle(); inside = phi_p < 0
    return (ndi.distance_transform_edt(~inside) * H - ndi.distance_transform_edt(inside) * H).astype(np.float32), ax

def campo(F, ax, P):
    o = np.array([a[0] for a in ax]); idx = ((np.atleast_2d(P) - o) / H).T
    return map_coordinates(F, idx, order=1, mode='nearest')

def uscita(F, ax, D, r0=0.02, r1=0.26, passo=0.001):
    """for each direction: the first radius from C0 where F becomes positive"""
    rs = np.arange(r0, r1, passo); out = np.full(len(D), np.nan)
    for k in range(0, len(D), 400):
        d = D[k:k + 400]; P = C0 + d[:, None, :] * rs[None, :, None]
        v = campo(F, ax, P.reshape(-1, 3)).reshape(len(d), len(rs)) > 0
        has = v.any(1); first = np.argmax(v, 1); out[k:k + 400][has] = rs[first[has]]
    return out

def spessore(r_cm=2.2, esp=2.4, sig_deg=16.0, minimo=0.012):
    occ, phi_p, ax = inviluppo.corpo(r_cm, esp)
    phi_h = inviluppo.sdf_occ(occ); dp, _ = dist_piena()
    D = direzioni(); sh = D.shape[:2]; D = D.reshape(-1, 3)
    Rs = uscita(dp, ax, D); Rh = uscita(phi_h, ax, D)
    t = Rh - Rs
    # only directions whose skin point grows hair count; the rest is filled by the smoothing
    Ps = C0 + D * np.nan_to_num(Rs)[:, None]; w_sc = calotta.attaccatura(Ps)
    ok = np.isfinite(t) & (w_sc > 0.5)
    Th = np.repeat(TH, len(PH)); area = np.sin(np.maximum(Th, np.radians(1.5)))
    cosang = np.clip(D @ D[ok].T, -1, 1).astype(np.float32)
    W = np.exp(-(np.arccos(cosang) / np.radians(sig_deg)) ** 2 / 2) * area[ok][None]
    ts = (W @ t[ok]) / np.maximum(W.sum(1), 1e-9)
    ts = np.maximum(ts, minimo)
    return ts.reshape(sh), Rs.reshape(sh), t.reshape(sh), ok.reshape(sh), dp, ax

def angoli(P):
    d = np.atleast_2d(P) - C0; r = np.linalg.norm(d, axis=1)
    th = np.arccos(np.clip(d[:, 1] / np.maximum(r, 1e-9), -1, 1)); ph = np.arctan2(d[:, 0], d[:, 2])
    return th, ph

def t_in(ts, P):
    th, ph = angoli(P)
    i = np.clip(th / np.radians(3.0), 0, len(TH) - 1); j = (ph + np.pi) / np.radians(3.0)
    return map_coordinates(ts, np.stack([i, j]), order=1, mode='nearest')

def guida(**kw):
    """signed distance-like field of the hair's outer surface (no spikes): skin distance minus thickness"""
    ts, Rs, t, ok, dp, ax = spessore(**kw)
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    g = dp.reshape(-1) - t_in(ts, G)
    return g.reshape(dp.shape).astype(np.float32), ts, dp, ax

def sul_cuoio(g, dp, ax, soglia=0.004):
    """1 where the nearest skin grows hair (for the cells near the hair body)"""
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    near = (g.reshape(-1) < soglia) & (dp.reshape(-1) > -0.002)
    P, T = calotta.pelle(); keep = P[T][:, :, 1].min(1) > 1.42
    pts = rifai.campiona(P, T[keep], 0.002); tree = cKDTree(pts)
    idx = np.where(near)[0]; _, j = tree.query(G[idx], workers=-1)
    w = np.zeros(len(G), np.float32); w[idx] = calotta.attaccatura(pts[j])
    return w.reshape(g.shape)

def corpo_capelli(g, dp, ax, rientro=0.0):
    """the body (g + rientro < 0) over the scalp, outside the skin, as a smooth SDF"""
    w = sul_cuoio(g + rientro, dp, ax)
    inside = (g + rientro < 0) & (dp > 0.0005) & (w > 0.5)
    inside = ndi.binary_fill_holes(ndi.binary_closing(inside, iterations=1))
    lab, n = ndi.label(inside); inside = lab == (1 + np.argmax(ndi.sum(inside, lab, range(1, n + 1))))
    return ndi.gaussian_filter(inviluppo.sdf_occ(inside), 1.0)

if __name__ == '__main__':
    import time; t0 = time.time()
    g, ts, dp, ax = guida()
    print('thickness cm: min %.2f max %.2f' % (ts.min() * 100, ts.max() * 100), round(time.time() - t0, 1), 's')
    np.savez(os.path.join(HERE, 'guida.npz'), g=g, ts=ts, xs=ax[0], ys=ax[1], zs=ax[2])
    esterno = corpo_capelli(g, dp, ax, 0.0)
    V, F = rifai.superficie(esterno, ax, H); np.savez(os.path.join(HERE, 'guida_mc.npz'), V=V, F=F)
    print('outer body', len(F), 'tris', round(time.time() - t0, 1), 's')
    import confronto
    confronto.viste_confronto(confronto.pezzi([os.path.join(HERE, 'guida_mc.npz')], n_cap=16000), os.path.join(HERE, 'conf_guida.png'))
