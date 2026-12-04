# calva.py: Ren's head without hair, for the viewer: the reshaped skin (pelle_b.npz, or another file) with the face
# texture laid exactly as in the first preview (its UVs and the drawn-face normals come from the ORIGINAL positions,
# so from the front the eyes, brows, nose and mouth are the approved ones, pixel for pixel), the neck smoothed like
# in the first preview, packed as base64 buffers for three.js.
import os, sys, json, base64, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
import esporta
import spiega, luce

def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()

def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def adiacenza(T, n):
    import scipy.sparse as sp
    I = np.r_[T[:, 0], T[:, 1], T[:, 2], T[:, 1], T[:, 2], T[:, 0]]; J = np.r_[T[:, 1], T[:, 2], T[:, 0], T[:, 0], T[:, 1], T[:, 2]]
    A = sp.csr_matrix((np.ones(len(I)), (I, J)), shape=(n, n)); A.data[:] = 1.0
    return A, np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]

def peso_viso(P0, parte):
    return ss(1.545, 1.585, P0[:, 1]) * (parte == 1) * (1 - ss(0.060, 0.074, np.abs(P0[:, 0])) * (1 - ss(0.10, 0.13, P0[:, 2])))

def normali_disegno(P0, P1, T, parte):
    """the drawn-face normals of the first preview (ellipsoid field on the original face), the real ones of the new
    surface on the neck, ears and back of the head"""
    N1 = esporta.normali(P1, T)
    Ce = np.array([0.0, 1.622, 0.078]); R = np.array([0.074, 0.098, 0.088])
    Ne = (P0 - Ce) / R ** 2; Ne /= np.linalg.norm(Ne, axis=1, keepdims=True)
    w = peso_viso(P0, parte)
    N = N1 * (1 - w[:, None]) + Ne * w[:, None]
    l = np.linalg.norm(N, axis=1, keepdims=True); ok = l[:, 0] > 1e-6; N[ok] /= l[ok]; N[~ok] = (0, 1, 0)
    return N

def collo_liscio(P, T, N0, y0=1.545, y1=1.578, giri=60, giri_n=10):
    """as in the first preview: below the jaw the surface and its normals smoothed (one clean shadow edge)"""
    A, deg = adiacenza(T, len(P))
    w = (1 - ss(y0, y1, P[:, 1]))[:, None]; Q = P.copy()
    for _ in range(giri):
        for lam in (0.5, -0.53): Q = Q + lam * w * ((A @ Q) / deg - Q)
    Ns = esporta.normali(Q, T)
    for _ in range(giri_n):
        Mn = A @ Ns + Ns; Ns = Mn / np.maximum(np.linalg.norm(Mn, axis=1, keepdims=True), 1e-12)
    N = N0 * (1 - w) + Ns * w; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    return Q, N

def pacchetto(P, T, N, UV, ycut=1.43, P0=None, parte=None, extra=None):
    """the face texture is laid per pixel in the shader from the ORIGINAL position (p0) and the head flag: with
    per-vertex UVs the triangles on the edge of the face stretched the whole texture across the skull (a dark seam
    over the ear, already in the first preview, hidden by the hair)"""
    T = T[P[T][:, :, 1].min(1) > ycut] if ycut is not None else T
    used = np.unique(T); remap = np.full(len(P), -1); remap[used] = np.arange(len(used)); T = remap[T]
    o = dict(n_v=int(len(used)), n_i=int(T.size), p=b64(P[used].astype(np.float32)),
             i=b64(T.astype(np.uint16 if len(used) < 65536 else np.uint32)), i32=bool(len(used) >= 65536),
             n=b64(np.round(N[used] * 32767).astype(np.int16)), uv=b64(UV[used].astype(np.float32)))
    if P0 is not None: o['p0'] = b64(P0[used].astype(np.float32))
    if parte is not None: o['parte'] = b64(parte[used].astype(np.float32))
    for k, v in (extra or {}).items(): o[k] = b64(v[used].astype(np.float32))
    return o

def calva(file_b='pelle_b.npz', out=None, ycut=1.43, verbose=True):
    s0 = np.load(os.path.join(HERE, '..', 'pelle.npz')); P0, T, parte = s0['P'], s0['T'], s0['parte']
    s1 = np.load(os.path.join(HERE, file_b)); P1 = s1['P']
    # one winding and no folds (specks at the base of the neck and under the jaw); a vertex that slid along the skin
    # takes its original position along (P0 + the same slide): the face drawing and its normals stay where they were
    Q1, T, _ = spiega.pulisci(P1, T, P0, parte, verbose=verbose)
    P0 = P0 + (Q1 - P1); P1 = Q1
    UV = esporta.uv_faccia(P0, parte, None)
    N = normali_disegno(P0, P1, T, parte)
    Q, N = collo_liscio(P1, T, N)
    Mf = spiega.vicine_facce(T); f = spiega.pieghe(Q, T, Mf)
    if len(f):                                                   # the neck smoothing folded something again
        Q2, _ = spiega.spiana(Q, T, spiega.viso_disegnato(P0, parte), verbose=verbose)
        moved = np.linalg.norm(Q2 - Q, axis=1) > 1e-7
        Nn = esporta.normali(Q2, T); N[moved] = Nn[moved]; Q = Q2
    # shading like his drawings (luce.py): flat lit face, the jaw's shadow on the neck, clean edges elsewhere
    A = spiega.adiacenza(T, len(Q))
    N, Ns = luce.normali_anime(P0, Q, T, parte, A, N, peso_viso(P0, parte))
    rgba, par, att, lim, dietro = luce.ombra_mascella(Q, T, parte, A, Ns, P0)
    extra = dict(att=att, lim=lim, dietro=dietro, nz0=luce.nz_originale(P0, T, A))
    M = dict(pelle=pacchetto(Q, T, N, UV, ycut, P0=P0, parte=parte, extra=extra))
    import io
    from PIL import Image
    buf = io.BytesIO(); Image.fromarray(rgba, 'RGBA').save(buf, 'PNG', optimize=True)
    M['ombra'] = dict(par, png='data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode())
    if out:
        json.dump(M, open(out, 'w'), separators=(',', ':'))
    return M

if __name__ == '__main__':
    a = sys.argv[1:]
    f = a[0] if a else 'pelle_b.npz'; out = a[1] if len(a) > 1 else os.path.join(HERE, '..', 'anteprima', '_calva.json')
    M = calva(f, out); print(out, M['pelle']['n_v'], 'verts', M['pelle']['n_i'] // 3, 'tris')
