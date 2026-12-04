# luce.py: shading like his drawings (the light always from the viewer's top left, as on his sheet):
#   - the face lit almost to its edge (a flat field of normals over the drawn face, the jaw included), the under-
#     side of the jaw dark (its own normals face down);
#   - the shadow the jaw throws on the neck (the dark V under the chin in his front drawing, the band from chin to
#     ear in his profile), baked once by casting a ray from each neck vertex toward a light in front and above;
#   - everything else (skull, nape, neck) with the normals of a smoothed copy of the skin, so the light/shadow edge
#     is one clean curve instead of following every small bump; the ears keep their own normals (the inner fold).
import numpy as np, spiega

def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def normali(P, T):
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, T[:, k], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-15)

def media(A, N, anelli):
    for _ in range(anelli):
        N = A @ N + N; N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-15)
    return N

def morbide(Q, T, A, giri=80, anelli=4):
    """normals of a smoothed copy of the skin (Taubin: no shrinking)"""
    deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]; R = Q.copy()
    for _ in range(giri):
        for lam in (0.5, -0.53): R = R + lam * ((A @ R) / deg - R)
    return media(A, normali(R, T), anelli)

def normali_anime(P0, Q, T, parte, A, Nd, w_viso):
    """the drawn face keeps the normals of the first preview (Nd, weight w_viso: the approved look of the eyes);
    the ears their own; skull, nape, jaw and neck the smooth ones"""
    Nr = media(A, normali(Q, T), 1)
    Ns = morbide(Q, T, A)
    orecchio = ss(0.20, 0.50, spiega.orecchio(Q))
    N = Ns + (Nd - Ns) * w_viso[:, None]
    N = N + (Nr - N) * orecchio[:, None]
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-15), Ns

# the light of the jaw's shadow: in front and above, straight on (his V under the chin is symmetric)
LUCE_OMBRA = np.array([0.0, 0.60, 0.82]) / np.linalg.norm([0.0, 0.60, 0.82])      # V under the chin 2.2 cm deep

def _rasterizza(Pa, T, Pd, W, H, o, h, sotto=None, bias=0.0):
    """depth toward the light of the nearest surface on a W x H grid (origin o, cell h) of the light's plane; with
    `sotto` (an earlier map) only what lies more than `bias` behind it: the second sheet"""
    prof = np.full((H, W), -np.inf)
    for t in T:
        a, b, c = Pa[t]; da, db, dc = Pd[t]
        x0 = int(max(0, np.floor((min(a[0], b[0], c[0]) - o[0]) / h))); x1 = int(min(W - 1, np.ceil((max(a[0], b[0], c[0]) - o[0]) / h)))
        y0 = int(max(0, np.floor((min(a[1], b[1], c[1]) - o[1]) / h))); y1 = int(min(H - 1, np.ceil((max(a[1], b[1], c[1]) - o[1]) / h)))
        if x1 < x0 or y1 < y0: continue
        gx, gy = np.meshgrid(o[0] + (np.arange(x0, x1 + 1) + 0.5) * h, o[1] + (np.arange(y0, y1 + 1) + 0.5) * h)
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-14: continue
        l1 = ((b[1] - c[1]) * (gx - c[0]) + (c[0] - b[0]) * (gy - c[1])) / d
        l2 = ((c[1] - a[1]) * (gx - c[0]) + (a[0] - c[0]) * (gy - c[1])) / d
        l3 = 1 - l1 - l2; m = (l1 >= -1e-9) & (l2 >= -1e-9) & (l3 >= -1e-9)
        if not m.any(): continue
        z = l1 * da + l2 * db + l3 * dc
        sub = prof[y0:y1 + 1, x0:x1 + 1]
        if sotto is not None: m = m & (z < sotto[y0:y1 + 1, x0:x1 + 1] - bias)
        sub[m] = np.maximum(sub[m], z[m])
    return prof

