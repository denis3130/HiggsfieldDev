# orecchio_nuovo.py: Ren's ears modelled from his profile drawing and joined to the head in one closed surface.
# Each ear is a closed flap. Seen from the side its outline is the one traced on his drawing (orecchio_contorno.py,
# kept out of the repository). It is attached along its front, from the lobe up to the crus, where it sinks into the
# head; everywhere else its edge is free and rolled (a round rim, a little thicker than the flap). How far it stands
# out of the head grows with the distance from the root (up to about 12 mm at the back rim, less on the lobe), and
# the concha is a shallow bowl. The left ear is built the same way on the left side of the head, then both are
# joined to the skin with a boolean union (manifold3d) that carries the skin's original positions (P0), its part flag
# and an ear flag, so head and ears are one closed surface with no glued pieces.
#   python3 orecchio_nuovo.py contorno.json [in=pelle_f4.npz] [out=pelle_g.npz] [stand-out at the back rim, m]
import os, sys, json, numpy as np, scipy.sparse as sp, scipy.sparse.linalg as spla
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
import triangle as tr
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..'))

def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# The ear's landmarks are given for a reference outline whose box starts at (z, y) = RIF[:2] and is RIF[2] tall; for
# another outline (the same ear drawn at another scale or place) they follow its box: same proportions, same scale.
RIF = (0.01138, 1.57370, 0.04852)
Y_CRUS_R = 1.608            # the outline is attached (root) only below this: above, the helix's front limb is free
AFFONDA = 0.0020            # how deep the root sinks into the head (m)
SPORGE_MAX = 0.0105         # stand-out at the back rim (seen from the front the ear stands about 1 cm off the head)
SPORGE_K_R = 0.42           # stand-out per metre of distance from the root (plus 1 mm), for the reference size
T_DENTRO_R, T_BORDO_R = 0.0024, 0.0032      # thickness inside the flap and at the rim (reference size)
T_LOBO_R, D_BORDO_R = 0.0006, 0.003         # the lobe's extra thickness; how far in from the free edge the rim goes
CONCA_R = ((0.0305, 1.5940, 0.0065, 0.0085, 0.0025),   # bowls: centre z, y, half axes z, y, depth
           (0.0262, 1.6110, 0.0050, 0.0035, 0.0012))
Y_LOBO_R = (1.578, 1.586)                   # the lobe (fleshier below)
Y_SU_R = (1.578, 1.594, 1.606, 1.622)       # the stand-out grows up to the middle and drops toward the top
T_DENTRO, T_BORDO, T_LOBO, D_BORDO = T_DENTRO_R, T_BORDO_R, T_LOBO_R, D_BORDO_R
def in_scala(Q):
    """the landmarks for this outline (module values), from its box. The thickness follows the scale too: with the
    rim as thick as on the reference, a smaller outline's inset edge crosses itself at the notch above the lobe."""
    global Y_CRUS, SPORGE_K, CONCA, Y_LOBO, Y_SU, SCALA, T_DENTRO, T_BORDO, T_LOBO, D_BORDO
    SCALA = (Q[:, 1].max() - Q[:, 1].min()) / RIF[2]
    z0, y0 = Q[:, 0].min(), Q[:, 1].min()
    def zz(z): return z0 + (z - RIF[0]) * SCALA
    def yy(y): return y0 + (y - RIF[1]) * SCALA
    Y_CRUS = yy(Y_CRUS_R); SPORGE_K = SPORGE_K_R / SCALA
    T_DENTRO, T_BORDO, T_LOBO, D_BORDO = (v * SCALA for v in (T_DENTRO_R, T_BORDO_R, T_LOBO_R, D_BORDO_R))
    CONCA = tuple((zz(a), yy(b), c * SCALA, d * SCALA, e * SCALA) for a, b, c, d, e in CONCA_R)
    Y_LOBO = tuple(yy(y) for y in Y_LOBO_R); Y_SU = tuple(yy(y) for y in Y_SU_R)
AREA_MAX = 2.4e-6           # 2D triangles (m^2): about 2.3 mm edges
GIRO = (-90, -45, 0, 45, 90)                 # the rim's loops, from the back sheet to the front sheet (degrees)

