# campo_tratto.py: the distance field of a stroke whose width changes along it, as a small grayscale image over one
# rectangle of a texture. Each pixel holds d / DMAX, where d is how many times the stroke's own half-width the point is
# from the stroke (0 on its centre line, 1 on its edge as drawn). A shader can then draw the same stroke thicker or
# thinner, crisply: the stroke s times as wide is where d < s.
# The stroke comes from a tratti_tex.py JSON (its shape number 'forma', a "tratto"), so the field matches the stroke drawn
# in the texture. Measured from someone's drawing the JSON and the field stay with that drawing, local. This code is generic.
#   python3 campo_tratto.py forme.json forma c0,r0,c1,r1 W,H out.png [DMAX]
# (c0, r0)-(c1, r1): the rectangle in texture px; W, H: the field's size in pixels (powers of two suit a GPU)
import sys, json, math, numpy as np
from PIL import Image

def campo(P, n, rett, size, dmax):
    ax, bx, ay, by = P.get('mappa', [1, 0, 1, 0]); s = math.sqrt(abs(ax * ay))
    pts = [(ax * p[0] + bx, ay * p[1] + by, p[2] * s * 0.5) for p in P['forme'][n]['punti']]
    # the centre line sampled densely, a twentieth of a texel apart, with its half-width
    cs = []
    for (x0, y0, h0), (x1, y1, h1) in zip(pts[:-1], pts[1:]):
        k = max(2, int(math.hypot(x1 - x0, y1 - y0) * 20))
        t = np.linspace(0, 1, k, endpoint=False)
        cs.append(np.stack([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, h0 + (h1 - h0) * t], 1))
    cs.append(np.array([pts[-1]]))
    C = np.concatenate(cs); C = C[C[:, 2] > 1e-3]
    c0, r0, c1, r1 = rett; W, H = size
    u = c0 + (np.arange(W) + 0.5) * (c1 - c0) / W; v = r0 + (np.arange(H) + 0.5) * (r1 - r0) / H
    U, V = np.meshgrid(u, v)
    d = np.full(U.shape, np.inf)
    for i in range(0, len(C), 2000):
        c = C[i:i + 2000]
        dd = np.hypot(U[..., None] - c[:, 0], V[..., None] - c[:, 1]) / c[:, 2]
        d = np.minimum(d, dd.min(2))
    return np.clip(d / dmax, 0, 1)

if __name__ == '__main__':
    P = json.load(open(sys.argv[1])); n = int(sys.argv[2])
    rett = [float(v) for v in sys.argv[3].split(',')]; size = [int(v) for v in sys.argv[4].split(',')]
    dmax = float(sys.argv[6]) if len(sys.argv) > 6 else 4.0
    f = campo(P, n, rett, size, dmax)
    Image.fromarray(np.round(f * 255).astype(np.uint8), 'L').save(sys.argv[5])
    print('saved', sys.argv[5], f.shape, 'inside the stroke:', int((f * dmax < 1).sum()), 'px')
