# scolpisci.py: Ren's hair carved out of his three drawings. A point outside the head is hair only if every drawing
# agrees: it must fall inside the drawn outline in each view, and wherever a view shows skin (or eyes, clothes) the
# hair cannot be between that skin and the viewer. Then the drawings themselves paint it (see dipingi.py).
import numpy as np, os, time
import scipy.ndimage as ndi
from scipy.ndimage import map_coordinates
import classi, massa4, griglia4, rifai
from capelli import C0
HERE = os.path.dirname(os.path.abspath(__file__))
A, SOLE, CX = 0.00122, 1490, 507
EYE_Y, EYE_FRONT_Z = 1.6154, 0.1424
SP = (1.6154 - 1.54) / (620 - 395)                 # metres per pixel of the profile panel

def px_fronte(x, y): return x / A + CX - 300, SOLE - y / A
def px_retro(x, y): return CX - 300 - x / A, SOLE - y / A

_prof = None
def px_profilo(z, y):
    """model (z, y) -> pixel of the profile panel (undoing the stretch to ren.png's volume)"""
    global _prof
    if _prof is None: _prof = massa4.pelle_profilo()
    thb, Rb = _prof
    dz, dy = z - C0[2], y - C0[1]; r = np.hypot(dz, dy) + 1e-12
    th = np.degrees(np.arctan2(dy, dz)) % 360
    Rs = np.interp(th, thb, Rb, period=360); k = massa4.k_stira(th)
    rp = np.where(r > Rs, Rs + (r - Rs) / k, r)
    zp = C0[2] + dz / r * rp; yp = C0[1] + dy / r * rp
    return 225 + (EYE_FRONT_Z - zp) / SP, 395 + (EYE_Y - yp) / SP

def campiona(C, u, v):
    """class at (fractional) pixels; outside the image = background"""
    H, W = C.shape; iu = np.round(u).astype(int); iv = np.round(v).astype(int)
    ok = (iu >= 0) & (iu < W) & (iv >= 0) & (iv < H); out = np.zeros(u.shape, np.uint8)
    out[ok] = C[iv[ok], iu[ok]]; return out

def poligono_su_griglia(poly, us, ys):
    """mask (len(us), len(ys)) of the grid points inside the polygon given in (u, y)"""
    from skimage.draw import polygon
    hu = us[1] - us[0]; hy = ys[1] - ys[0]
    rr, cc = polygon((poly[:, 0] - us[0]) / hu, (poly[:, 1] - ys[0]) / hy, (len(us), len(ys)))
    m = np.zeros((len(us), len(ys)), bool); m[rr, cc] = True; return m

def volume_di_partenza(assi, spess=0.55):
    """what is carved: the mass inside the inner outlines (through the notches) and, outside them, the drawn locks as
    blades: in the plane of the ears for the front view, in the middle plane for the profile, as thick in the middle
    as 'spess' times their distance from their own edge"""
    xs, ys, zs = assi; h = xs[1] - xs[0]
    V = massa4.viste(); M, E = massa4.massa(assi, V)
    Cf = classi.carica('fronte')[1]; Cp = classi.carica('profilo')[1]
    X2, Y2 = np.meshgrid(xs, ys, indexing='ij')
    Sf = campiona(Cf, *px_fronte(X2, Y2)) != classi.SFONDO
    Ef = poligono_su_griglia(massa4.inviluppo(V['fronte']), xs, ys)
    df = ndi.distance_transform_edt(Sf) * h
    Z2, Y2p = np.meshgrid(zs, ys, indexing='ij')
    Sp = campiona(Cp, *px_profilo(Z2, Y2p)) != classi.SFONDO
    Ep = poligono_su_griglia(massa4.inviluppo(V['profilo']), zs, ys)
    dp = ndi.distance_transform_edt(Sp) * h
    T = M < 0
    lama_f = (Sf & ~Ef)[:, :, None] & (np.abs(zs[None, None, :] - massa4.ZC) < (spess * df + 0.0015)[:, :, None])
    lama_p = (Sp & ~Ep).T[None, :, :] & (np.abs(xs[:, None, None]) < (spess * dp + 0.0015).T[None, :, :])
    return T | lama_f | lama_p

def scolpisci(phi_c, assi):
    xs, ys, zs = assi
    Cf = classi.carica('fronte')[1]; Cb = classi.carica('retro')[1]; Cp = classi.carica('profilo')[1]
    testa = phi_c < 0
    # depth of the head seen from each side, per column
    zfr = np.where(testa.any(2), zs[len(zs) - 1 - np.argmax(testa[:, :, ::-1], 2)], -np.inf)     # (x, y)
    zbk = np.where(testa.any(2), zs[np.argmax(testa, 2)], np.inf)
    xlt = np.where(testa.any(0), xs[len(xs) - 1 - np.argmax(testa[::-1], 0)], -np.inf)          # (y, z)
    xrt = np.where(testa.any(0), xs[np.argmax(testa, 0)], np.inf)
    H = volume_di_partenza(assi)
    Xg, Zg = np.meshgrid(xs, zs, indexing='ij')
    for j, y in enumerate(ys):
        ok = phi_c[:, j, :] > 0.0015
        # front
        u, v = px_fronte(Xg, np.full_like(Xg, y)); c = campiona(Cf, u, v)
        ok &= c != classi.SFONDO
        ok &= ~((c != classi.CAPELLI) & (Zg > zfr[:, j][:, None]))
        # back
        u, v = px_retro(Xg, np.full_like(Xg, y)); c = campiona(Cb, u, v)
        ok &= c != classi.SFONDO
        ok &= ~((c != classi.CAPELLI) & (Zg < zbk[:, j][:, None]))
        # his left side (seen from +x) and his right side (the same drawing, mirrored)
        u, v = px_profilo(Zg, np.full_like(Zg, y)); c = campiona(Cp, u, v)
        ok &= c != classi.SFONDO
        ok &= ~((c != classi.CAPELLI) & (Xg > xlt[j][None, :]))
        ok &= ~((c != classi.CAPELLI) & (Xg < xrt[j][None, :]))
        H[:, j, :] &= ok
    return H

if __name__ == '__main__':
    t0 = time.time()
    phi_c, assi = griglia4.griglia_fine(); h = assi[0][1] - assi[0][0]
    H = scolpisci(phi_c, assi); print('carved', int(H.sum()), round(time.time() - t0, 1))
    lab, n = ndi.label(H); sz = np.bincount(lab.ravel()); sz[0] = 0; H = lab == np.argmax(sz)   # the main piece
    H = ndi.binary_opening(H, iterations=1)
    d = (ndi.distance_transform_edt(~H) - ndi.distance_transform_edt(H)) * h
    phi = ndi.gaussian_filter(d, 1.0)
    V, F = rifai.superficie(phi, assi, h); np.savez('capelli6_mc.npz', V=V, F=F)
    np.save('capelli6_phi.npy', phi.astype(np.float32))
    print('surface', len(V), round(time.time() - t0, 1))
