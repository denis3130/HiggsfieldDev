# testa.py: Ren's head from the fitted MakeHuman body (its shape matched to his head panels in forma.py), made into
# an anime face: the eye areas and the mouth become calm smooth surfaces (his drawn eyes and mouth go there as paint).
# How: the head is turned into a distance field; the face seen from the front is a height map; inside an ellipse
# around each eye and around the mouth the height map is rebuilt (thin-plate fill from the face around it), the
# field takes it, the pockets left behind (eye sockets, mouth bag) are filled, and one clean surface comes out.
import numpy as np, time, scipy.ndimage as ndi, scipy.sparse as sp, scipy.sparse.linalg as spl
import vista, rifai

BOX = ((-0.11, 1.47, -0.07), (0.11, 1.76, 0.20)); H = 0.0015
ZONE = {  # (centre x, centre y, half-width, half-height, kind)
    'occhio_l': (0.0258, 1.6154, 0.019, 0.013, 'bi'),
    'occhio_r': (-0.0258, 1.6154, 0.019, 0.013, 'bi'),
    'bocca': (0.0, 1.5635, 0.026, 0.0135, 'bi'),
}

def zbuffer(P, T3, assi, h):
    xs, ys, zs = assi
    lo = np.array([xs[0], ys[0]]) - h; hi = np.array([xs[-1], ys[-1]]) + h
    c = (P[T3][:, :, :2].max(1) > lo).all(1) & (P[T3][:, :, :2].min(1) < hi).all(1)
    pts = rifai.campiona(P, T3[c], h * 0.4)
    i = np.round((pts[:, 0] - xs[0]) / h).astype(int); j = np.round((pts[:, 1] - ys[0]) / h).astype(int)
    ok = (i >= 0) & (i < len(xs)) & (j >= 0) & (j < len(ys))
    zb = np.full((len(xs), len(ys)), -np.inf); np.maximum.at(zb, (i[ok], j[ok]), pts[ok, 2])
    return zb

def laplaciano(nx, ny):
    def d1(n):
        D = sp.diags([np.ones(n - 1), -2 * np.ones(n), np.ones(n - 1)], [-1, 0, 1]).tolil(); D[0, 0] = -1; D[-1, -1] = -1; return D.tocsr()
    return (sp.kron(d1(nx), sp.eye(ny)) + sp.kron(sp.eye(nx), d1(ny))).tocsr()

def riempi_mappa(Z, M, tipo='bi'):
    """Z (nx, ny) height map, M the unknown cells: harmonic ('harm') or thin-plate ('bi') fill from the rest"""
    nx, ny = Z.shape; L = laplaciano(nx, ny); A = L @ L if tipo == 'bi' else L
    z = Z.ravel().copy(); z[~np.isfinite(z)] = np.nanmin(z[np.isfinite(z)]); m = M.ravel()
    A = A.tocsr(); x = spl.spsolve(A[m][:, m].tocsc(), -(A[m][:, ~m] @ z[~m]))
    out = z.copy(); out[m] = x; return out.reshape(nx, ny)

def anime(P, T3, box=BOX, h=H, zone=ZONE, verbose=False, liscia=0.7):
    t0 = time.time()
    phi0, assi = rifai.sdf(P, T3, box, h, aperto=('y0', 'x0', 'x1'))
    xs, ys, zs = assi; X, Y = np.meshgrid(xs, ys, indexing='ij')
    zf = zbuffer(P, T3, assi, h); zt = zf.copy(); W = np.zeros_like(zf)
    for k, (cx, cy, ax, ay, tipo) in zone.items():
        rho = np.sqrt(((X - cx) / ax) ** 2 + ((Y - cy) / ay) ** 2)
        zt = riempi_mappa(zt, rho <= 1.0, tipo)
        w = np.clip((1.25 - rho) / 0.25, 0, 1); w = w * w * (3 - 2 * w); W = np.maximum(W, w)
    if verbose: print('height map', round(time.time() - t0, 1))
    gx, gy = np.gradient(zt, h); nrm = np.sqrt(1 + gx ** 2 + gy ** 2)
    Z = zs[None, None, :]; ph = (Z - zt[:, :, None]) / nrm[:, :, None]
    dentro_col = (W[:, :, None] > 0) & (Z > zt[:, :, None] - 0.10)
    phi = np.where(dentro_col, W[:, :, None] * ph + (1 - W[:, :, None]) * phi0, phi0)
    # pockets left inside (eye sockets, mouth bag): any outside region not reaching the open air is filled
    lab, n = ndi.label(phi > 0); aria = set()
    for f in (lab[:, -1], lab[:, :, 0], lab[:, :, -1]): aria |= set(np.unique(f).tolist())
    aria.discard(0); chiuse = (phi > 0) & ~np.isin(lab, list(aria)); phi[chiuse] = -h
    if verbose: print('pockets filled', chiuse.sum(), 'voxels', round(time.time() - t0, 1))
    phi = ndi.gaussian_filter(phi, liscia)
    V, F = rifai.superficie(phi, assi, h)
    if verbose: print('surface', len(V), round(time.time() - t0, 1))
    return V, F, dict(phi0=phi0, phi=phi, assi=assi, zf=zf, zt=zt, W=W)
