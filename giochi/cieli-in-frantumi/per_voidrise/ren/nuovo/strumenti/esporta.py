# esporta.py: the pieces of the new Ren written for the three.js viewer (web/modello.json): the skin (head + body,
# with the face texture projected from the front), the hair (decimated), later the clothes.
import numpy as np, json, os, sys
import fast_simplification
import decal

HERE = os.path.dirname(os.path.abspath(__file__))

def normali(P, T):
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P)
    for i in range(3): np.add.at(N, T[:, i], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

def uv_faccia(P, parte, N):
    """front projection of the face texture on the head; everything else on a skin texel"""
    u = (P[:, 0] + decal.X0) / (2 * decal.X0); v = (P[:, 1] - decal.Y0) / (decal.Y1 - decal.Y0)
    UV = np.stack([np.clip(u, 0.002, 0.998), np.clip(v, 0.002, 0.998)], 1)
    fronte = (parte == 1) & (P[:, 2] > 0.05)
    UV[~fronte] = [0.004, 0.004]
    return UV

def normali_viso(P, T, parte):
    """the face shaded like a drawing: the head's normals taken from an ellipsoid around it (no blotches from the
    cheekbones, nose and lips; the drawn nose and mouth do that), blended back to the real normals on the neck and
    the ears"""
    N = normali(P, T)
    Ce = np.array([0.0, 1.622, 0.078]); R = np.array([0.074, 0.098, 0.088])
    Ne = (P - Ce) / R ** 2; Ne /= np.linalg.norm(Ne, axis=1, keepdims=True)
    def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
    w = ss(1.545, 1.585, P[:, 1]) * (parte == 1) * (1 - ss(0.060, 0.074, np.abs(P[:, 0])) * (1 - ss(0.10, 0.13, P[:, 2])))
    Nb = N * (1 - w[:, None]) + Ne * w[:, None]
    l = np.linalg.norm(Nb, axis=1, keepdims=True); ok = l[:, 0] > 1e-6
    Nb[ok] /= l[ok]; Nb[~ok] = (0, 1, 0)            # unused vertices (no faces) get any unit normal: no NaN in the JSON
    return Nb

def semplifica(V, F, tris):
    Vd, Fd = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int32), target_count=tris)
    return Vd.astype(np.float64), Fd.astype(np.int64)

def pezzo(P, T, **extra):
    d = dict(p=np.round(P.ravel(), 5).tolist(), i=T.ravel().astype(int).tolist())
    for k, v in extra.items(): d[k] = np.round(np.asarray(v).ravel(), 5).tolist()
    return d

def morbido(V, file):
    """normals from the blurred hair field (clean shading like a drawing) and a hollow term for the gaps"""
    from scipy.ndimage import map_coordinates
    d = np.load(os.path.join(HERE, file)); pb, o, h = d['phi'], d['o'], float(d['h'])
    g = np.gradient(pb, h); idx = ((V - o) / h).T
    N = np.stack([map_coordinates(gk, idx, order=1, mode='nearest') for gk in g], -1)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    val = map_coordinates(pb, idx, order=1, mode='nearest')
    return N, val

def esporta_dipinti(capelli='capelli10_mc.npz', phi_file='capelli10_phi.npy', out='web/modello.json', tris_capelli=40000):
    """the carved hair, painted with the drawings (dipingi.py): per-vertex UVs into four textures and their weights"""
    import dipingi, griglia4
    s = np.load(os.path.join(HERE, 'pelle.npz')); P, T, parte = s['P'], s['T'], s['parte']
    N = normali(P, T); UV = uv_faccia(P, parte, N)
    h = np.load(os.path.join(HERE, capelli)); V, F = semplifica(h['V'], h['F'], tris_capelli)
    phi_c, assi = griglia4.griglia_fine(); phi = np.load(os.path.join(HERE, phi_file))
    # soft normals for the light (the shape of the whole hair, not of every bump)
    import scipy.ndimage as ndi
    from scipy.ndimage import map_coordinates
    hh = assi[0][1] - assi[0][0]; pb = ndi.gaussian_filter(np.clip(phi, -0.03, 0.03), 0.010 / hh)
    g = np.gradient(pb, hh); o = np.array([a[0] for a in assi]); idx = ((V - o) / hh).T
    Ns = np.stack([map_coordinates(gk, idx, order=1, mode='nearest') for gk in g], -1)
    Ns /= np.maximum(np.linalg.norm(Ns, axis=1, keepdims=True), 1e-9)
    Nt = normali(V, F); Nl = Ns * 0.75 + Nt * 0.25; Nl /= np.linalg.norm(Nl, axis=1, keepdims=True)
    tex = dipingi.tessiture(os.path.join(HERE, 'web'))
    uv, Sw = dipingi.pesi_vista(V, Ns, assi, phi, phi_c, tex)
    cap = pezzo(V, F, n=Nl, uvF=uv['F'], uvB=uv['B'], uvP=uv['P'], pesi=Sw)
    cap['dipinto'] = 2
    M = dict(pelle=pezzo(P, T, uv=UV, n=normali_viso(P, T, parte)), capelli=cap)
    with open(os.path.join(HERE, out), 'w') as f: json.dump(M, f)
    print('skin', len(P), len(T), 'hair', len(V), len(F))

def esporta(capelli='capelli3_mc.npz', out='web/modello.json', tris_capelli=40000, morb=None):
    s = np.load(os.path.join(HERE, 'pelle.npz')); P, T, parte = s['P'], s['T'], s['parte']
    N = normali(P, T); UV = uv_faccia(P, parte, N)
    h = np.load(os.path.join(HERE, capelli)); V, F = semplifica(h['V'], h['F'], tris_capelli)
    if morb:
        Nh, val = morbido(V, morb)
        # true normals mixed in a little so the locks still turn; hollows darkened towards the shadow colour
        Nt = normali(V, F); Nh = Nh * 0.8 + Nt * 0.2; Nh /= np.linalg.norm(Nh, axis=1, keepdims=True)
        cav = np.clip(-val / 0.006, 0, 1) ** 0.8
        base = np.array([0x4e, 0x3b, 0x47]) / 255.0; buio = np.array([0x2c, 0x22, 0x28]) / 255.0
        col = base[None] * (1 - cav[:, None]) + buio[None] * cav[:, None]
        cap = pezzo(V, F, n=Nh, c=col / base[None])      # vertex colours multiply the material colour
    else:
        cap = pezzo(V, F)
    M = dict(pelle=pezzo(P, T, uv=UV, n=normali_viso(P, T, parte)), capelli=cap)
    with open(os.path.join(HERE, out), 'w') as f: json.dump(M, f)
    print('skin', len(P), len(T), 'hair', len(V), len(F))

if __name__ == '__main__':
    a = sys.argv[1:]
    if a and a[0] == 'dipinti': esporta_dipinti(); sys.exit()
    esporta(a[0] if a else 'capelli3_mc.npz', morb=a[1] if len(a) > 1 else None)
