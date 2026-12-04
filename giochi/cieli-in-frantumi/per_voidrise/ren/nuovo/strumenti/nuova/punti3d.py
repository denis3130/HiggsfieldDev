# punti3d.py: where the front face texture's features are on the skin now. The texture is laid from the original
# positions (p0): a feature drawn at (x0, y0) is on the triangle of the front whose p0 covers (x0, y0); its place now is
# the same barycentric point of the current positions (p)
import json, base64, numpy as np
def carica(f='../anteprima/testa_calva.json'):
    A = json.load(open(f))['pelle']
    dec = lambda k, t: np.frombuffer(base64.b64decode(A[k]), t)
    P = dec('p', np.float32).reshape(-1, 3).astype(float)
    P0 = dec('p0', np.float32).reshape(-1, 3).astype(float)
    I = dec('i', np.uint32 if A.get('i32') else np.uint16).reshape(-1, 3).astype(int)
    parte = dec('parte', np.float32).astype(float)
    return P, P0, I, parte
_M = None
def su_pelle(x0, y0, f='../anteprima/testa_calva.json'):
    global _M
    if _M is None: _M = carica(f)
    P, P0, I, parte = _M
    A, B, C = P0[I[:, 0]], P0[I[:, 1]], P0[I[:, 2]]
    d = (B[:, 1] - C[:, 1]) * (A[:, 0] - C[:, 0]) + (C[:, 0] - B[:, 0]) * (A[:, 1] - C[:, 1])
    ok = (np.abs(d) > 1e-14) & (A[:, 2] > 0.04) & (parte[I[:, 0]] > 0.5)
    dd = np.where(ok, d, 1)
    l1 = ((B[:, 1] - C[:, 1]) * (x0 - C[:, 0]) + (C[:, 0] - B[:, 0]) * (y0 - C[:, 1])) / dd
    l2 = ((C[:, 1] - A[:, 1]) * (x0 - C[:, 0]) + (A[:, 0] - C[:, 0]) * (y0 - C[:, 1])) / dd
    l3 = 1 - l1 - l2
    m = ok & (l1 >= -1e-9) & (l2 >= -1e-9) & (l3 >= -1e-9)
    if not m.any(): return None
    k = np.nonzero(m)[0]
    z0 = l1[k] * A[k, 2] + l2[k] * B[k, 2] + l3[k] * C[k, 2]
    j = k[np.argmax(z0)]                          # the front-most layer of the original surface
    a, b, c = l1[j], l2[j], l3[j]
    return a * P[I[j, 0]] + b * P[I[j, 1]] + c * P[I[j, 2]]
def tex2xy(c, r, W=1024, H=931):
    return -0.066 + (c + 0.5) / W * 0.132, 1.535 + (1 - (r + 0.5) / H) * 0.12
if __name__ == '__main__':
    import sys
    for c, r in [(300, 300), (723, 300), (515, 592), (548, 568), (432, 678), (608, 678), (520, 720), (510, 390)]:
        x0, y0 = tex2xy(c, r); p = su_pelle(x0, y0)
        print((c, r), 'p0 xy', round(x0, 4), round(y0, 4), '-> p', None if p is None else p.round(4))