def ombra_mascella(Q, T, parte, A, Ns, P0, h=0.0004, bias=0.003, sigma_mm=1.2):
    """a shadow map from a light in front and above, with two sheets: where the jaw and chin lie between the light
    and the neck, the neck is in their shadow. Exported for the shader, which decides per pixel (the edge is then the
    jaw's own outline thrown on the neck, one clean curve, whatever the size of the triangles):
      mappa: R = mm inside the overlap of the two sheets seen from the light (0.5 = edge, +-20 mm); e, u, L: the
             light's axes; o, s, W, H: the grid
      dietro: per vertex, mm behind the nearest sheet (> 0: something is between it and the light)
      att:   per vertex, > 0 where the skin faces away from that light (the underside of the jaw)
      lim:   per vertex, > 0 where the shadow may fall (lower head and neck, front half, never the drawn face)"""
    import scipy.ndimage as ndi
    L = LUCE_OMBRA; u = np.cross([1.0, 0, 0], L); u /= np.linalg.norm(u); e = np.cross(L, u)
    Pa = np.stack([Q @ e, Q @ u], 1); Pd = Q @ L
    x, y, z = Q[:, 0], Q[:, 1], Q[:, 2]; zc = 0.037 + 0.25 * (y - 1.50)
    Tv = T[(Q[T][:, :, 1].min(1) > 1.43) & (np.abs(Q[T][:, :, 0]).max(1) < 0.13)]; vis = np.unique(Tv)
    o = Pa[vis].min(0) - 0.01; W, H = (np.ceil((Pa[vis].max(0) - o + 0.01) / h)).astype(int)
    D1 = _rasterizza(Pa, Tv, Pd, W, H, o, h)
    D2 = _rasterizza(Pa, Tv, Pd, W, H, o, h, sotto=D1, bias=bias)
    R = np.isfinite(D2)
    R = ndi.binary_opening(ndi.binary_closing(R, iterations=2), iterations=1)
    sd = (ndi.distance_transform_edt(R) - ndi.distance_transform_edt(~R)) * h * 1000                # mm
    sd = ndi.gaussian_filter(sd, sigma_mm / (h * 1000))                                            # round corners
    rgba = np.zeros((H, W, 4), np.uint8)
    rgba[..., 0] = np.clip(np.round((sd / 40.0 + 0.5) * 255), 0, 255); rgba[..., 3] = 255
    # behind the nearest sheet (per vertex, mm): the jaw's own side, nearly parallel to the light, needs a bigger
    # margin (slope-scaled, as in any shadow map) or it would shadow itself in thin streaks
    gx = np.clip(((Pa[:, 0] - o[0]) / h - 0.5), 0, W - 1); gy = np.clip(((Pa[:, 1] - o[1]) / h - 0.5), 0, H - 1)
    D1v = ndi.map_coordinates(np.where(np.isfinite(D1), D1, Pd.min() - 0.05), [gy, gx], order=1)
    c = np.clip(Ns @ L, 0.05, 1.0); pend = np.sqrt(1 - c * c) / c
    dietro = (D1v - Pd) * 1000.0 - np.minimum(3.0 + 2.5 * pend, 15.0)
    # the thrown shadow only on the front of the neck (his profile shows the side of the neck lit, with only the
    # band right under the jaw: that band is the underside of the jaw, which faces away from the light)
    th = np.degrees(np.arctan2(x, z - zc))
    dietro = np.minimum(dietro, (55.0 - np.abs(th)) * 0.6)
    att = (-(Ns @ L) - 0.15) * 25.0
    viso = np.maximum((1.553 - P0[:, 1]) * 1000.0, (0.10 - P0[:, 2]) * 1000.0)       # out of the face's front
    viso = np.where(spiega.viso_disegnato(P0, parte), np.minimum(viso, -1.0), viso)
    lim = np.minimum.reduce([(1.585 - y) * 1000.0, (z - zc + 0.005) * 1000.0, (y - 1.44) * 1000.0, viso])
    par = dict(e=e.tolist(), u=u.tolist(), L=L.tolist(), o=o.tolist(), s=[1 / (W * h), 1 / (H * h)], W=int(W), H=int(H))
    return rgba, par, att, lim, np.clip(dietro, -20, 40)

def nz_originale(P0, T, A):
    """how much the original skin faced the front: the drawn face fades where its projection would stretch"""
    return media(A, normali(P0, T), 2)[:, 2]
