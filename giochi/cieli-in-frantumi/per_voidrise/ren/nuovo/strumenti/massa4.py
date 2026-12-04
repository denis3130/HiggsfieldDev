# massa4.py: the hair mass of the fourth version, built from his drawings' silhouettes. In every view the locks stick
# out of an inner outline that passes through the notches between them (the "envelope"); the mass is the shape whose
# front silhouette is the front envelope (ren.png) and whose side silhouette is the profile envelope (head panel,
# stretched to the volume of ren.png), with rounded (superellipse) cross-sections in between.
import numpy as np, json, os
import scipy.ndimage as ndi
import sagome
from capelli import C0, BOX, HC

HERE = os.path.dirname(os.path.abspath(__file__))
ZC = 0.050                                   # the coronal plane of the widest part (about the ears)
K_TOP = 1.7

def pelle_profilo(nb=180):
    """radius of the head (skin) silhouette in the profile view about (z=C0.z, y=C0.y), per angle (deg, 0 = forward)"""
    s = np.load(os.path.join(HERE, 'pelle.npz')); P = s['P'][s['P'][:, 1] > 1.45]
    d = np.stack([P[:, 2] - C0[2], P[:, 1] - C0[1]], -1); r = np.linalg.norm(d, axis=1)
    th = np.degrees(np.arctan2(d[:, 1], d[:, 0])) % 360; b = np.linspace(0, 360, nb + 1); R = np.zeros(nb)
    for i in range(nb):
        m = (th >= b[i]) & (th < b[i + 1]); R[i] = r[m].max() if m.any() else 0
    return (b[:-1] + b[1:]) / 2, R

def k_stira(th):
    """how much the profile panel's hair is stretched beyond the skin (the panels have less volume than ren.png):
    nothing at the front (the fringe over the face), 2.2 on top and at the back, back to 1 at the nape"""
    t = np.asarray(th) % 360
    return np.interp(np.where(t > 300, t - 360, t), [-60, 40, 80, 120, 170, 210, 245, 300],
                     [1.0, 1.0, K_TOP, K_TOP, 1.4, 1.35, 1.0, 1.0])   # the body's top; ren.png's tall locks stand above it

def stira_profilo(P):
    """P: (u=z, y) contour of the profile panel -> stretched about the head silhouette"""
    thb, Rb = pelle_profilo()
    d = np.stack([P[:, 0] - C0[2], P[:, 1] - C0[1]], -1); r = np.linalg.norm(d, axis=1)
    th = np.degrees(np.arctan2(d[:, 1], d[:, 0])) % 360
    Rs = np.interp(th, thb, Rb, period=360); k = k_stira(th)
    r2 = np.where(r > Rs, Rs + (r - Rs) * k, r)
    return np.stack([C0[2] + d[:, 0] / np.maximum(r, 1e-9) * r2, C0[1] + d[:, 1] / np.maximum(r, 1e-9) * r2], -1)

def viste():
    """the contours (u, y), tips and notches of the front (ren.png) and the profile (stretched)"""
    R = json.load(open(os.path.join(HERE, 'sagome2.json'))); out = {}
    for nome in ('fronte', 'retro', 'profilo'):
        P = np.array(R[nome]['P']); tips = np.array(R[nome]['tips']); notch = np.array(R[nome]['notch'])
        if nome == 'profilo': P = stira_profilo(P)
        out[nome] = dict(P=P, tips=tips, notch=notch, ciocche=sagome.ciocche_vista(P, tips, notch))
    return out

def inviluppo(V):
    """the contour with every lock's crescent replaced by the straight line between its notches"""
    P = V['P']; n = len(P); via = np.zeros(n, bool)
    for t, na, nb in V['ciocche']:
        L = (nb - na) % n
        if L <= 0 or L > n // 2: continue
        idx = (na + 1 + np.arange(L - 1)) % n; via[idx] = True
    keep = np.where(~via)[0]
    return P[keep]

