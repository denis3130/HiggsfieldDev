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

def normali_anime(P0, Q, T, parte, A, Nd, w_viso, orecchio=None):
    """the drawn face keeps the normals of the first preview (Nd, weight w_viso: the approved look of the eyes);
    the ears their own; skull, nape, jaw and neck the smooth ones. orecchio: the modelled ears' flag (1 on the ear),
    if there is one: the ear and a few rings of skin around its root keep their own normals (the smoothed copy of
    the skin squashes the thin flap, and its normals around the root would come from that)"""
    Nr = media(A, normali(Q, T), 1)
    Ns = morbide(Q, T, A)
    if orecchio is None: orecchio = ss(0.20, 0.50, spiega.orecchio(Q))
    else:
        deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1); o = np.clip(orecchio, 0, 1).astype(float)
        for _ in range(4): o = np.maximum(o, 0.8 * (A @ o) / deg)
        orecchio = ss(0.05, 0.5, o)
    N = Ns + (Nd - Ns) * w_viso[:, None]
    N = N + (Nr - N) * orecchio[:, None]
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-15), Ns

# the jaw's shadow, as on his sheet: under the jaw a near-black band hugging the jaw line (thick under the chin, thin
# toward the ears) with a thin brown fringe below it, then the lit neck; in profile the underside of the jaw is the
# black wedge. Two parts, both decided per pixel in the shader so every edge is one clean curve:
#   - the shadow the jaw throws on the neck from a light in front, 25 degrees above (on his front view the band is
#     about 11 mm black + 5 mm brown under the chin: the chin stands 4 cm in front of the throat);
#   - the underside of the jaw itself (the skin that faces down) black.
ALFA = 30.0
# the neck as an upright elliptic cylinder (measured on the skin between y 1.49 and 1.52): what stands more than a few
# mm in front of it (chin, jaw, face) throws the shadow, the neck receives it
COLLO_Z0, COLLO_PEND, COLLO_A, COLLO_B = 0.0375, 0.05, 0.044, 0.047

def luce_ombra(alfa=ALFA):
    a = np.radians(alfa); return np.array([0.0, np.sin(a), np.cos(a)])

def _rasterizza(Pa, T, Pd, W, H, o, h):
    """depth toward the light of the nearest surface on a W x H grid (origin o, cell h) of the light's plane"""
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
        sub = prof[y0:y1 + 1, x0:x1 + 1]; sub[m] = np.maximum(sub[m], z[m])
    return prof

def k_collo(P):
    """1 on the neck cylinder, more outside it"""
    cz = COLLO_Z0 + COLLO_PEND * (P[:, 1] - 1.50)
    return np.sqrt((P[:, 0] / COLLO_A) ** 2 + ((P[:, 2] - cz) / COLLO_B) ** 2)

def ombra_mascella(Q, T, parte, A, Ns, P0, alfa=ALFA, h=0.0003, margine=0.006, bias_mm=8.0, sigma_mm=1.0, anelli_t=6):
    """the map of what throws the shadow (seen from the light) and the per-vertex data for the shader:
      mappa: R = mm inside the shadow seen from the light (0.5 = edge, +-20 mm); e, u, L: the light's axes; o, s: grid
      rec:   mm the skin lies behind what throws the shadow (> 0: it can receive it: the neck, the underside of the jaw)
      tn:    the skin's normal, a little smoothed (the underside of the jaw: where it faces down more than out)
      zona:  > 0 where the black may go (never on the drawn face nor on the ears)"""
    import scipy.ndimage as ndi
    L = luce_ombra(alfa); u = np.cross([1.0, 0, 0], L); u /= np.linalg.norm(u); e = np.cross(L, u)
    Pa = np.stack([Q @ e, Q @ u], 1); Pd = Q @ L
    Tv = T[(Q[T][:, :, 1].min(1) > 1.43) & (np.abs(Q[T][:, :, 0]).max(1) < 0.13)]; vis = np.unique(Tv)
    o = Pa[vis].min(0) - 0.01; W, H = (np.ceil((Pa[vis].max(0) - o + 0.01) / h)).astype(int)
    D1 = _rasterizza(Pa, Tv, Pd, W, H, o, h)
    # the neck's front along each light ray (closed form: the ray stays at x = gx)
    gx, gy = np.meshgrid(o[0] + (np.arange(W) + 0.5) * h, o[1] + (np.arange(H) + 0.5) * h)
    s_, c_ = L[1], L[2]
    A0 = gy * (u[2] - COLLO_PEND * u[1]) - COLLO_Z0 + 1.5 * COLLO_PEND
    B0 = c_ - COLLO_PEND * s_
    q = 1 - (gx / COLLO_A) ** 2; dentro = q > 0
    tf = np.where(dentro, (COLLO_B * np.sqrt(np.maximum(q, 0)) - A0) / B0, -np.inf)
    C = np.isfinite(D1) & (~dentro | (D1 > tf + margine))
    C = ndi.binary_opening(ndi.binary_closing(C, iterations=3), iterations=2)
    sd = (ndi.distance_transform_edt(C) - ndi.distance_transform_edt(~C)) * h * 1000                # mm
    sd = ndi.gaussian_filter(sd, sigma_mm / (h * 1000))
    rgba = np.zeros((H, W, 4), np.uint8)
    rgba[..., 0] = np.clip(np.round((sd / 40.0 + 0.5) * 255), 0, 255); rgba[..., 3] = 255
    # depth of what throws the shadow, carried past its edge (nearest pixel), so a neck vertex just outside the
    # shadow still knows it lies behind the jaw: the edge then comes only from the map, per pixel
    iy, ix = ndi.distance_transform_edt(~C, return_distances=False, return_indices=True)
    Dext = np.where(C, D1, D1[iy, ix]); Dext = np.where(np.isfinite(Dext), Dext, Pd.min() - 0.05)
    vx = np.clip((Pa[:, 0] - o[0]) / h - 0.5, 0, W - 1); vy = np.clip((Pa[:, 1] - o[1]) / h - 0.5, 0, H - 1)
    Dv = ndi.map_coordinates(Dext, [vy, vx], order=1)
    rec = (Dv - Pd) * 1000.0 - bias_mm
    viso = np.maximum((1.553 - P0[:, 1]) * 1000.0, (0.10 - P0[:, 2]) * 1000.0)       # out of the face's front
    viso = np.where(spiega.viso_disegnato(P0, parte), np.minimum(viso, -1.0), viso)
    zona = np.minimum(viso, (0.30 - spiega.orecchio(Q)) * 60.0)
    par = dict(e=e.tolist(), u=u.tolist(), L=L.tolist(), o=o.tolist(), s=[1 / (W * h), 1 / (H * h)], W=int(W), H=int(H),
               collo=[COLLO_Z0, COLLO_PEND])
    tn = media(A, normali(Q, T), anelli_t)
    return rgba, par, dict(rec=np.clip(rec, -20, 40), tn=tn, zona=np.clip(zona, -20, 40))

