# horizontal sections of the skin through the nose: z(x) at several heights, new model (red) vs before the nose (black)
import sys, json, base64, numpy as np, cv2
def carica(f):
    A = json.load(open(f))['pelle']; dec = lambda k, t: np.frombuffer(base64.b64decode(A[k]), t)
    P = dec('p', np.float32).reshape(-1, 3).astype(float)
    I = dec('i', np.uint32 if A.get('i32') else np.uint16).reshape(-1, 3).astype(np.int64)
    N = dec('n', np.int16).reshape(-1, 3) / 32767.0
    return P, I, N
def sezione(P, I, y):
    T = P[I]; d = T[:, :, 1] - y
    segs = []
    for k in np.nonzero((d.min(1) < 0) & (d.max(1) >= 0))[0]:
        a = T[k]; dd = d[k]; pts = []
        for i, j in ((0, 1), (1, 2), (2, 0)):
            if (dd[i] < 0) != (dd[j] < 0):
                s = dd[i] / (dd[i] - dd[j]); pts.append(a[i] + s * (a[j] - a[i]))
        if len(pts) == 2: segs.append(pts)
    return segs
YS = [float(v) for v in sys.argv[3].split(',')] if len(sys.argv) > 3 else [1.578, 1.584, 1.590, 1.596, 1.602, 1.607]
K = 20; W, H = 50 * K, 30 * K          # x -25..25 mm, z 120..150 (shifted per panel)
pann = []
for y in YS:
    im = np.full((H, W, 3), 255, np.uint8)
    for gx in range(-25, 26, 5): cv2.line(im, ((gx + 25) * K, 0), ((gx + 25) * K, H), (225, 225, 225), 1)
    allz = []
    for f, c in ((sys.argv[1], (0, 0, 0)), (sys.argv[2], (0, 0, 255))):
        P, I, N = carica(f)
        S = [s for s in sezione(P, I, y) if abs(s[0][0]) < 0.025 and s[0][2] > 0.09]
        allz += [s[0][2] for s in S]
        pann.append(None) if False else None
        for a, b in S:
            p = lambda q: (int((q[0] * 1000 + 25) * K), int(H - (q[2] * 1000 - zmin) * K)) if 'zmin' in dir() else None
    zmax = max(allz) * 1000; zmin = zmax - 28
    for gz in range(int(zmin), int(zmax) + 2, 5): cv2.line(im, (0, int(H - (gz - zmin) * K)), (W, int(H - (gz - zmin) * K)), (235, 235, 235), 1)
    for f, c in ((sys.argv[1], (0, 0, 0)), (sys.argv[2], (0, 0, 255))):
        P, I, N = carica(f)
        S = [s for s in sezione(P, I, y) if abs(s[0][0]) < 0.025 and s[0][2] > 0.09]
        for a, b in S:
            pa = (int((a[0] * 1000 + 25) * K), int(H - (a[2] * 1000 - zmin) * K)); pb = (int((b[0] * 1000 + 25) * K), int(H - (b[2] * 1000 - zmin) * K))
            cv2.line(im, pa, pb, c, 2, cv2.LINE_AA)
    cv2.putText(im, 'y=%.3f  (grid 5 mm, top z=%.1f)' % (y, zmax), (10, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 120, 0), 2)
    pann.append(im)
pann = [p for p in pann if p is not None]
cv2.imwrite('_sez_naso.png', np.vstack(pann))
