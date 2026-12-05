# cranio.py: Ren's skull made "normal" (Denis, 5/12: «fallo normale»).
# The shape of a normal skull comes from the MakeHuman base mesh (CC0), scaled so that its eyes and chin match
# Ren's (eye-to-chin 94 mm) and its brow sits on Ren's brow. Only the skull moves: the top, the forehead above the
# brows, the sides above the ears and the back of the head, along rays from a point inside the head. The drawn
# face, the ears, the jaw and the neck stay where they are (their weight is 0) and the edge between the two is soft.
#   python3 cranio.py [in=pelle_e2.npz] [out=pelle_f.npz]
import os, sys, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
MH_OBJ = os.environ.get('MH_OBJ', os.path.join(HERE, '..', 'mh', 'anny_x', 'anny', 'data', 'mpfb2', '3dobjs', 'base.obj'))

def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# how MakeHuman (decimetres) lands on Ren (metres): eyes on eyes, chin on chin, brow on brow
MH_OCCHI_Y, MH_MENTO_Y, MH_GLABELLA_Z = 7.284, 6.19, 1.517
REN_OCCHI_Y, REN_MENTO_Y, REN_GLABELLA_Z = 1.616, 1.522, 0.1305
C = np.array([0.0, 1.625, 0.040])          # rays start here, inside Ren's skull

def mh_testa():
    """MakeHuman's head skin (body group, no eyes, teeth or helpers) in Ren's space, without the ears"""
    V, F, g = [], [], None
    for line in open(MH_OBJ):
        if line.startswith('v '): V.append([float(t) for t in line.split()[1:4]])
        elif line.startswith('g ') or line.startswith('o '): g = line.split(None, 1)[1].strip()
        elif line.startswith('f ') and g == 'body':
            idx = [int(t.split('/')[0]) - 1 for t in line.split()[1:]]
            F += [[idx[0], idx[k], idx[k + 1]] for k in range(1, len(idx) - 1)]
    V = np.array(V); T = np.array(F)
    s = (REN_OCCHI_Y - REN_MENTO_Y) / (MH_OCCHI_Y - MH_MENTO_Y)
    Vr = np.c_[V[:, 0] * s, (V[:, 1] - MH_OCCHI_Y) * s + REN_OCCHI_Y, (V[:, 2] - MH_GLABELLA_Z) * s + REN_GLABELLA_Z]
    c = Vr[T].mean(1)
    tieni = c[:, 1] > 1.50
    orecchio = (np.abs(Vr[T][:, :, 0]).max(1) > 0.0655) & (c[:, 1] > 1.55) & (c[:, 1] < 1.66)
    return Vr, T[tieni & ~orecchio]

def mappa_raggi(V, T, passo=2.0, n=7):
    """outermost distance from C for each direction (azimuth around y, elevation), on a grid of `passo` degrees"""
    A, B, Cc = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    pts = []
    for i in range(n + 1):
        for j in range(n + 1 - i):
            a, b = i / n, j / n; pts.append(A + (B - A) * a + (Cc - A) * b)
    Pt = np.concatenate(pts) - C
    r = np.linalg.norm(Pt, axis=1)
    th = np.degrees(np.arctan2(Pt[:, 0], Pt[:, 2])); ph = np.degrees(np.arcsin(np.clip(Pt[:, 1] / r, -1, 1)))
    nt, nf = int(360 / passo), int(180 / passo) + 1
    it = ((th + 180) / passo).astype(int) % nt; jf = np.clip(np.round((ph + 90) / passo).astype(int), 0, nf - 1)
    R2 = np.full(nf * nt, -1.0); np.maximum.at(R2, jf * nt + it, r); R = R2.reshape(nf, nt); R[R < 0] = np.nan
    # holes (the ears that were cut away, sparse cells) filled from the neighbours, then a light blur
    for _ in range(200):
        vuoti = np.isnan(R)
        if not vuoti.any(): break
        P = np.pad(R, ((1, 1), (0, 0)), mode='edge')
        vic = np.stack([np.roll(P, 1, 1)[1:-1], np.roll(P, -1, 1)[1:-1], P[:-2], P[2:]])
        m = np.nanmean(np.where(np.isnan(vic), np.nan, vic), 0)
        R[vuoti] = m[vuoti]
    for _ in range(2):
        P = np.pad(R, ((1, 1), (0, 0)), mode='edge')
        R = (2 * R + np.roll(P, 1, 1)[1:-1] + np.roll(P, -1, 1)[1:-1] + P[:-2] + P[2:]) / 6
    return R, passo

