# Smooth the shading normals ('n') over a part of the head, so that the toon shadow's edge runs clean there.
# Where the light grazes the skin, the shadow's edge moves about a millimetre for every degree the normals wobble:
# on the neck and the nape a wobble of one or two degrees from vertex to vertex drew its edge as a saw.
#
#   python3 liscia_normali.py in.json out.json PHI0,PHI1,Y0,Y1 [giri] [rampa_gradi] [rampa_mm]
#
# The part: between the two angles around the head (degrees from the front, both sides, about the axis at z = 0.0448)
# and the two heights (metres); it fades in over rampa_gradi and rampa_mm (default 6 degrees, 5 mm). The ear
# (ofl > 0.5) is left alone. giri: smoothing passes (default 10). Copies of a vertex at a texture seam stay equal.
import sys, json, base64, numpy as np

def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0); return t * t * (3 - 2 * t)

def main():
    inp, out, zona = sys.argv[1], sys.argv[2], [float(v) for v in sys.argv[3].split(',')]
    giri = int(sys.argv[4]) if len(sys.argv) > 4 else 10
    rg = float(sys.argv[5]) if len(sys.argv) > 5 else 6.0
    rm = (float(sys.argv[6]) if len(sys.argv) > 6 else 5.0) / 1000.0
    M = json.load(open(inp)); P = M['pelle']
    p = np.frombuffer(base64.b64decode(P['p']), np.float32).reshape(-1, 3).astype(float)
    T = np.frombuffer(base64.b64decode(P['i']), np.uint32 if P.get('i32') else np.uint16).reshape(-1, 3).astype(np.int64)
    n = np.frombuffer(base64.b64decode(P['n']), np.int16).reshape(-1, 3).astype(float) / 32767
    ofl = np.frombuffer(base64.b64decode(P['ofl']), np.float32) if 'ofl' in P else np.zeros(len(p))
    f0, f1, y0, y1 = zona
    phi = np.degrees(np.arctan2(np.abs(p[:, 0]), p[:, 2] - 0.0448))
    w = ss(f0 - rg, f0, phi) * (1 - ss(f1, f1 + rg, phi)) * ss(y0 - rm, y0, p[:, 1]) * (1 - ss(y1, y1 + rm, p[:, 1])) * (ofl < 0.5)
    _, uno = np.unique(np.round(p * 1e6).astype(np.int64), axis=0, return_inverse=True); uno = uno.ravel(); nu = uno.max() + 1
    Tu = uno[T]
    e = np.concatenate([Tu[:, [0, 1]], Tu[:, [1, 2]], Tu[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    e = np.unique(e[e[:, 0] != e[:, 1]], axis=0)
    N = np.zeros((nu, 3)); np.add.at(N, uno, n); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-18
    W = np.zeros(nu); np.maximum.at(W, uno, w)
    N0 = N.copy()
    for _ in range(giri):
        S = N.copy(); np.add.at(S, e[:, 0], N[e[:, 1]])
        S /= np.linalg.norm(S, axis=1, keepdims=True) + 1e-18
        N = N0 * (1 - W[:, None]) + S * W[:, None]
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-18
    Nv = N[uno]
    d = np.degrees(np.arccos(np.clip((Nv * (n / np.linalg.norm(n, axis=1, keepdims=True))).sum(1), -1, 1)))
    P['n'] = base64.b64encode(np.round(np.clip(Nv, -1, 1) * 32767).astype(np.int16).tobytes()).decode()
    json.dump(M, open(out, 'w'), separators=(',', ':'))
    print('normals smoothed on %d vertices (%d passes): change median %.2f, max %.2f degrees' % ((w > 0).sum(), giri, np.median(d[w > 0]), d.max()))
    print(out)

if __name__ == '__main__':
    main()