SPORGE_TAB = None           # optional (heights, factors): how much the ear stands out by height, from the outline's file
def carica(f, n=80):
    """the traced outline resampled to n points (z, y), counter-clockwise seen from +x, and its root flag. The file may
    also say how far the ear stands out: 'sporge_max' (m) and 'sporge' {'y': heights, 'f': factors} (in place of the
    built-in curve that grows up to the middle and drops toward the top)"""
    global SPORGE_TAB, SPORGE_MAX
    d = json.load(open(f)); Q = np.asarray(d['contorno'], float); rad = np.asarray(d['radice'], bool)
    in_scala(Q)
    if 'sporge' in d: SPORGE_TAB = (np.asarray(d['sporge']['y'], float), np.asarray(d['sporge']['f'], float))
    if 'sporge_max' in d: SPORGE_MAX = float(d['sporge_max'])
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[Q, Q[:1]], axis=0), axis=1))]
    t = np.linspace(0, L[-1], n, endpoint=False)
    Qn = np.c_[np.interp(t, L, np.r_[Q[:, 0], Q[:1, 0]]), np.interp(t, L, np.r_[Q[:, 1], Q[:1, 1]])]
    rn = np.interp(t, L, np.r_[rad, rad[:1]].astype(float)) > 0.5
    return Qn, rn & (Qn[:, 1] < Y_CRUS)

def campionato(Q, rad, passo=0.0002):
    """the outline sampled densely, with the flag of each sample"""
    pts, fl = [], []
    for i in range(len(Q)):
        a, b = Q[i], Q[(i + 1) % len(Q)]; k = max(1, int(np.ceil(np.linalg.norm(b - a) / passo)))
        s = np.arange(k) / k; pts.append(a + (b - a) * s[:, None]); fl.append(np.full(k, rad[i] and rad[(i + 1) % len(Q)]))
    return np.concatenate(pts), np.concatenate(fl)

def larghezza_testa(P, T, lato, h=0.0004, o=(-0.012, 1.555), size=(0.075, 0.09), sigma=0.0015):
    """|x| of the head's side surface on a (z, y) grid, smoothed, and a lookup for it"""
    import luce
    sel = (P[T][:, :, 0] * lato > 0.02).all(1) & (P[T][:, :, 1] > o[1] - 0.01).all(1) & (P[T][:, :, 1] < o[1] + size[1] + 0.01).all(1)
    W, H = int(size[0] / h), int(size[1] / h)
    prof = luce._rasterizza(np.c_[P[:, 2], P[:, 1]], T[sel], P[:, 0] * lato, W, H, np.asarray(o), h)
    ok = np.isfinite(prof)
    iy, ix = ndi.distance_transform_edt(~ok, return_distances=False, return_indices=True)
    prof = ndi.gaussian_filter(prof[iy, ix], sigma / h)
    def x_di(z, y):
        return ndi.map_coordinates(prof, [(np.asarray(y) - o[1]) / h - 0.5, (np.asarray(z) - o[0]) / h - 0.5], order=1, mode='nearest')
    return x_di

def laplace_2d(V, Tt, fissi, val):
    """harmonic interpolation on a 2D mesh (cotangent weights) with the values given on `fissi`"""
    n = len(V); C = sp.csr_matrix((n, n))
    for i, j, k in ((0, 1, 2), (1, 2, 0), (2, 0, 1)):
        u = V[Tt[:, i]] - V[Tt[:, k]]; v = V[Tt[:, j]] - V[Tt[:, k]]
        cot = (u * v).sum(1) / np.maximum(np.abs(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]), 1e-18)
        w = 0.5 * np.clip(cot, 0.0, 50)
        C = C + sp.csr_matrix((np.r_[w, w], (np.r_[Tt[:, i], Tt[:, j]], np.r_[Tt[:, j], Tt[:, i]])), shape=(n, n))
    L = (C - sp.diags(np.asarray(C.sum(1)).ravel())).tocsr()
    I = np.where(~fissi)[0]; F = np.where(fissi)[0]; x = np.zeros(n); x[F] = val
    x[I] = spla.spsolve(L[I][:, I].tocsc(), -(L[I][:, F] @ x[F]))
    return x

def profilo_sporge(y):
    """the stand-out's factor by height: the file's table (monotone cubic, flat beyond its ends) or the built-in curve"""
    if SPORGE_TAB is None:
        return 0.55 + 0.45 * ss(Y_SU[0], Y_SU[1], y) - 0.30 * ss(Y_SU[2], Y_SU[3], y)
    from scipy.interpolate import PchipInterpolator
    yt, ft = SPORGE_TAB
    return PchipInterpolator(yt, ft)(np.clip(y, yt[0], yt[-1]))