def estensioni(poly, ys):
    """at every height: the outermost crossings of the closed polygon with the horizontal line (lo, hi), or nan"""
    Q = np.vstack([poly, poly[:1]]); lo = np.full(len(ys), np.nan); hi = np.full(len(ys), np.nan)
    a, b = Q[:-1], Q[1:]
    for i, y in enumerate(ys):
        m = (np.minimum(a[:, 1], b[:, 1]) <= y) & (np.maximum(a[:, 1], b[:, 1]) > y)
        if not m.any(): continue
        t = (y - a[m, 1]) / (b[m, 1] - a[m, 1]); u = a[m, 0] + t * (b[m, 0] - a[m, 0])
        lo[i], hi[i] = u.min(), u.max()
    return lo, hi

def fronte_pelle(phi_c, assi):
    """for every (x, y) column of the grid: the z of the front of the skin (nan where there is none)"""
    zs = assi[2]; dentro = phi_c < 0; any_ = dentro.any(axis=2)
    last = len(zs) - 1 - np.argmax(dentro[:, :, ::-1], axis=2)
    zf = np.where(any_, zs[last], np.nan); return zf

def estensioni_aperte(P, us, ys, r):
    """per height, the extent of the drawn outline once its locks are rounded off (an opening with a disc of radius
    r: what stays is the body of the hair, with a round top instead of the straight lines between the notches)"""
    from skimage.draw import polygon
    hu = us[1] - us[0]; hy = ys[1] - ys[0]
    rr, cc = polygon((P[:, 0] - us[0]) / hu, (P[:, 1] - ys[0]) / hy, (len(us), len(ys)))
    m = np.zeros((len(us), len(ys)), bool); m[rr, cc] = True
    k = int(round(r / hu)); g = np.arange(-k, k + 1); disc = (g[:, None] ** 2 + g[None, :] ** 2) <= k * k
    m = ndi.binary_opening(m, structure=disc)
    lab, n = ndi.label(m)
    if n > 1:
        sz = np.bincount(lab.ravel()); sz[0] = 0; m = lab == np.argmax(sz)
    lo = np.full(len(ys), np.nan); hi = np.full(len(ys), np.nan)
    for j in range(len(ys)):
        w = np.where(m[:, j])[0]
        if len(w): lo[j], hi[j] = us[w[0]], us[w[-1]]
    return lo, hi

def massa(assi, V=None, p=2.4, phi_c=None, rientro=0.0, apertura=None):
    """signed distance (approx.) of the mass on the grid: negative inside"""
    if V is None: V = viste()
    xs, ys, zs = assi; h = xs[1] - xs[0]
    if apertura:
        xl, xr = estensioni_aperte(V['fronte']['P'], xs, ys, apertura)
        zb, zf = estensioni_aperte(V['profilo']['P'], zs, ys, apertura)
    else:
        xl, xr = estensioni(inviluppo(V['fronte']), ys); zb, zf = estensioni(inviluppo(V['profilo']), ys)
    X, Z = np.meshgrid(xs, zs, indexing='ij'); dentro = np.zeros((len(xs), len(ys), len(zs)), bool)
    for j in range(len(ys)):
        if np.isnan(xl[j]) or np.isnan(zb[j]): continue
        ax = np.where(X >= 0, max(xr[j], 1e-4), max(-xl[j], 1e-4))
        zc = np.clip(ZC, zb[j] + 1e-4, zf[j] - 1e-4)
        az = np.where(Z >= zc, max(zf[j] - zc, 1e-4), max(zc - zb[j], 1e-4))
        dentro[:, j, :] = (np.abs(X) / ax) ** p + (np.abs(Z - zc) / az) ** p <= 1
    if phi_c is not None:
        # in front of the face the mass stops close to the skin up to the visor (the fringe locks hang there)
        zsk = fronte_pelle(phi_c, assi); Y = ys[None, :]
        lim = zsk + np.interp(Y, [1.66, 1.70, 1.76], [0.012, 0.022, 0.20])
        lim = np.where(np.isnan(zsk), np.inf, lim)
        dentro &= zs[None, None, :] <= lim[:, :, None]
    d_out = ndi.distance_transform_edt(~dentro) * h; d_in = ndi.distance_transform_edt(dentro) * h
    return d_out - d_in + rientro, dict(xl=xl, xr=xr, zb=zb, zf=zf)

