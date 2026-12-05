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

def peso_viso(P0, parte, orecchio=None):
    w = ss(1.545, 1.585, P0[:, 1]) * (parte == 1) * (1 - ss(0.060, 0.074, np.abs(P0[:, 0])) * (1 - ss(0.10, 0.13, P0[:, 2])))
    return w if orecchio is None else w * (1 - np.clip(orecchio, 0, 1))     # a modelled ear has its own normals

def normali_disegno(P0, P1, T, parte, orecchio=None):
    """the drawn-face normals of the first preview (ellipsoid field on the original face), the real ones of the new
    surface on the neck, ears and back of the head"""
    N1 = esporta.normali(P1, T)
    Ce = np.array([0.0, 1.622, 0.078]); R = np.array([0.074, 0.098, 0.088])
    Ne = (P0 - Ce) / R ** 2; Ne /= np.linalg.norm(Ne, axis=1, keepdims=True)
    w = peso_viso(P0, parte, orecchio)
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

def pieghe_viso(Q, T, giri=3, round_max=12, verbose=True):
    """the folds left on the drawn face (spiega.pulisci keeps the drawing's vertices still, so a crease under the
    lower lip stayed: from the front a speck of the neck showed through it): smoothed in place a couple of rings
    around them (Taubin); the drawing follows (P0 takes the same shift), so it does not move"""
    Mf = spiega.vicine_facce(T); A, deg = adiacenza(T, len(Q))
    def trova(Q):
        # the folds, and on the front of the mouth and chin any triangle facing back (a step under the lower lip
        # turned one over without folding it against its neighbours: from the front it was a slit)
        n = spiega.normali_facce(Q, T); c = Q[T].mean(1)
        rovescio = (c[:, 2] > 0.12) & (np.abs(c[:, 0]) < 0.025) & (c[:, 1] > 1.545) & (c[:, 1] < 1.575) & (n[:, 2] < 0.1)
        return np.union1d(spiega.pieghe(Q, T, Mf), np.where(rovescio)[0])
    n0 = len(trova(Q)); Q0 = Q.copy()
    for r in range(round_max):
        f = trova(Q)
        if not len(f): break
        reg = np.zeros(len(Q), bool); reg[np.unique(T[f])] = True
        for _ in range(1 + r // 4): reg = reg | (A @ reg.astype(float) > 0)     # as small as it can be
        w = reg[:, None].astype(float)
        for _ in range(giri):
            for lam in (0.5, -0.53): Q = Q + lam * w * ((A @ Q) / deg - Q)
    if verbose: print('face folds %d -> %d, max shift %.2f mm' % (n0, len(trova(Q)), 1000 * np.linalg.norm(Q - Q0, axis=1).max()))
    return Q

def ellisse_orecchio(P):
    """seen from the side, where the ear is: the ellipse around the rim that stands out of the skull (fitted on the
    mesh: centre z 0.0238 y 1.5967, upright leaning back 5 degrees, half axes 28.5 and 19 mm); 0 at the centre, 1 on
    the ellipse (the viewer's maschOrecchio uses the same one)"""
    d = np.stack([P[:, 2] - 0.0238, P[:, 1] - 1.5967], -1)
    return (d @ np.array([-0.100, 0.995]) / 0.0285) ** 2 + (d @ np.array([0.995, 0.100]) / 0.0190) ** 2

def orecchio_liscio(P, T, giri=25):
    """the inside of the ear smoothed (Taubin: no shrinking), its rim kept: the folds of the original ear are drawn
    on it by the decal (his profile drawing); left as geometry they wrinkled the drawing when seen from 3/4"""
    A, deg = adiacenza(T, len(P))
    e = ellisse_orecchio(P)
    w = (1 - ss(0.35, 0.80, e)) * ss(0.056, 0.060, np.abs(P[:, 0]))
    Q = P.copy(); w = w[:, None]
    for _ in range(giri):
        for lam in (0.5, -0.53): Q = Q + lam * w * ((A @ Q) / deg - Q)
    return Q

def padiglione(Q, T, A, spessore=0.007):
    """1 on the ear's flap, 0 elsewhere, soft over a ring: near the ear, a vertex whose skin has another sheet of
    skin facing the other way just behind it (within `spessore`, along its own normal) is on the flap, which is thin;
    the side of the head behind it is a whole head thick"""
    from scipy.spatial import cKDTree
    N = spiega.normali_vertici(Q, T, A, giri=1)
    reg = np.where(spiega.orecchio(Q) > 0.03)[0]
    tree = cKDTree(Q); w = np.zeros(len(Q))
    for i, vic in zip(reg, tree.query_ball_point(Q[reg], spessore)):
        d = Q[vic] - Q[i]; dn = d @ N[i]
        lat = np.linalg.norm(d - dn[:, None] * N[i], axis=1)
        if np.any((N[vic] @ N[i] < -0.2) & (dn < -0.0005) & (lat < 0.003)): w[i] = 1.0
    deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    for _ in range(2): w = 0.5 * w + 0.5 * (A @ w) / deg            # soft edge where the flap meets the head
    return np.clip(w * 1.6, 0, 1)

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

def calva(file_b='pelle_b.npz', out=None, ycut=1.43, verbose=True, v=False):
    """v: the V jaw of mascella.py (pelle_d): no smoothing under the jaw (it would round the edge off) and the
    jaw's shading from its edge (luce.ombra_v)"""
    s0 = np.load(os.path.join(HERE, '..', 'pelle.npz')); P0, T, parte = s0['P'], s0['T'], s0['parte']
    s1 = np.load(os.path.join(HERE, file_b)); P1 = s1['P']
    if 'P0' in s1.files:                       # a remeshed skin (naso.py) brings its own triangles and originals
        P0, T, parte = s1['P0'], s1['T'], s1['parte']
    # the modelled ears (orecchio_nuovo.py) come with their flag: 1 on the ear, 0 on the rest of the skin
    ofl = s1['orecchio'].astype(float) if 'orecchio' in s1.files else None
    # one winding and no folds (specks at the base of the neck and under the jaw); a vertex that slid along the skin
    # takes its original position along (P0 + the same slide): the face drawing and its normals stay where they were
    Q1, T, _ = spiega.pulisci(P1, T, P0, parte, verbose=verbose)
    if v: Q1 = pieghe_viso(Q1, T, verbose=verbose)
    P0 = P0 + (Q1 - P1); P1 = Q1
    if v and ofl is None: P1 = orecchio_liscio(P1, T)
    UV = esporta.uv_faccia(P0, parte, None)
    N = normali_disegno(P0, P1, T, parte, ofl)
    Q, N = (P1.copy(), N) if v else collo_liscio(P1, T, N)
    Mf = spiega.vicine_facce(T); f = spiega.pieghe(Q, T, Mf)
    if len(f):                                                   # the neck smoothing folded something again
        Q2, _ = spiega.spiana(Q, T, spiega.viso_disegnato(P0, parte), verbose=verbose)
        moved = np.linalg.norm(Q2 - Q, axis=1) > 1e-7
        Nn = esporta.normali(Q2, T); N[moved] = Nn[moved]; Q = Q2
    # shading like his drawings (luce.py): flat lit face, the jaw's shadow on the neck, clean edges elsewhere
    A = spiega.adiacenza(T, len(Q))
    N, Ns = luce.normali_anime(P0, Q, T, parte, A, N, peso_viso(P0, parte, ofl), orecchio=ofl)
    if v:
        import mascella
        sv = (mascella.y_v(np.abs(Q[:, 0])) - Q[:, 1]) * 1000.0
        rgba, par, extra = luce.ombra_v(Q, T, parte, A, P0, sv, orecchio=ofl)
        if ofl is None:
            import orecchio_uv
            extra['ouv'] = orecchio_uv.uv(Q, T)                # where the ear takes his drawing from (side view)
        else:
            # the modelled ear's outline is his drawing's: the drawing lies on it straight from the side
            extra['ouv'] = np.c_[Q[:, 2], Q[:, 1]]; extra['ofl'] = ofl
    else:
        rgba, par, extra = luce.ombra_mascella(Q, T, parte, A, Ns, P0)
    extra['nz0'] = luce.nz_originale(P0, T, A)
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
    M = calva(f, out, v=any(k in f for k in ('pelle_d', 'pelle_e', 'pelle_f', 'pelle_g', 'pelle_h'))); print(out, M['pelle']['n_v'], 'verts', M['pelle']['n_i'] // 3, 'tris')