def orecchio(Q, rad, x_testa, lato=1, verbose=True):
    """one ear as a closed triangle mesh (positions, triangles) on side `lato` (+1: +x)"""
    n = len(Q)
    U = np.c_[-Q[:, 0], Q[:, 1]]                        # seen from +x: right is -z, up is y (counter-clockwise)
    tg = np.roll(U, -1, 0) - np.roll(U, 1, 0); tg /= np.linalg.norm(tg, axis=1, keepdims=True)
    nout = np.c_[tg[:, 1], -tg[:, 0]]                    # outward normal of a counter-clockwise outline
    Sd, Sf = campionato(Q, rad)
    k_rad = cKDTree(Sd[Sf]); k_lib = cKDTree(Sd[~Sf])
    def spessore(z, y):
        d_lib = k_lib.query(np.c_[z, y])[0]
        t = T_DENTRO + (T_BORDO - T_DENTRO) * (1 - ss(0.0, D_BORDO, d_lib))
        return t + T_LOBO * (1 - ss(*Y_LOBO, y))         # the lobe a little fleshier
    r_b = 0.5 * spessore(Q[:, 0], Q[:, 1])
    B = U - r_b[:, None] * nout                          # the sheets' edge: the outline taken in by the rim's radius
    seg = np.c_[np.arange(n), (np.arange(n) + 1) % n]
    m2 = tr.triangulate(dict(vertices=B, segments=seg), 'pq30Ya%.12f' % AREA_MAX)
    V2, T2 = m2['vertices'], m2['triangles']
    assert np.allclose(V2[:n], B), 'the outline must stay the first vertices'
    z2, y2 = -V2[:, 0], V2[:, 1]
    # how far the flap stands out of the head: sunk at the root, growing with the distance from it on the free edge,
    # most at the middle of the back rim, less toward the lobe and the top (from the front a smooth curve, not a
    # point at the top); harmonic inside
    d_rad = k_rad.query(np.c_[z2, y2])[0]
    sporge = np.minimum(SPORGE_MAX, 0.001 + SPORGE_K * d_rad) * profilo_sporge(y2)
    sporge = -AFFONDA + (sporge + AFFONDA) * ss(0.0, 0.004, d_rad)
    bordo = np.zeros(len(V2), bool); bordo[:n] = True
    val = np.where(rad, -AFFONDA, sporge[:n])
    off = laplace_2d(V2, T2, bordo, val)
    conca = sum(D * np.exp(-((z2 - zc) / az) ** 2 - ((y2 - yc) / ay) ** 2) for zc, yc, az, ay, D in CONCA)
    m = x_testa(z2, y2) + off - conca
    t = spessore(z2, y2)
    # vertices: front sheet, back sheet, then the rim's inner loops; the sheets' first n vertices are the rim's
    # +90 and -90 loops
    N = len(V2)
    Pf = np.c_[m + t / 2, y2, z2]; Pb = np.c_[m - t / 2, y2, z2]
    anelli = {90: np.arange(n), -90: N + np.arange(n)}
    extra = []; base = 2 * N
    for g in GIRO:
        if abs(g) == 90: continue
        a = np.radians(g); r = t[:n] / 2
        uv = V2[:n] + (r * np.cos(a))[:, None] * nout
        extra.append(np.c_[m[:n] + r * np.sin(a), uv[:, 1], -uv[:, 0]])
        anelli[g] = base + np.arange(n); base += n
    P = np.r_[Pf, Pb, *extra]
    Tf = T2.copy(); Tb = T2[:, ::-1] + N
    Tr = []
    for g0, g1 in zip(GIRO[:-1], GIRO[1:]):
        a, b = anelli[g0], anelli[g1]; a1, b1 = np.roll(a, -1), np.roll(b, -1)
        Tr += [np.c_[a, a1, b1], np.c_[a, b1, b]]
    Tr = np.concatenate(Tr)
    def nrm(T): return np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    if nrm(Tf)[:, 0].mean() < 0: Tf = Tf[:, ::-1]; Tb = Tb[:, ::-1]
    # the rim faces out: at the 0 degree loop the normal goes along the outline's outward normal
    c = P[Tr].mean(1); out3 = np.c_[np.zeros(len(Tr)), np.zeros(len(Tr)), np.zeros(len(Tr))]
    if (nrm(Tr) * (c - np.c_[m[:n].mean(), P[:n, 1].mean(), P[:n, 2].mean()])).sum(1).mean() < 0: Tr = Tr[:, ::-1]
    T = np.r_[Tf, Tb, Tr]
    if lato < 0:
        P = P * np.array([-1.0, 1, 1]); T = T[:, ::-1]
    if verbose:
        print('  ear %+d: %d vertices, %d triangles; stand-out at the back rim %.1f mm, |x| up to %.1f mm, thickness %.1f-%.1f mm'
              % (lato, len(P), len(T), 1000 * sporge[:n][~rad].max(), 1000 * np.abs(P[:, 0]).max(), 1000 * t.min(), 1000 * t.max()))
    return P, T