def leggi(R, passo, Q):
    """bilinear lookup of the outer radius in the direction of each point (rows: elevation, columns: azimuth)"""
    D = Q - C; r = np.linalg.norm(D, axis=1)
    th = np.degrees(np.arctan2(D[:, 0], D[:, 2])); ph = np.degrees(np.arcsin(np.clip(D[:, 1] / np.maximum(r, 1e-9), -1, 1)))
    nf, nt = R.shape
    x = (th + 180) / passo; y = np.clip((ph + 90) / passo, 0, nf - 1 - 1e-6)
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fx = x - x0; fy = y - y0
    x0 %= nt; x1 = (x0 + 1) % nt; y1 = np.minimum(y0 + 1, nf - 1)
    v = (R[y0, x0] * (1 - fx) + R[y0, x1] * fx) * (1 - fy) + (R[y1, x0] * (1 - fx) + R[y1, x1] * fx) * fy
    return v, r, D / np.maximum(r, 1e-9)[:, None]

def peso_cranio(P, parte):
    """1 on the skull, 0 on the drawn face, the jaw and the neck"""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    viso = (1 - ss(1.638, 1.672, y)) * ss(0.030, 0.072, z)
    # the jaw's back edge (the ramus, in front of the ear) stays where mascella.py put it
    orecchio = ss(0.030, 0.042, z) * (1 - ss(1.590, 1.615, y))
    # behind the ears the normal skull reaches down to where Ren's neck and the normal neck have the same depth
    # (y 1.53): stopping at the jaw's height there left the old bulge under the new occiput, an S at the nape
    dietro = 1 - ss(-0.010, 0.006, z)
    collo = ss(1.548, 1.585, y) * (1 - dietro) + ss(1.528, 1.552, y) * dietro
    return (1 - viso) * (1 - orecchio) * collo * (parte == 1)

def adiacenza(T, n):
    import scipy.sparse as sp
    I = np.r_[T[:, 0], T[:, 1], T[:, 2], T[:, 1], T[:, 2], T[:, 0]]; J = np.r_[T[:, 1], T[:, 2], T[:, 0], T[:, 0], T[:, 1], T[:, 2]]
    A = sp.csr_matrix((np.ones(len(I)), (I, J)), shape=(n, n)); A.data[:] = 1.0
    return A, np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]

FASCIA = (0.010, 1.597, 0.040, 0.060)       # around the ear's place, seen from the side: centre z, y, half axes

def fascia_orecchio(P, parte):
    zc, yc, az, ay = FASCIA
    e = ((P[:, 2] - zc) / az) ** 2 + ((P[:, 1] - yc) / ay) ** 2
    return (parte == 1) & (np.abs(P[:, 0]) > 0.030) & (e < 1.0)

def campo_liscio(d, P, T, U, giri=1):
    """the scalar field d re-made inside U as the smoothest one (bi-Laplacian, cotangent weights) that meets the
    values around it"""
    from orecchio_via import laplaciano_cot
    import scipy.sparse as sp, scipy.sparse.linalg as spla
    C, M = laplaciano_cot(P, T); K = (C @ sp.diags(1.0 / M) @ C).tocsr()
    I = np.where(U)[0]; F = np.where(~U)[0]; d = d.copy()
    d[I] = spla.spsolve(K[I][:, I].tocsc(), -(K[I][:, F] @ d[F]))
    return d

def cranio(P, T, parte, verbose=True):
    Vm, Tm = mh_testa()
    R, passo = mappa_raggi(Vm, Tm)
    w = peso_cranio(P, parte)
    rt, r, u = leggi(R, passo, P)
    d = (rt - r) * w
    U = fascia_orecchio(P, parte) & (w > 0.02)
    d = campo_liscio(d, P, T, U)
    Q = P + u * d[:, None]
    # a few rounds of smoothing where the skull moved, so the soft edge leaves no step
    A, deg = adiacenza(T, len(P)); ws = (np.minimum(1.0, 4 * w) * (parte == 1))[:, None]
    for _ in range(12):
        for lam in (0.45, -0.47): Q = Q + lam * ws * ((A @ Q) / deg - Q)
    if verbose:
        d = np.linalg.norm(Q - P, axis=1)
        print(f'moved: max {d.max()*1000:.1f} mm, mean on the skull {d[w > 0.5].mean()*1000:.1f} mm, '
              f'top {P[:, 1].max():.4f} -> {Q[:, 1].max():.4f}, back {P[parte == 1, 2].min():.4f} -> {Q[parte == 1, 2].min():.4f}')
    return Q, w

if __name__ == '__main__':
    src = sys.argv[1] if len(sys.argv) > 1 else 'pelle_e2.npz'; dst = sys.argv[2] if len(sys.argv) > 2 else 'pelle_f.npz'
    d = np.load(os.path.join(HERE, src)); P, T, parte, P0 = d['P'], d['T'], d['parte'], d['P0']
    Q, w = cranio(P, T, parte)
    np.savez(os.path.join(HERE, dst), P=Q, T=T, parte=parte, P0=P0)
    print('saved', dst)
