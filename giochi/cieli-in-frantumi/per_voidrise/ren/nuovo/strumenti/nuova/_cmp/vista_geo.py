# vista_geo.py: quick look at a skin (npz with P, T) with its own geometric normals, no viewer tricks: orthographic,
# painter's algorithm, each triangle shaded with the mean of its corners' vertex normals (light from the camera,
# a second light from above). For checking the shape itself: ridges, creases, steps.
#   python3 vista_geo.py pelle.npz out.png "yaw:pitch;..." [cx,cy,cz] [half-width m]
import sys, numpy as np
from PIL import Image, ImageDraw
def normali(P, T):
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, T[:, k], fn)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-15)
def vista(P, T, yaw, pitch, c, half, S=600, col=None):
    a, b = np.radians(yaw), np.radians(pitch)
    # camera looks at c from direction d (yaw 0 = from the front, +z; yaw 90 = from +x)
    d = np.array([np.sin(a) * np.cos(b), np.sin(b), np.cos(a) * np.cos(b)])
    r = np.cross([0, 1, 0], d); r /= np.linalg.norm(r); u = np.cross(d, r)
    Q = P - c; X = Q @ r; Y = Q @ u; Z = Q @ d
    N = normali(P, T)
    l1 = d; l2 = np.array([0.3, 0.9, 0.3]); l2 /= np.linalg.norm(l2)
    sh = 0.55 * np.clip(N @ l1, 0, 1) + 0.35 * np.clip(N @ l2, 0, 1) + 0.12
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    vis = (fn @ d) > 0
    px = (X / half * 0.5 + 0.5) * S; py = (0.5 - Y / half * 0.5) * S
    inq = vis & (px[T].max(1) > 0) & (px[T].min(1) < S) & (py[T].max(1) > 0) & (py[T].min(1) < S)
    idx = np.where(inq)[0]; idx = idx[np.argsort(Z[T[idx]].mean(1))]
    im = Image.new('RGB', (S, S), (209, 207, 211)); dr = ImageDraw.Draw(im)
    base = np.array([240, 178, 138]) if col is None else None
    for t in idx:
        s = sh[T[t]].mean(); cc = (base if col is None else col[t]) * s
        dr.polygon([(px[i], py[i]) for i in T[t]], fill=tuple(int(v) for v in np.clip(cc, 0, 255)))
    return im
if __name__ == '__main__':
    f, out, vs = sys.argv[1:4]
    c = np.array([float(v) for v in (sys.argv[4] if len(sys.argv) > 4 else '0,1.59,0.03').split(',')])
    half = float(sys.argv[5]) if len(sys.argv) > 5 else 0.09
    d = np.load(f); P, T = d['P'], d['T']
    viste = [tuple(map(float, v.split(':'))) for v in vs.split(';')]
    ims = [vista(P, T, y, p, c, half) for y, p in viste]
    n = len(ims); cols = min(n, 4); rows = (n + cols - 1) // cols
    W = Image.new('RGB', (cols * 400, rows * 400), 'white')
    for i, im in enumerate(ims): W.paste(im.resize((400, 400)), ((i % cols) * 400, (i // cols) * 400))
    W.save(out)