def nz_originale(P0, T, A):
    """how much the original skin faced the front: the drawn face fades where its projection would stretch"""
    return media(A, normali(P0, T), 2)[:, 2]

# ---- the V jaw (mascella.py): what throws the shadow is the head above the jaw's edge and the jaw's underside
# (sv <= ~1 mm: sv = mm under the edge's V, measured straight down); what receives it is the neck under the edge.
# The black of the underside and the lit lower face are then decided by sv per pixel in the shader.
def ombra_v(Q, T, parte, A, P0, sv, alfa=ALFA, h=0.0003, bias_mm=1.5, sigma_mm=0.8, anelli_t=2, orecchio=None):
    import scipy.ndimage as ndi
    L = luce_ombra(alfa); u = np.cross([1.0, 0, 0], L); u /= np.linalg.norm(u); e = np.cross(L, u)
    Pa = np.stack([Q @ e, Q @ u], 1); Pd = Q @ L
    getta = (sv <= 1.0) & (Q[:, 1] > 1.47) & (Q[:, 1] < 1.66) & (np.abs(Q[:, 0]) < 0.075) & (Q[:, 2] > -0.01)
    Tj = T[getta[T].all(1)]
    Tr = T[(Q[T][:, :, 1].min(1) > 1.43) & (np.abs(Q[T][:, :, 0]).max(1) < 0.13)]
    vis = np.unique(np.r_[Tj.ravel(), Tr.ravel()])
    o = Pa[vis].min(0) - 0.01; W, H = (np.ceil((Pa[vis].max(0) - o + 0.01) / h)).astype(int)
    D1 = _rasterizza(Pa, Tj, Pd, W, H, o, h)
    C = np.isfinite(D1)
    C = ndi.binary_opening(ndi.binary_closing(C, iterations=2), iterations=1)
    sd = (ndi.distance_transform_edt(C) - ndi.distance_transform_edt(~C)) * h * 1000
    sd = ndi.gaussian_filter(sd, sigma_mm / (h * 1000))
    rgba = np.zeros((H, W, 4), np.uint8)
    rgba[..., 0] = np.clip(np.round((sd / 40.0 + 0.5) * 255), 0, 255); rgba[..., 3] = 255
    iy, ix = ndi.distance_transform_edt(~C, return_distances=False, return_indices=True)
    Dext = np.where(C, D1, D1[iy, ix]); Dext = np.where(np.isfinite(Dext), Dext, Pd.min() - 0.05)
    vx = np.clip((Pa[:, 0] - o[0]) / h - 0.5, 0, W - 1); vy = np.clip((Pa[:, 1] - o[1]) / h - 0.5, 0, H - 1)
    Dv = ndi.map_coordinates(Dext, [vy, vx], order=1)
    rec = (Dv - Pd) * 1000.0 - bias_mm
    viso = np.where(spiega.viso_disegnato(P0, parte), -1.0, 40.0)
    # (no jaw shadow on the ear: the modelled ears by their flag, the old ones by a blob around them)
    zona = np.minimum(viso, (0.30 - spiega.orecchio(Q)) * 60.0 if orecchio is None else (0.5 - orecchio) * 60.0)
    import mascella
    par = dict(e=e.tolist(), u=u.tolist(), L=L.tolist(), o=o.tolist(), s=[1 / (W * h), 1 / (H * h)], W=int(W), H=int(H),
               collo=[mascella.COLLO_ZC, 0.0])
    tn = media(A, normali(Q, T), anelli_t)
    return rgba, par, dict(rec=np.clip(rec, -20, 40), tn=tn, zona=np.clip(zona, -20, 40), sv=np.clip(sv, -20, 40))
