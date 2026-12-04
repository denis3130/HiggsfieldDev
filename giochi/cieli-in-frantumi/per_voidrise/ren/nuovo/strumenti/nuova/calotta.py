# calotta.py: the body of the hair (its mass without the spikes), on the new head (pelle_b.npz):
# the space that all three drawings see as hair or head (each silhouette first rounded: the spikes come later as
# locks), outside the skin, over the scalp only (above the hairline), as a smooth distance field.
import os, sys, numpy as np, scipy.ndimage as ndi
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
import rifai, viste

BOX = ((-0.20, 1.47, -0.17), (0.20, 1.85, 0.20))
H = 0.002

def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def pelle():
    s = np.load(os.path.join(HERE, 'pelle_b.npz')); return s['P'], s['T']

def sdf_pelle(h=H, box=BOX):
    f = os.path.join(HERE, 'sdf_pelle_%d.npz' % round(h * 1e4))
    if os.path.exists(f):
        d = np.load(f); return d['phi'], [d['xs'], d['ys'], d['zs']]
    P, T = pelle(); keep = P[T][:, :, 1].min(1) > 1.42
    phi, ax = rifai.sdf(P, T[keep], box, h, aperto=('y0',))
    np.savez(f, phi=phi.astype(np.float32), xs=ax[0], ys=ax[1], zs=ax[2]); return phi, ax

def attaccatura(P):
    """1 on the scalp (where hair grows), 0 on the face, ears and neck; smooth in between (metres of skin)"""
    x, y, z = P.T
    th = np.degrees(np.arctan2(np.abs(x), z - 0.0))          # 0 front, 90 side, 180 back (about the skull axis)
    yl = np.interp(th, [0, 35, 55, 65, 80, 100, 130, 180], [1.665, 1.660, 1.648, 1.632, 1.628, 1.595, 1.560, 1.545])
    return ss(yl - 0.004, yl + 0.004, y)

def silhouette(nome, r_px):
    """the drawing's silhouette (hair or head, not background), rounded by an opening of radius r_px"""
    im = viste.immagine(nome).astype(float)
    bg = np.median(np.r_[im[:4].reshape(-1, 3), im[:, :4].reshape(-1, 3)], 0)
    m = np.abs(im - bg).sum(-1) > 30
    m = ndi.binary_opening(m, iterations=1); m = ndi.binary_fill_holes(m)
    lab, n = ndi.label(m); m = lab == (1 + np.argmax(ndi.sum(m, lab, range(1, n + 1))))
    pad = 120                                         # the drawing cut at the top: the silhouette goes on upwards
    m = np.r_[np.repeat(m[:1], pad, 0), m]
    if r_px > 0:
        yy, xx = np.mgrid[-r_px:r_px + 1, -r_px:r_px + 1]; disk = xx ** 2 + yy ** 2 <= r_px ** 2
        m = ndi.binary_opening(m, structure=disk)
    return m[pad:]

def dentro_vista(nome, m, G):
    u, y = viste.proietta(nome, G)
    c, r = viste.px(nome, u, y); c = np.round(c).astype(int); r = np.round(r).astype(int)
    ok = (c >= 0) & (r >= 0) & (c < m.shape[1]) & (r < m.shape[0])
    out = np.zeros(len(G), bool); out[ok] = m[r[ok], c[ok]]; return out

def calotta(r_cm=1.1, spessore_max=0.06):
    phi_p, (xs, ys, zs) = sdf_pelle()
    G = np.stack(np.meshgrid(xs, ys, zs, indexing='ij'), -1).reshape(-1, 3)
    fuori = (phi_p.reshape(-1) > 0.0005) & (phi_p.reshape(-1) < spessore_max)
    sel = np.where(fuori)[0]; Gs = G[sel]
    ok = np.ones(len(sel), bool)
    for nome in ('fronte', 'profilo', 'retro'):
        s = viste.VISTE[nome]['s']; m = silhouette(nome, int(round(r_cm * 0.01 / s)))
        ok &= dentro_vista(nome, m, Gs)
    # over the scalp only: the nearest skin point must be where hair grows
    P, T = pelle(); keep = P[T][:, :, 1].min(1) > 1.42
    pts = rifai.campiona(P, T[keep], 0.002); tree = cKDTree(pts); _, j = tree.query(Gs[ok], workers=-1)
    w = attaccatura(pts[j])
    inside = np.zeros(len(G), bool); idx = sel[ok]; inside[idx[w > 0.5]] = True
    inside = inside.reshape(phi_p.shape)
    inside = ndi.binary_fill_holes(ndi.binary_closing(inside, iterations=2))
    lab, n = ndi.label(inside); inside = lab == (1 + np.argmax(ndi.sum(inside, lab, range(1, n + 1))))
    d_in = ndi.distance_transform_edt(inside) * H; d_out = ndi.distance_transform_edt(~inside) * H
    phi = ndi.gaussian_filter((d_out - d_in).astype(np.float32), 1.0)
    return phi, (xs, ys, zs), phi_p

if __name__ == '__main__':
    import time; t0 = time.time()
    phi, ax, phi_p = calotta()
    np.savez(os.path.join(HERE, 'calotta.npz'), phi=phi, xs=ax[0], ys=ax[1], zs=ax[2])
    V, F = rifai.superficie(phi, ax, H)
    np.savez(os.path.join(HERE, 'calotta_mc.npz'), V=V, F=F)
    print('cap', len(V), 'verts', len(F), 'tris', round(time.time() - t0, 1), 's')