def chiuso(T):
    E = np.sort(np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]], 1)
    _, c = np.unique(E, axis=0, return_counts=True)
    De = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]
    _, cd = np.unique(De, axis=0, return_counts=True)
    return bool((c == 2).all()), bool((cd == 1).all())       # closed, consistently wound

def volume(P, T): return np.einsum('ij,ij->i', P[T[:, 0]], np.cross(P[T[:, 1]], P[T[:, 2]])).sum() / 6

def unisci(P, T, P0, parte, orecchie, verbose=True):
    """the skin and the ears joined (boolean union); P0, parte and an ear flag carried along"""
    import manifold3d as m3
    import spiega
    T, _ = spiega.orienta(T, P)
    def mf(P, T, prop):
        return m3.Manifold(m3.Mesh64(vert_properties=np.c_[P, prop].astype(np.float64), tri_verts=T.astype(np.uint64)))
    tot = mf(P, T, np.c_[P0, parte, np.zeros(len(P))])
    for Pe, Te in orecchie:
        P0e = Pe.copy(); P0e[:, 2] = np.minimum(P0e[:, 2], 0.044)      # no face texture on the ear
        e = mf(Pe, Te, np.c_[P0e, np.ones(len(Pe)), np.ones(len(Pe))])
        if verbose: print('  ear manifold status:', e.status(), ' skin status:', tot.status())
        tot = tot + e
    M = tot.to_mesh64()
    vp = np.asarray(M.vert_properties, float); Tn = np.asarray(M.tri_verts, np.int64)
    # weld the copies a property seam made (manifold keeps them apart when the carried values differ)
    mf_, mt_ = np.asarray(M.merge_from_vert, np.int64), np.asarray(M.merge_to_vert, np.int64)
    rimappa = np.arange(len(vp)); rimappa[mf_] = mt_
    Tn = rimappa[Tn]
    usati = np.unique(Tn); nuovo = np.full(len(vp), -1); nuovo[usati] = np.arange(len(usati)); Tn = nuovo[Tn]; vp = vp[usati]
    Pn, P0n, parten, orn = vp[:, :3], vp[:, 3:6], np.round(vp[:, 6]).astype(np.int64), vp[:, 7]
    return Pn, Tn, P0n, parten, orn

if __name__ == '__main__':
    a = sys.argv[1:]
    f_c = a[0]; src = a[1] if len(a) > 1 else 'pelle_f4.npz'; dst = a[2] if len(a) > 2 else 'pelle_g.npz'
    d = np.load(os.path.join(HERE, src)); P, T, parte, P0 = d['P'], d['T'], d['parte'], d['P0']
    Q, rad = carica(f_c)
    if len(a) > 3: SPORGE_MAX = float(a[3])        # stand-out at the back rim, m (over the file's)
    print('outline %d points, attached %d (below y %.3f)' % (len(Q), rad.sum(), Y_CRUS))
    orecchie = []
    for lato in (1, -1):
        Pe, Te = orecchio(Q, rad, larghezza_testa(P, T, lato), lato)
        c, w = chiuso(Te); print('  closed %s, wound one way %s, volume %.2f cm3' % (c, w, volume(Pe, Te) * 1e6))
        orecchie.append((Pe, Te))
    np.savez(os.path.join(HERE, dst.replace('.npz', '_orecchie.npz')), P1=orecchie[0][0], T1=orecchie[0][1],
             P2=orecchie[1][0], T2=orecchie[1][1])
    Pn, Tn, P0n, parten, orn = unisci(P, T, P0, parte, orecchie)
    c, w = chiuso(Tn)
    print('joined: %d vertices, %d triangles (skin %d), closed %s, wound one way %s, volume %.1f -> %.1f cm3'
          % (len(Pn), len(Tn), len(T), c, w, abs(volume(P, T)) * 1e6, volume(Pn, Tn) * 1e6))
    np.savez(os.path.join(HERE, dst), P=Pn, T=Tn, parte=parten, P0=P0n, orecchio=orn)
    print('saved', dst)
