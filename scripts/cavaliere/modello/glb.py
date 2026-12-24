# glb.py: scrive un GLB (o glTF .json con buffer base64) con pelle, ossa e animazioni partendo da array numpy. Niente Blender.
import json, struct, base64
import numpy as np

def quat(R):
    """matrici (...,3,3) -> quaternioni xyzw"""
    R = np.asarray(R, float); m = R.reshape(-1, 3, 3); q = np.zeros((len(m), 4))
    t = np.trace(m, axis1=1, axis2=2)
    K = np.stack([t, m[:, 0, 0], m[:, 1, 1], m[:, 2, 2]], 1).argmax(1)
    for c in range(4):
        i = np.where(K == c)[0]
        if not len(i): continue
        M = m[i]
        if c == 0: s = np.sqrt(np.maximum(1 + t[i], 1e-12)) * 2; q[i] = np.stack([(M[:, 2, 1] - M[:, 1, 2]) / s, (M[:, 0, 2] - M[:, 2, 0]) / s, (M[:, 1, 0] - M[:, 0, 1]) / s, s / 4], 1)
        else:
            a = c - 1; b = (a + 1) % 3; d = (a + 2) % 3; s = np.sqrt(np.maximum(1 + M[:, a, a] - M[:, b, b] - M[:, d, d], 1e-12)) * 2; r = np.zeros((len(i), 4))
            r[:, a] = s / 4; r[:, b] = (M[:, b, a] + M[:, a, b]) / s; r[:, d] = (M[:, d, a] + M[:, a, d]) / s; r[:, 3] = (M[:, d, b] - M[:, b, d]) / s; q[i] = r
    q /= np.linalg.norm(q, axis=1, keepdims=True); return q.reshape(R.shape[:-2] + (4,))

def mat(q):
    q = np.asarray(q, float); x, y, z, w = np.moveaxis(q, -1, 0)
    return np.stack([np.stack([1 - 2 * (y*y + z*z), 2 * (x*y - z*w), 2 * (x*z + y*w)], -1), np.stack([2 * (x*y + z*w), 1 - 2 * (x*x + z*z), 2 * (y*z - x*w)], -1), np.stack([2 * (x*z - y*w), 2 * (y*z + x*w), 1 - 2 * (x*x + y*y)], -1)], -2)

def continui(q):
    """niente salti di segno lungo il tempo (asse 0)"""
    q = q.copy()
    for i in range(1, len(q)):
        s = np.sign((q[i] * q[i - 1]).sum(-1, keepdims=True)); s[s == 0] = 1; q[i] *= s
    return q

