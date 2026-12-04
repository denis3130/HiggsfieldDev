# scolpisci7.py: Ren's hair carved out of his drawings, seventh version. The front drawing (ren.png) is the master:
# every pixel it draws as hair keeps hair in the model (when the other views object, the most permissive depth is
# kept), so seen from the front the outline is his drawing's. The profile panel carves the depth; the back drawing
# only removes hair where it shows skin (the neck). The face's drawn eyes and brows (faccia_tex.png) are never
# covered: the brows and the lash lines that the classifier took for hair (they touch the temple locks) are not hair.
import numpy as np, os, time
import scipy.ndimage as ndi
from PIL import Image
import classi, massa4, griglia4, rifai, decal
import scolpisci as sc
HERE = os.path.dirname(os.path.abspath(__file__))

Y_FRONTE, D_FACCIA = 1.725, 0.014
APERTURA = 0.014            # the hair's body: the drawn outlines with the locks rounded off
RADIALE = True              # the body as a layer over the skull (massa4.massa_radiale)

def orecchie(assi, dil_m=0.0025):
    """the ears of the head seen from the side: (y, z) footprint per side and how far out they reach, so the hair
    never covers them from the side (his profile panel shows the ear whole, below the side locks)"""
    ys, zs = assi[1], assi[2]; h = ys[1] - ys[0]
    P = np.load(os.path.join(HERE, 'pelle.npz'))['P']
    out = {}
    for sgn in (-1, 1):
        m = (P[:, 1] > 1.570) & (P[:, 1] < 1.635) & (P[:, 2] > 0.035) & (P[:, 2] < 0.085) & (sgn * P[:, 0] > 0.064)
        E = P[m]; fp = np.zeros((len(ys), len(zs)), bool)
        j = np.clip(np.round((E[:, 1] - ys[0]) / h).astype(int), 0, len(ys) - 1)
        k = np.clip(np.round((E[:, 2] - zs[0]) / h).astype(int), 0, len(zs) - 1); fp[j, k] = True
        fp = ndi.binary_closing(fp, iterations=3)
        fp = ndi.binary_fill_holes(fp); fp = ndi.binary_dilation(fp, iterations=max(1, int(dil_m / h)))
        out[sgn] = (fp, float(np.abs(E[:, 0]).min()) - 0.004)
    return out

def zona_occhi(dil_m=0.002):
    """mask of the face texture's eyes and brows (dilated), and a lookup (x, y) -> inside"""
    im = np.asarray(Image.open(os.path.join(HERE, 'faccia_tex.png')).convert('RGB')).astype(np.int16)
    H, W = im.shape[:2]
    pelle = np.median(im.reshape(-1, 3), 0)
    diff = np.abs(im - pelle[None, None]).sum(-1) > 60
    rows = np.arange(H)[:, None]; y = decal.Y0 + (1 - (rows + 0.5) / H) * (decal.Y1 - decal.Y0)
    diff &= (y > 1.596)                                    # eyes and brows only (not the nose, not the mouth)
    px = (2 * decal.X0) / W
    m = ndi.binary_dilation(diff, iterations=max(1, int(dil_m / px)))
    def dentro(x, y):
        u = (x + decal.X0) / (2 * decal.X0) * W; v = (1 - (y - decal.Y0) / (decal.Y1 - decal.Y0)) * H
        iu = np.floor(u).astype(int); iv = np.floor(v).astype(int)
        ok = (iu >= 0) & (iu < W) & (iv >= 0) & (iv < H); out = np.zeros(np.shape(x), bool)
        out[ok] = m[iv[ok], iu[ok]]; return out
    return dentro

