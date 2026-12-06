# The surface's true normals, gently smoothed, as a model field ('ng') for the page's outline pass.
# The shading normals ('n') were bent on purpose for the toon light (up to 50 degrees off near the nose and eyes),
# so they cannot say where the skin really turns away from the camera. The outline pass uses 'ng' only to tell how
# edge-on the skin is seen: where it still faces the camera, the black shell behind it is pushed farther back, so that
# small triangles tilted the wrong way on almost edge-on skin no longer show as dashes inside the head.
#
#   python3 normali_geo.py in.json out.json [giri]
#
# giri: smoothing passes over the neighbouring vertices (default 3). Copies of a vertex at a texture seam get the
# same normal.
import sys, json, base64, numpy as np

def main(inp, out, giri=3):
    M = json.load(open(inp)); P = M['pelle']
    p = np.frombuffer(base64.b64decode(P['p']), np.float32).reshape(-1, 3).astype(float)
    T = np.frombuffer(base64.b64decode(P['i']), np.uint32 if P.get('i32') else np.uint16).reshape(-1, 3).astype(np.int64)
    nv = len(p)
    # copies of one point (texture seams) share one slot
    _, uno = np.unique(np.round(p * 1e6).astype(np.int64), axis=0, return_inverse=True)
    uno = uno.ravel(); nu = uno.max() + 1
    Tu = uno[T]
    fn = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]])     # length = twice the area: area weighting
    N = np.zeros((nu, 3))
    for k in range(3): np.add.at(N, Tu[:, k], fn)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-18
    # neighbours of each slot, through the triangles
    e = np.concatenate([Tu[:, [0, 1]], Tu[:, [1, 2]], Tu[:, [2, 0]]])
    e = np.concatenate([e, e[:, ::-1]]); e = e[e[:, 0] != e[:, 1]]
    e = np.unique(e, axis=0)
    for _ in range(giri):
        S = N.copy()
        np.add.at(S, e[:, 0], N[e[:, 1]])
        N = S / (np.linalg.norm(S, axis=1, keepdims=True) + 1e-18)
    Nv = N[uno]
    P['ng'] = base64.b64encode(np.round(np.clip(Nv, -1, 1) * 32767).astype(np.int16).tobytes()).decode()
    json.dump(M, open(out, 'w'), separators=(',', ':'))
    n0 = np.frombuffer(base64.b64decode(P['n']), np.int16).reshape(-1, 3).astype(float) / 32767
    n0 /= np.linalg.norm(n0, axis=1, keepdims=True) + 1e-18
    d = np.degrees(np.arccos(np.clip((n0 * Nv).sum(1), -1, 1)))
    print('ng: %d vertices, %d smoothing passes; angle to the shading normals: median %.1f, 95%% %.1f degrees'
          % (nv, giri, np.median(d), np.percentile(d, 95)))
    print(out)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 3)
