# esporta_web.py: the new Ren's head packed for a web page (anteprima/): geometry as base64 buffers in testa.json
# (skin cut at the neck, hair at 16k triangles), the four textures, and his drawings cropped for the comparison.
import numpy as np, json, base64, os, shutil
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'anteprima')
S = '/tmp/claude-0/-home-user-HiggsfieldDev/e05d4f0f-04fb-5faf-93b7-38d83c8f1992/scratchpad'
def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def gira_rovesciati(P, T, N):
    """triangles the decimation folded upside down (seen from outside they face inwards, so they are culled and the
    black outline shows through as a speck): their winding is turned back to agree with the vertex normals"""
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    d = (fn * N[T].mean(1)).sum(1) / np.maximum(np.linalg.norm(fn, axis=1), 1e-12)
    T = T.copy(); r = d < -0.5; T[r] = T[r][:, [0, 2, 1]]
    print('turned back', int(r.sum()), 'folded triangles')
    return T

def pezzo(d, ycut=None, rovesci=False):
    P = np.array(d['p'], np.float32).reshape(-1, 3); T = np.array(d['i'], np.int64).reshape(-1, 3)
    if rovesci: T = gira_rovesciati(P, T, np.array(d['n'], np.float32).reshape(-1, 3))
    if ycut is not None: T = T[P[T][:, :, 1].min(1) > ycut]
    used = np.unique(T); remap = np.full(len(P), -1); remap[used] = np.arange(len(used)); T = remap[T]
    o = dict(n_v=int(len(used)), n_i=int(T.size), p=b64(P[used]), i=b64(T.astype(np.uint16)))
    N = np.array(d['n'], np.float32).reshape(-1, 3)[used]; o['n'] = b64(np.round(N * 32767).astype(np.int16))   # 16 bits: with 8 the toon shadow edge came out jagged
    for k, w in (('uv', 2), ('uvF', 2), ('uvB', 2), ('uvP', 2)):
        if k in d: o[k] = b64(np.array(d[k], np.float32).reshape(-1, w)[used])
    if 'pesi' in d:
        W = np.array(d['pesi'], np.float32).reshape(-1, 4)[used]; m = float(W.max())
        o['pesi'] = b64(np.round(W / m * 65535).astype(np.uint16)); o['pesi_max'] = m
    return o
def collo_liscio(d, y0=1.545, y1=1.578, giri=60, giri_n=10):
    """the neck shaded like a drawing: the surface smoothed and its normals taken from it (the body mesh's muscles
    and small facets made a jagged, sawtooth shadow edge under the jaw; a drawing has one clean edge there), fully
    below y0, blended back to the real ones by y1 (the face above keeps its own normals)"""
    import scipy.sparse as sp
    P = np.array(d['p']).reshape(-1, 3); T = np.array(d['i']).reshape(-1, 3); N0 = np.array(d['n']).reshape(-1, 3)
    I = np.r_[T[:, 0], T[:, 1], T[:, 2], T[:, 1], T[:, 2], T[:, 0]]; J = np.r_[T[:, 1], T[:, 2], T[:, 0], T[:, 0], T[:, 1], T[:, 2]]
    A = sp.csr_matrix((np.ones(len(I)), (I, J)), shape=(len(P), len(P))); A.data[:] = 1.0
    deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]
    t = np.clip((P[:, 1] - y0) / (y1 - y0), 0, 1); w = (1 - t * t * (3 - 2 * t))[:, None]
    Q = P.copy()                                   # Taubin smoothing (no shrinking): shape kept, bumps gone
    for _ in range(giri):
        for lam in (0.5, -0.53):
            Q = Q + lam * w * ((A @ Q) / deg - Q)
    fn = np.cross(Q[T[:, 1]] - Q[T[:, 0]], Q[T[:, 2]] - Q[T[:, 0]]); Ns = np.zeros_like(Q)
    for k in range(3): np.add.at(Ns, T[:, k], fn)
    Ns /= np.maximum(np.linalg.norm(Ns, axis=1, keepdims=True), 1e-12)
    for _ in range(giri_n):
        Mn = A @ Ns + Ns; Ns = Mn / np.maximum(np.linalg.norm(Mn, axis=1, keepdims=True), 1e-12)
    N = N0 * (1 - w) + Ns * w; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    d['n'] = N.ravel().tolist()
    d['p'] = Q.ravel().tolist()      # the smoothed surface itself: its small folds overlapped on screen and broke the edge

M = json.load(open(os.path.join(HERE, 'web', 'modello16k.json')))
collo_liscio(M['pelle'])
T = dict(pelle=pezzo(M['pelle'], ycut=1.43, rovesci=True), capelli=pezzo(M['capelli']))
json.dump(T, open(os.path.join(OUT, 'testa.json'), 'w'), separators=(',', ':'))
shutil.copy(os.path.join(HERE, 'faccia_tex.png'), os.path.join(OUT, 'faccia.png'))
for k, n in (('F', 'davanti'), ('B', 'dietro'), ('P', 'fianco')):
    Image.open(os.path.join(HERE, 'web', 'capelli_%s.png' % k)).convert('RGB').save(os.path.join(OUT, 'capelli_%s.png' % n), optimize=True)
fr = Image.open(S + '/ren/lab/ref/ren.png').convert('RGB').crop((330, 0, 690, 300))
rr = Image.open(S + '/ren/lab/ref/ren_retro.png').convert('RGB').crop((330, 0, 690, 300)).transpose(Image.FLIP_LEFT_RIGHT)
pr = Image.open(os.path.join(HERE, 'rif_profilo.png')).convert('RGB')
for im, n in ((fr, 'davanti'), (rr, 'dietro'), (pr, 'fianco')):
    im.save(os.path.join(OUT, 'disegno_%s.jpg' % n), quality=88)
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, 'KB')
print({k: (v['n_v'], v['n_i'] // 3) for k, v in T.items()})