def parti_di_partenza(assi, spess=0.55):
    """the start volume (mass and the profile's blades) and, apart, the front drawing's blades (see
    scolpisci.volume_di_partenza)"""
    xs, ys, zs = assi; h = xs[1] - xs[0]
    V = massa4.viste()
    if RADIALE:
        phi_c, _ = griglia4.griglia_fine(); M, T = massa4.massa_radiale(assi, phi_c, V, apertura=APERTURA)
        E = None
    else:
        M, E = massa4.massa(assi, V, apertura=APERTURA)
    Cf = classi.carica('fronte')[1]; Cp = classi.carica('profilo')[1]
    X2, Y2 = np.meshgrid(xs, ys, indexing='ij')
    Sf = sc.campiona(Cf, *sc.px_fronte(X2, Y2)) != classi.SFONDO
    Ef = sc.poligono_su_griglia(massa4.inviluppo(V['fronte']), xs, ys)
    df = ndi.distance_transform_edt(Sf) * h
    Z2, Y2p = np.meshgrid(zs, ys, indexing='ij')
    Sp = sc.campiona(Cp, *sc.px_profilo(Z2, Y2p)) != classi.SFONDO
    Ep = sc.poligono_su_griglia(massa4.inviluppo(V['profilo']), zs, ys)
    dp = ndi.distance_transform_edt(Sp) * h
    # the blades stand at the depth the profile allows nearest to the ear plane (behind the ear where the panel shows
    # the ear, behind the jaw where it shows skin), so a lock seen from the front does not cover what the side shows
    zcen = np.full(len(ys), massa4.ZC)
    for j, y in enumerate(ys):
        cp = sc.campiona(Cp, *sc.px_profilo(zs, np.full_like(zs, y)))
        ok = cp == classi.CAPELLI
        if ok.any(): zcen[j] = zs[ok][np.argmin(np.abs(zs[ok] - massa4.ZC))]
    zcen = ndi.gaussian_filter1d(zcen, 3.0)
    lama_f = Sf[:, :, None] & (np.abs(zs[None, None, :] - zcen[None, :, None]) < (spess * df + 0.0015)[:, :, None])
    lama_tutta = lama_f.copy()                    # the whole drawing as a blade: the last resort for a drawn pixel
    lama_f &= ~Ef[:, :, None]
    lama_p = (Sp & ~Ep).T[None, :, :] & (np.abs(xs[:, None, None]) < (spess * dp + 0.0015).T[None, :, :])
    # not over the top of the head: there the front drawing's locks make the outline (no crest seen edge-on)
    from capelli import C0
    lama_p &= ((zs < C0[2] - 0.03) | (zs > C0[2] + 0.06))[None, None, :]
    return (M < 0) | lama_p, lama_f, lama_tutta

def scolpisci(phi_c, assi):
    xs, ys, zs = assi
    Cf = classi.carica('fronte')[1]; Cb = classi.carica('retro')[1]; Cp = classi.carica('profilo')[1]
    occhi = zona_occhi(); orec = orecchie(assi)
    testa = phi_c < 0
    zfr = np.where(testa.any(2), zs[len(zs) - 1 - np.argmax(testa[:, :, ::-1], 2)], -np.inf)     # (x, y)
    zbk = np.where(testa.any(2), zs[np.argmax(testa, 2)], np.inf)
    xlt = np.where(testa.any(0), xs[len(xs) - 1 - np.argmax(testa[::-1], 0)], -np.inf)          # (y, z)
    xrt = np.where(testa.any(0), xs[np.argmax(testa, 0)], np.inf)
    S0, lame_f, lama_tutta = parti_di_partenza(assi)
    H = np.zeros_like(S0); livelli = np.zeros(6, int)
    Xg, Zg = np.meshgrid(xs, zs, indexing='ij')
    for j, y in enumerate(ys):
        Y = np.full_like(Xg, y)
        fuori = phi_c[:, j, :] > 0.0015
        # in front of the ears and below the top of the forehead the hair lies on the head (fringe on the forehead,
        # locks on the temples): no 'blinkers' standing off the sides of the face, which the front and side views
        # cannot tell apart from the real locks
        for sgn, (fp, x0) in orec.items():        # the ears stay uncovered from the side
            fuori &= ~(fp[j][None, :] & (sgn * Xg > x0))
        if y < Y_FRONTE:                          # the allowed distance grows smoothly upwards (no brim)
            dmax = D_FACCIA + max(0.0, y - 1.655) * 1.2
            fuori &= ~((Zg > massa4.ZC + 0.015) & (phi_c[:, j, :] > dmax))
        no_occhi = ~(occhi(Xg, Y) & (Zg > zfr[:, j][:, None] - 0.004))
        base = S0[:, j, :] & fuori & no_occhi
        cf = sc.campiona(Cf, *sc.px_fronte(Xg, Y)); cb = sc.campiona(Cb, *sc.px_retro(Xg, Y))
        cp = sc.campiona(Cp, *sc.px_profilo(Zg, Y))
        f_sil = cf != classi.SFONDO
        f_pelle = ~((cf != classi.CAPELLI) & (Zg > zfr[:, j][:, None]))
        b_pelle = ~(((cb == classi.PELLE) | (cb == classi.ALTRO)) & (Zg < zbk[:, j][:, None]))
        p_sil = cp != classi.SFONDO
        p_pelle = ~((cp != classi.CAPELLI) & (cp != classi.SFONDO) & ((Xg > xlt[j][None, :]) | (Xg < xrt[j][None, :])))
        L0 = base & f_sil & f_pelle & b_pelle & p_sil & p_pelle
        L1 = base & f_sil & f_pelle & p_sil
        L2 = base & f_sil & f_pelle
        fh = sc.campiona(Cf, *sc.px_fronte(xs, np.full_like(xs, y))) == classi.CAPELLI           # (x,) drawn hair
        # the front shell (hair lying on the forehead / temples), the last resort for a drawn hair pixel
        L3 = fuori & no_occhi & (Zg > zfr[:, j][:, None]) & (Zg <= zfr[:, j][:, None] + 0.006)
        # the front drawing's locks (blades in the plane of the ears) are its outline: the other views do not cut them
        lame = lame_f[:, j, :] & fuori & no_occhi & f_sil & f_pelle
        out = L0 | lame; vuoto = fh & ~out.any(1); livelli[0] += int((fh & ~vuoto).sum())
        L4 = lama_tutta[:, j, :] & fuori & no_occhi
        for k, L in enumerate((L1, L2, L3, L4), 1):
            out[vuoto] = L[vuoto]; ora = vuoto & out.any(1); livelli[k] += int(ora.sum()); vuoto = vuoto & ~ora
        livelli[5] += int(vuoto.sum())
        H[:, j, :] = out
    print('drawn hair columns by level (all rules / no back+side skin / no side / shell / blade / still empty):', livelli.tolist())
    return H

