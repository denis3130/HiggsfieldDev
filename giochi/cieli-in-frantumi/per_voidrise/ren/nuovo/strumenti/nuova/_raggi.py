# _raggi.py: ray casts on the page model (front view: along -z; side view: along -x), to put drawn lines on the skin
import json, base64, numpy as np
def carica(f='../anteprima/_calva_d.json'):
    A = json.load(open(f))['pelle']
    P = np.frombuffer(base64.b64decode(A['p']), np.float32).reshape(-1, 3).astype(float)
    I = np.frombuffer(base64.b64decode(A['i']), np.uint32 if A.get('i32') else np.uint16).reshape(-1, 3).astype(int)
    return P, I, A
def lungo(P, I, u, v, assi, verso):
    """first hit of a ray through (u, v) in the plane of axes 'assi' (e.g. (0,1) = x,y), along the third axis, coming
    from + (verso=1, keeps the max coordinate) or - (verso=-1). Returns the 3D point or None"""
    a, b = assi; c = 3 - a - b
    A, B, C = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
    # barycentric in the (a, b) plane
    d = (B[:, b] - C[:, b]) * (A[:, a] - C[:, a]) + (C[:, a] - B[:, a]) * (A[:, b] - C[:, b])
    ok = np.abs(d) > 1e-14
    l1 = ((B[:, b] - C[:, b]) * (u - C[:, a]) + (C[:, a] - B[:, a]) * (v - C[:, b])) / np.where(ok, d, 1)
    l2 = ((C[:, b] - A[:, b]) * (u - C[:, a]) + (A[:, a] - C[:, a]) * (v - C[:, b])) / np.where(ok, d, 1)
    l3 = 1 - l1 - l2
    m = ok & (l1 >= -1e-9) & (l2 >= -1e-9) & (l3 >= -1e-9)
    if not m.any(): return None
    w = l1[m, None] * A[m] + l2[m, None] * B[m] + l3[m, None] * C[m]
    k = np.argmax(w[:, c] * verso)
    return w[k]
