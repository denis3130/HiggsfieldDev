# inviluppo.py: the round body of the hair (what the locks lie on), from his three drawings without the spikes.
# The plain visual hull of a front and a side view has rectangular horizontal sections (a box, a hat): here every
# section is the rounded square (superellipse) that touches the same four sides, so the front, back and side outlines
# stay those of his drawings while the corners are round like a real head of hair.
import os, sys, numpy as np, scipy.ndimage as ndi
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
import rifai, viste, calotta

H = calotta.H; BOX = calotta.BOX

def intervallo(m, nome, y):
    """the run of silhouette pixels through the middle of the head on the row at height y, as (u0, u1) in metres"""
    _, r = viste.px(nome, 0.0, y); r = int(round(r))
    if r < 0 or r >= m.shape[0]: return None
    row = m[r]
    if not row.any(): return None
    lab, n = ndi.label(row)
    c0, _ = viste.px(nome, 0.0 if nome != 'profilo' else 0.0, y)       # u = 0 column (x = 0, or z = 0 for the profile)
    c0 = int(round(np.clip(c0, 0, len(row) - 1)))
    if lab[c0] > 0: k = lab[c0]
    else:                                                               # the run nearest to the middle
        idx = np.where(row)[0]; k = lab[idx[np.argmin(np.abs(idx - c0))]]
    cols = np.where(lab == k)[0]
    ua, _ = viste.metri(nome, cols[0] - 0.5, r); ub, _ = viste.metri(nome, cols[-1] + 0.5, r)
    return (min(ua, ub), max(ua, ub))

def sezioni(r_cm, ys):
    """per height: x interval (front and back drawings) and z interval (profile)"""
    m = {n: calotta.silhouette(n, int(round(r_cm * 0.01 / viste.VISTE[n]['s']))) for n in ('fronte', 'profilo', 'retro')}
    out = []
    for y in ys:
        f = intervallo(m['fronte'], 'fronte', y); b = intervallo(m['retro'], 'retro', y); p = intervallo(m['profilo'], 'profilo', y)
        if b is not None: b = (-b[1], -b[0])                           # back view: u = -x
        if f is None and b is None or p is None: out.append(None); continue
        if f is None: x = b
        elif b is None: x = f
        else: x = (0.65 * f[0] + 0.35 * b[0], 0.65 * f[1] + 0.35 * b[1])
        out.append((x, p))
    return out

def corpo(r_cm=2.2, esp=2.4):
    """occupancy of the rounded hull on the calotta grid"""
    phi_p, (xs, ys, zs) = calotta.sdf_pelle()
    S = sezioni(r_cm, ys)
    X, Zg = np.meshgrid(xs, zs, indexing='ij')
    occ = np.zeros(phi_p.shape, bool)
    for j, s in enumerate(S):
        if s is None: continue
        (xa, xb), (za, zb) = s; xc, zc = (xa + xb) / 2, (za + zb) / 2; ax, az = (xb - xa) / 2, (zb - za) / 2
        if ax <= 0 or az <= 0: continue
        occ[:, j, :] = np.abs((X - xc) / ax) ** esp + np.abs((Zg - zc) / az) ** esp <= 1
    return occ, phi_p, (xs, ys, zs)

def sdf_occ(o):
    d_in = ndi.distance_transform_edt(o) * H; d_out = ndi.distance_transform_edt(~o) * H
    return (d_out - d_in).astype(np.float32)

def nucleo(r_cm=2.2, esp=2.4, rientro=0.010, minimo=0.004, sigma=1.5):
    """the inner body of the hair: the rounded hull pulled in by `rientro` (the locks lie on it and bring the outside
    back out to his outline), never thinner than `minimo` over the scalp, only where hair grows"""
    occ, phi_p, ax = corpo(r_cm, esp)
    phi_h = ndi.gaussian_filter(sdf_occ(occ), sigma) + rientro          # pulled in
    phi = np.minimum(phi_h, phi_p - minimo)                              # at least `minimo` over the skin
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    near = (phi.reshape(-1) < 0.004) & (phi_p.reshape(-1) > -0.002)
    P, T = calotta.pelle(); keep = P[T][:, :, 1].min(1) > 1.42
    pts = rifai.campiona(P, T[keep], 0.002); tree = cKDTree(pts)
    idx = np.where(near)[0]; _, j = tree.query(G[idx], workers=-1)
    w = np.ones(len(G), np.float32); w[idx] = calotta.attaccatura(pts[j])
    w = w.reshape(phi.shape)
    inside = (phi < 0) & (phi_p > 0.0005) & (w > 0.5)
    inside = ndi.binary_fill_holes(ndi.binary_closing(inside, iterations=1))
    lab, n = ndi.label(inside); inside = lab == (1 + np.argmax(ndi.sum(inside, lab, range(1, n + 1))))
    return ndi.gaussian_filter(sdf_occ(inside), 1.0), ax, phi_h - rientro

if __name__ == '__main__':
    import time; t0 = time.time()
    phi, ax, phi_esterno = nucleo()
    np.savez(os.path.join(HERE, 'nucleo.npz'), phi=phi, xs=ax[0], ys=ax[1], zs=ax[2], esterno=phi_esterno.astype(np.float32))
    V, F = rifai.superficie(phi, ax, H)
    np.savez(os.path.join(HERE, 'nucleo_mc.npz'), V=V, F=F)
    print('core', len(V), 'verts', len(F), 'tris', round(time.time() - t0, 1), 's')
    import confronto
    confronto.viste_confronto(confronto.pezzi([os.path.join(HERE, 'nucleo_mc.npz')], n_cap=16000), os.path.join(HERE, 'conf_nucleo.png'))