def attacca(H, lab, keep, sz, assi, r=0.003, dmax=0.04):
    """a drawn lock that came out loose (its root carved away) is joined to the hair by a short stem from its
    nearest point, so nothing floats"""
    from scipy.spatial import cKDTree
    xs, ys, zs = assi; h = xs[1] - xs[0]; o = np.array([xs[0], ys[0], zs[0]])
    main = keep[np.argmax(sz[keep])]
    def bordo(m): return np.argwhere(m & ~ndi.binary_erosion(m))
    pm = bordo(lab == main); tree = cKDTree(pm)
    for k in keep:
        if k == main: continue
        pk = bordo(lab == k)
        if ys[int(np.round(pk[:, 1].mean()))] < 1.65:            # a loose bit down by the neck is dropped, not joined
            H &= lab != k; print('dropped a loose bit of', int(sz[k]), 'voxels by the neck'); continue
        d, i = tree.query(pk); a = pk[np.argmin(d)]; b = pm[i[np.argmin(d)]]
        if d.min() * h > dmax: continue
        n = int(np.ceil(np.linalg.norm(b - a) * 2)) + 2; R = int(np.ceil(r / h))
        for t in np.linspace(0, 1, n):
            c = np.round(a + (b - a) * t).astype(int)
            sl = tuple(slice(max(ci - R, 0), ci + R + 1) for ci in c)
            g = np.stack(np.meshgrid(*[np.arange(s_.start, s_.stop) for s_ in sl], indexing='ij'), -1)
            H[sl] |= np.linalg.norm(g - c, axis=-1) <= R
        print('joined a loose lock of', int(sz[k]), 'voxels by a stem of', round(float(d.min() * h) * 1000, 1), 'mm')
    return H

if __name__ == '__main__':
    t0 = time.time()
    phi_c, assi = griglia4.griglia_fine(); h = assi[0][1] - assi[0][0]
    H = scolpisci(phi_c, assi); print('carved', int(H.sum()), round(time.time() - t0, 1))
    lab, n = ndi.label(H); sz = np.bincount(lab.ravel()); sz[0] = 0
    keep = np.where(sz >= 300)[0]; print('pieces kept', len(keep), 'of', n, 'sizes', sorted(sz[keep].tolist())[-6:])
    H = np.isin(lab, keep)
    H = attacca(H, lab, keep, sz, assi)
    # little bits low on the face and the neck (the very tips of the temple locks, cut off by the side view) would
    # look like spots on the skin from the side: the small pieces below the ears' top are dropped
    j0 = int(np.argmin(np.abs(assi[1] - 1.60))); basso = H.copy(); basso[:, j0:, :] = False
    lb, nb = ndi.label(basso); sb = np.bincount(lb.ravel()); sb[0] = 0
    piccoli = np.where((sb > 0) & (sb < 300))[0]; H &= ~np.isin(lb, piccoli)
    print('dropped', len(piccoli), 'small bits low on the face and neck,', int(sb[piccoli].sum()), 'voxels')
    d = (ndi.distance_transform_edt(~H) - ndi.distance_transform_edt(H)) * h
    phi = ndi.gaussian_filter(d, 1.0)
    # the smoothing can cut a thin bridge: small bits that end up loose low on the head are taken out of the field too
    j0 = int(np.argmin(np.abs(assi[1] - 1.60))); basso = phi < 0; basso[:, j0:, :] = False
    lb, nb = ndi.label(basso); sb = np.bincount(lb.ravel()); sb[0] = 0
    piccoli = np.where((sb > 0) & (sb < 300))[0]
    if len(piccoli):
        m = ndi.binary_dilation(np.isin(lb, piccoli), iterations=2); m[:, j0:, :] = False
        phi = np.where(m, np.maximum(phi, 0.0008), phi); print('cleared', len(piccoli), 'loose bits after smoothing')
    V, F = rifai.superficie(phi, assi, h); np.savez(os.path.join(HERE, 'capelli10_mc.npz'), V=V, F=F)
    np.save(os.path.join(HERE, 'capelli10_phi.npy'), phi.astype(np.float32))
    print('surface', len(V), round(time.time() - t0, 1))
