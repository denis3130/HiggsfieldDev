# terra_vera.py: punti d'appoggio presi dal modello finito (non sfere): per ogni osso i vertici piu' esterni dei pezzi rigidi. Servono alle mosse in cui il corpo sta davvero a terra.
#  python anim/terra_vera.py assets/cav_def/cav_def_leggero.json    → ws/appoggi.npz
import os, sys, json, base64, numpy as np
CAV = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); FILE = os.path.join(CAV, 'ws/appoggi.npz')
VERSO = dict(Visiera='Head', Falda='Hips', LeftScarsella=None, RightScarsella=None, LeftGinocchio='LeftLeg', RightGinocchio='RightLeg', LeftGomito='LeftForeArm', RightGomito='RightForeArm', LeftSpallaccio='LeftArm', RightSpallaccio='RightArm')
OSSA = ['Head', 'Spine', 'Spine01', 'Spine02', 'Hips'] + [l + n for l in ('Left', 'Right') for n in ('Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase')]
def estrai(via, n=48):
    from scipy.spatial import ConvexHull
    j = json.load(open(via)); b = j['buffers'][0]; B = base64.b64decode(b.get('b64') or b['uri'].split(',')[1]); Q = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5122: np.int16, 5120: np.int8, 5125: np.uint32}; N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    def acc(i, norm=True):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; k = N[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); d = np.dtype(Q[a['componentType']]); x = np.ndarray((a['count'], k), d, B, o, (v.get('byteStride') or d.itemsize * k, d.itemsize)).astype(float); return np.maximum(x / np.iinfo(d).max, -1) if a.get('normalized') and norm else x
    nomi = [x.get('name') for x in j['nodes']]; P, D = [], []
    for nd in j['nodes']:
        if 'mesh' not in nd or 'skin' not in nd: continue
        J = np.array(j['skins'][nd['skin']]['joints'])
        for p in j['meshes'][nd['mesh']]['primitives']: A = p['attributes']; W = acc(A['WEIGHTS_0']); k = W.argmax(1); ok = W[np.arange(len(W)), k] > .55; P.append(acc(A['POSITION'])[ok]); D.append(J[acc(A['JOINTS_0'], False).astype(int)[np.arange(len(W)), k]][ok])
    P, D = np.concatenate(P), np.concatenate(D); o = {}
    for i in np.unique(D):
        m = nomi[i]; m = VERSO.get(m, m)
        if m in OSSA: o.setdefault(m, []).append(P[D == i])
    r = {}
    for m, l in o.items():
        q = np.concatenate(l); h = q[ConvexHull(q).vertices] if len(q) > 12 else q; s = [int(h[:, 1].argmin())]; d = np.full(len(h), 9.)
        while len(s) < min(n, len(h)): d = np.minimum(d, np.linalg.norm(h - h[s[-1]], axis=1)); s.append(int(d.argmax()))
        r[m] = h[s]
    np.savez(FILE, **r); print({k: (len(v), np.round(v.min(0), 2).tolist(), np.round(v.max(0), 2).tolist()) for k, v in r.items()}); return r
def punti(): Z = np.load(FILE); return {k: Z[k] for k in Z.files}
if __name__ == '__main__': estrai(os.path.join(CAV, 'gioco', sys.argv[1]))
