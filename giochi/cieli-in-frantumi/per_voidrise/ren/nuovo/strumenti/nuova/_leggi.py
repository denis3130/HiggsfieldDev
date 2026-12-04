# _leggi.py: the packed head (calva.py's json) back as numpy arrays
import json, base64, numpy as np
def leggi(f):
    M = json.load(open(f)); p = M['pelle']
    d = lambda k, t=np.float32: np.frombuffer(base64.b64decode(p[k]), t)
    P = d('p').reshape(-1, 3).astype(float)
    T = d('i', np.uint32 if p['i32'] else np.uint16).reshape(-1, 3).astype(int)
    o = dict(P=P, T=T)
    for k in ('p0', 'tn'): 
        if k in p: o[k] = d(k).reshape(-1, 3).astype(float)
    for k in ('parte', 'nz0', 'rec', 'zona', 'sv'):
        if k in p: o[k] = d(k).astype(float)
    return o, M
