# rifai.py: a part of a mesh rebuilt as one clean closed surface through a signed distance field (SDF):
# dense samples of the triangles -> distance on a grid; inside/outside by flooding the outside;
# optional closing (fills sockets, slits and creases narrower than r) in a masked region; marching cubes.
import numpy as np, scipy.ndimage as ndi
from scipy.spatial import cKDTree
from skimage import measure

def campiona(P, T, passo):
    """regular barycentric samples on every triangle, spacing about 'passo'"""
    A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    L = np.maximum.reduce([np.linalg.norm(B - A, axis=1), np.linalg.norm(C - B, axis=1), np.linalg.norm(A - C, axis=1)])
    K = np.maximum(1, np.ceil(L / passo)).astype(int); out = [P[np.unique(T)]]   # only the vertices of these triangles (not helpers)
    for k in np.unique(K):
        sel = np.where(K == k)[0]; ij = np.array([(i, j) for i in range(k + 1) for j in range(k + 1 - i)], float) / k
        u, v = ij[:, 0], ij[:, 1]; w = 1 - u - v
        pts = A[sel, None] * w[None, :, None] + B[sel, None] * u[None, :, None] + C[sel, None] * v[None, :, None]
        out.append(pts.reshape(-1, 3))
    return np.vstack(out)

def griglia(box, h):
    (x0, y0, z0), (x1, y1, z1) = box
    return [np.arange(a, b + h * 0.5, h) for a, b in ((x0, x1), (y0, y1), (z0, z1))]

def sdf(P, T, box, h, aperto=('y0',), banda=0.03):
    """signed distance on the grid of box (positive outside). 'aperto': box faces where the body leaves the box
    (its inside touches them), so they do not count as outside when flooding."""
    xs, ys, zs = griglia(box, h); lo = np.array([xs[0], ys[0], zs[0]]) - banda; hi = np.array([xs[-1], ys[-1], zs[-1]]) + banda
    c = (P[T].min(1) < hi).all(1) & (P[T].max(1) > lo).all(1); pts = campiona(P, T[c], h * 0.35)
    tree = cKDTree(pts); G = np.stack(np.meshgrid(xs, ys, zs, indexing='ij'), -1).reshape(-1, 3)
    d, _ = tree.query(G, distance_upper_bound=banda, workers=-1); d[np.isinf(d)] = banda; d = d.reshape(len(xs), len(ys), len(zs))
    guscio = d < h * 0.8; lab, n = ndi.label(~guscio)
    facce = {'x0': lab[0], 'x1': lab[-1], 'y0': lab[:, 0], 'y1': lab[:, -1], 'z0': lab[:, :, 0], 'z1': lab[:, :, -1]}
    fuori_lab = set()
    for k, f in facce.items():
        if k not in aperto: fuori_lab |= set(np.unique(f).tolist())
    fuori_lab.discard(0)
    fuori = np.isin(lab, list(fuori_lab))
    dentro = ~fuori & ~guscio
    # the shell voxels: inside if most of their face-neighbours are inside
    s = ndi.uniform_filter(dentro.astype(float), 3) > ndi.uniform_filter(fuori.astype(float), 3)
    segno = np.where(fuori, 1.0, np.where(dentro, -1.0, np.where(s, -1.0, 1.0)))
    return d * segno, (xs, ys, zs)

def chiusura(phi, h, r, maschera=None):
    """closing by a ball of radius r (fills concavities narrower than 2r); maschera (0..1) blends it in"""
    fuori_dil = phi > r
    dist = ndi.distance_transform_edt(~fuori_dil) * h          # inside the dilated shape: distance to its outside
    dentro_c = dist > r
    phc = ndi.distance_transform_edt(~dentro_c) * h - ndi.distance_transform_edt(dentro_c) * h
    phc = ndi.gaussian_filter(phc, 0.8)
    phc = np.minimum(phc, phi)                                  # closing never removes material
    if maschera is None: return phc
    return maschera * phc + (1 - maschera) * phi

def superficie(phi, assi, h):
    xs, ys, zs = assi
    V, F, N, _ = measure.marching_cubes(phi, 0.0, spacing=(h, h, h), gradient_direction='ascent')
    V = V + np.array([xs[0], ys[0], zs[0]])
    # outward winding: signed volume positive
    vol = np.einsum('ij,ij->i', V[F[:, 0]], np.cross(V[F[:, 1]], V[F[:, 2]])).sum() / 6
    if vol < 0: F = F[:, ::-1]
    return V, F.astype(np.int64)
