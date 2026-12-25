# rumori e conti comuni a tutti gli script della cripta (numpy + scipy)
import numpy as np, os, sys, json, base64, zlib
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
G = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
S = os.environ.get('CRIPTA_LAVORO', '/tmp/claude-0/s/894799763055/scratchpad/cripta')   # roba di passaggio, fuori dal repository
MOD = os.path.join(G, 'gioco', 'modelli')
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, k): return a + (b - a) * k
# nuvola di rumore N x N che si ripete senza giunte; pend = quanto domina il grosso (1.0 ruvido, 2.0 morbido), da/a = grandezze (in cicli per lato)
def nuvola(N, seme, pend=1.6, da=1, a=1e9, M=None):
    M = M or N; r = np.random.default_rng(seme); f = np.fft.fft2(r.standard_normal((M, N))); fy = np.fft.fftfreq(M) * M; fx = np.fft.fftfreq(N) * N; q = np.hypot(*np.meshgrid(fx, fy)); q[0, 0] = 1; k = q ** -pend * (q >= da) * (q <= a); k[0, 0] = 0; o = np.fft.ifft2(f * k).real; return o / o.std()
# rumore morbido in punti qualunque (x, y, z in metri): somma di onde a caso, sempre uguale
class Onde:
    def __init__(s, seme, n=40, lung=(0.5, 4), dim=3): r = np.random.default_rng(seme); L = np.exp(r.uniform(np.log(lung[0]), np.log(lung[1]), n)); d = r.standard_normal((n, dim)); d /= np.linalg.norm(d, axis=1, keepdims=True); s.k = d * (2 * np.pi / L)[:, None]; s.f = r.uniform(0, 6.283, n); s.a = L ** 0.7; s.a /= np.sqrt((s.a ** 2).sum() / 2)
    def __call__(s, p): p = np.asarray(p, float); q = p.reshape(-1, p.shape[-1]); o = np.zeros(len(q)); [np.add(o, a * np.sin(q @ k + f), o) for k, f, a in zip(s.k, s.f, s.a)]; return o.reshape(p.shape[:-1])
def pacco(a):   # differenze dal vertice prima, un piano di byte alla volta, poi deflate (lo legge sciogli() in motore/attore.js)
    a = np.asarray(a); a = a.reshape(len(a), -1); b = a.dtype.itemsize; ty = {1: np.uint8, 2: np.uint16, 4: np.uint32}[b]; x = a.view(ty) if a.dtype.kind != 'u' else a; d = x.copy(); d[1:] = x[1:] - x[:-1]
    if b == 2: s = d.view(np.int16).astype(np.int32); d = ((s << 1) ^ (s >> 31)).astype(np.uint16)
    if b == 4: s = d.view(np.int32).astype(np.int64); d = ((s << 1) ^ (s >> 63)).astype(np.uint32)
    pl = [((d[:, c] >> (8 * k)) & 255).astype(np.uint8).tobytes() for c in range(d.shape[1]) for k in range(b)]; z = zlib.compressobj(9, zlib.DEFLATED, -15); r = z.compress(b''.join(pl)) + z.flush(); return base64.b64encode(r).decode()
def normale_da_altezza(h, passo, gira=False):   # h in metri, passo = metri per punto; torna nx, ny (verso +u, verso +v in basso) fra -1 e 1
    if gira: gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * passo); gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * passo)
    else: gy, gx = np.gradient(h, passo)
    l = np.sqrt(gx * gx + gy * gy + 1); return -gx / l, -gy / l
def salva(nome, rgb, q=88, cartella=None, **k):
    from PIL import Image
    im = Image.fromarray(np.clip(np.round(rgb), 0, 255).astype(np.uint8)); f = os.path.join(cartella or MOD, nome); im.save(f, quality=q, method=6, **k); print(nome, im.size, round(os.path.getsize(f) / 1024), 'KB')