if __name__ == '__main__':
    import capelli as cp
    from PIL import Image
    V = viste(); phi_c, assi = cp.cranio()
    M, E = massa(assi, V)
    xs, ys, zs = assi
    # silhouettes of the mass vs the contours
    out = []
    for nome, ax_proj, uu in (('fronte', 2, xs), ('profilo', 0, zs)):
        sil = (M < 0).any(axis=ax_proj)            # (x, y) or (y, z)
        if ax_proj == 0: sil = sil.T
        T = sagome.Tela(uu[0], uu[-1], ys[0], ys[-1], px=700)
        img = np.asarray(T.im).copy(); hh, ww = img.shape[:2]
        U, Y = np.meshgrid(np.linspace(uu[0], uu[-1], ww), np.linspace(ys[-1], ys[0], hh))
        iu = np.clip(np.round((U - uu[0]) / (uu[1] - uu[0])).astype(int), 0, len(uu) - 1)
        iy = np.clip(np.round((Y - ys[0]) / (ys[1] - ys[0])).astype(int), 0, len(ys) - 1)
        m = sil[iu, iy]; img[m] = (200, 220, 255); T.im = Image.fromarray(img); from PIL import ImageDraw; T.d = ImageDraw.Draw(T.im)
        P = V[nome]['P']; T.linea(np.vstack([P, P[:1]]), (0, 0, 0), 1)
        E2 = inviluppo(V[nome]); T.linea(np.vstack([E2, E2[:1]]), (255, 0, 0), 1)
        out.append(T.im)
    c = Image.new('RGB', (sum(i.size[0] for i in out), max(i.size[1] for i in out)), 'white'); x = 0
    for i in out: c.paste(i, (x, 0)); x += i.size[0]
    c.save('massa4_prova.png'); np.save('massa4.npy', M.astype(np.float32))
    print('mass voxels', int((M < 0).sum()))

def massa_radiale(assi, phi_c, V=None, apertura=0.014, zc=None):
    """the hair's body as a layer over the skull: at every height its thickness is read off the drawings in the four
    directions (front and back from the profile, the sides from the front view: the layer passes through the drawn
    outline) and blended in between (cos^2 / sin^2 of the angle around the head), so the corners follow the head's
    own roundness instead of filling out to a box"""
    from scipy.ndimage import map_coordinates
    if V is None: V = viste()
    if zc is None: zc = C0[2]
    xs, ys, zs = assi; h = xs[1] - xs[0]; o = np.array([xs[0], ys[0], zs[0]])
    xl, xr = estensioni_aperte(V['fronte']['P'], xs, ys, apertura)
    zb, zf = estensioni_aperte(V['profilo']['P'], zs, ys, apertura)
    def phi_at(p):
        return map_coordinates(phi_c, ((np.asarray(p) - o) / h).T, order=1, mode='nearest')
    X, Z = np.meshgrid(xs, zs, indexing='ij'); th = np.arctan2(X, Z - zc); c2 = np.cos(th) ** 2; s2 = 1 - c2
    dentro = np.zeros(phi_c.shape, bool); T = {}
    for j, y in enumerate(ys):
        if np.isnan(xl[j]) or np.isnan(zb[j]): continue
        tL = max(phi_at([[xr[j], y, zc]])[0], 0.0); tR = max(phi_at([[xl[j], y, zc]])[0], 0.0)
        tF = max(phi_at([[0.0, y, zf[j]]])[0], 0.0); tB = max(phi_at([[0.0, y, zb[j]]])[0], 0.0)
        ts = np.where(X >= 0, tL, tR); tfb = np.where(Z >= zc, tF, tB)
        t = tfb * c2 + ts * s2
        dentro[:, j, :] = phi_c[:, j, :] < t
        T[round(float(y), 4)] = (tL, tR, tF, tB)
    d_out = ndi.distance_transform_edt(~dentro) * h; d_in = ndi.distance_transform_edt(dentro) * h
    return d_out - d_in, T