class GLB:
    def __init__(s, nota='Cavaliere'):
        s.bin = bytearray(); s.j = dict(asset=dict(version='2.0', generator=nota), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], materials=[], buffers=[{}])
    def vista(s, dati, target=None):
        while len(s.bin) % 4: s.bin.append(0)
        v = dict(buffer=0, byteOffset=len(s.bin), byteLength=len(dati)); 
        if target: v['target'] = target
        s.bin += dati; s.j['bufferViews'].append(v); return len(s.j['bufferViews']) - 1
    def acc(s, A, tipo, target=None, norm=False, minmax=False):
        ct = {'float32': 5126, 'uint32': 5125, 'uint16': 5123, 'uint8': 5121, 'int16': 5122, 'int8': 5120}[A.dtype.name]
        a = dict(bufferView=s.vista(A.tobytes(), target), componentType=ct, count=len(A), type=tipo)
        if norm: a['normalized'] = True
        if minmax: a['min'] = [float(x) for x in A.reshape(len(A), -1).min(0)]; a['max'] = [float(x) for x in A.reshape(len(A), -1).max(0)]
        s.j['accessors'].append(a); return len(s.j['accessors']) - 1
    def nodo(s, nome, padre=None, **k):
        i = len(s.j['nodes']); s.j['nodes'].append(dict(name=nome, **k))
        if padre is None: s.j['scenes'][0]['nodes'].append(i)
        else: s.j['nodes'][padre].setdefault('children', []).append(i)
        return i
    def scheletro(s, nomi, genitore, Rb, Pb, radice='Cavaliere'):
        """Rb, Pb: orientamento e posizione di riposo nel mondo (glTF)"""
        s.radice = s.nodo(radice); s.ossa = {}; IB = []
        for n in nomi:
            g = genitore[n]
            if g is None: R, p = Rb[n], Pb[n]
            else: R = Rb[g].T @ Rb[n]; p = Rb[g].T @ (Pb[n] - Pb[g])
            s.ossa[n] = s.nodo(n, s.radice if g is None else s.ossa[g], translation=[round(float(x), 6) for x in p], rotation=[round(float(x), 7) for x in quat(R)])
            B = np.eye(4); B[:3, :3] = Rb[n].T; B[:3, 3] = -Rb[n].T @ Pb[n]; IB.append(B.T)
        s.nomi = list(nomi); s.genitore = genitore; s.Rb = Rb; s.Pb = Pb
        s.j['skins'] = [dict(joints=[s.ossa[n] for n in nomi], inverseBindMatrices=s.acc(np.array(IB, np.float32).reshape(-1, 16), 'MAT4'), skeleton=s.ossa[nomi[0]])]
    def materiale(s, **k): s.j['materials'].append(k); return len(s.j['materials']) - 1
    def primitiva(s, V, N, F, UV=None, T=None, J=None, W=None, mat=0, col=None):
        a = dict(POSITION=s.acc(np.asarray(V, np.float32), 'VEC3', 34962, minmax=True), NORMAL=s.acc(np.asarray(N, np.float32), 'VEC3', 34962))
        if UV is not None: a['TEXCOORD_0'] = s.acc(np.asarray(UV, np.float32), 'VEC2', 34962)
        if T is not None: a['TANGENT'] = s.acc(np.asarray(T, np.float32), 'VEC4', 34962)
        if J is not None:
            w = np.round(np.asarray(W) * 255).astype(int); w[np.arange(len(w)), w.argmax(1)] += 255 - w.sum(1)
            a['JOINTS_0'] = s.acc(np.asarray(J, np.uint8), 'VEC4', 34962); a['WEIGHTS_0'] = s.acc(w.astype(np.uint8), 'VEC4', 34962, norm=True)
        if col is not None: a['COLOR_0'] = s.acc(np.asarray(col, np.float32), 'VEC3', 34962)
        F = np.asarray(F).reshape(-1); F = F.astype(np.uint16 if F.max() < 65535 else np.uint32)
        return dict(attributes=a, indices=s.acc(F, 'SCALAR', 34963), material=mat)
    def maglia(s, nome, prim, pelle=True, padre=None, **k):
        s.j['meshes'].append(dict(name=nome, primitives=prim)); n = dict(mesh=len(s.j['meshes']) - 1, **k)
        if pelle: n['skin'] = 0
        return s.nodo(nome, padre if padre is not None else s.radice, **n)
    def clip(s, nome, fps, Q, pos=None):
        """Q: {osso: (T,4) quaternioni LOCALI}; pos: {osso: (T,3) posizioni locali}"""
        s.j.setdefault('animations', []); T = len(next(iter(Q.values()))); t = s.acc((np.arange(T) / fps).astype(np.float32), 'SCALAR', minmax=True); an = dict(name=nome, channels=[], samplers=[])
        def canale(o, via, A, tipo, norm):
            an['samplers'].append(dict(input=t, output=s.acc(A, tipo, norm=norm), interpolation='LINEAR')); an['channels'].append(dict(sampler=len(an['samplers']) - 1, target=dict(node=s.ossa[o], path=via)))
        for o, q in Q.items(): canale(o, 'rotation', np.round(continui(np.asarray(q)) * 32767).astype(np.int16), 'VEC4', True)
        for o, p in (pos or {}).items(): canale(o, 'translation', np.asarray(p, np.float32), 'VEC3', False)
        s.j['animations'].append(an)
    def _j(s): s.j['buffers'] = [dict(byteLength=len(s.bin))]; return {k: v for k, v in s.j.items() if v != []}
    def salva(s, via):
        while len(s.bin) % 4: s.bin.append(0)
        t = json.dumps(s._j(), separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
        open(via, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(s.bin)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(s.bin), 0x004E4942) + bytes(s.bin)); return via
    def salva_json(s, via):
        """per gli artifact: glTF .json col buffer in base64 (campo «b64», niente URL data:)"""
        j = s._j(); j['buffers'] = [dict(byteLength=len(s.bin), b64=base64.b64encode(bytes(s.bin)).decode())]; open(via, 'w').write(json.dumps(j, separators=(',', ':'))); return via

def leggi(via):
    """GLB -> (json, funzione accessore)"""
    b = open(via, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1', 5122: '<i2', 5120: 'i1'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0); sz = np.dtype(dt).itemsize * k
        if st and st != sz: A = np.stack([np.frombuffer(B, dt, k, o + st * r) for r in range(a['count'])])
        else: A = np.frombuffer(B, dt, a['count'] * k, o).reshape(a['count'], k)
        if a.get('normalized'): A = A / {'<i2': 32767., '<u2': 65535., 'u1': 255., 'i1': 127.}[dt]
        return A
    return j, acc

def normali(V, F):
    N = np.zeros_like(V); T = F.reshape(-1, 3); n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for k in range(3): np.add.at(N, T[:, k], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

def quattro(W, nomi, indice):
    """{osso: pesi (n,)} -> le 4 influenze più forti"""
    A = np.stack([W[n] for n in nomi], 1); o = np.argsort(-A, 1)[:, :4]; w = np.take_along_axis(A, o, 1); w = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
    return np.array([indice[n] for n in nomi])[o], w
