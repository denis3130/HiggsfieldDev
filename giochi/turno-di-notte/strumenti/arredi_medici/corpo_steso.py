"""Il paziente sulla barella come maglia ferma: serve a far cadere la coperta sulle gambe vere e a controllare che la schiena stia sul materasso.
   posa('paziente1', 'steso', 0.) → vertici (N, 3) nel riferimento del gioco (origine: dove poggia il bacino, testa verso -z), triangoli."""
import base64, json, os
import numpy as np
G = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BACINO = -.235            # dove poggia il bacino, lungo la barella (z del gioco)
PIANO = .665             # quota del materasso
def schienale(z):        # quota del materasso lungo la barella, misurata sul modello
    return PIANO + np.maximum(0, -.35 - z) * .625

def _l(s, t): return np.frombuffer(base64.b64decode(s), t)
def _m(q):
    x, y, z, w = np.moveaxis(np.asarray(q, float), -1, 0); return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(*x.shape, 3, 3)

def posa(sigla, clip='steso', t=0., lod=0):
    j = json.load(open(f'{G}/assets/vivi/{sigla}.json')); C = json.load(open(f'{G}/assets/clip/vivi.json')); k = next(c for c in C['clip'] if c['n'] == clip); n = len(C['ossa']); f = int(round(t * C['fps'])) % k['f']; rot = _l(k['rot'], np.int16).reshape(k['f'], n, 4)[f] / 32767.; rad = _l(k['rad'], np.float32).reshape(k['f'], 3)[f]; clipdi = {o if isinstance(o, str) else o['n']: i for i, o in enumerate(C['ossa'])}
    O = j['ossa']; W0, P0, W, P = [], [], [], []; L = lambda a: np.linalg.norm(a['t']); d = {o['n']: o for o in O}; scala = (L(d['Bip01 L Calf']) + L(d['Bip01 L Foot'])) / .7957
    for o in O:
        r, t_, q = _m(o['r']), np.array(o['t']), rot[clipdi[o['n']]]; q = _m(q / np.linalg.norm(q)); p = o['p']
        if p < 0: W0.append(r); P0.append(t_); W.append(q); P.append(rad * scala)
        else: W0.append(W0[p] @ r); P0.append(P0[p] + W0[p] @ t_); W.append(W[p] @ q); P.append(P[p] + W[p] @ t_)
    A = np.stack([w @ w0.T for w, w0 in zip(W, W0)]); B = np.stack([p - a @ p0 for p, a, p0 in zip(P, A, P0)]); VV, TT, OO, b = [], [], [], 0
    for p in j['pezzi']:
        if p['n'] != f'lod{lod}': continue
        v = p['v']; X = _l(p['pos']['b'], np.uint16).reshape(v, 4)[:, :3] * np.array(p['pos']['s']) + np.array(p['pos']['o']); I = _l(p['skin']['i'], np.uint8).reshape(v, 4); w = _l(p['skin']['w'], np.uint8).reshape(v, 4) / 255.; w = w / w.sum(1, keepdims=True)
        VV.append(np.einsum('vk,vkij,vj->vi', w, A[I], X) + np.einsum('vk,vki->vi', w, B[I])); OO.append(I[np.arange(v), w.argmax(1)]); TT.append(_l(p['idx'], np.uint32 if p.get('i32') else np.uint16).reshape(-1, 3).astype(int) + b); b += v
    D = {o['n'][6:]: P[i] for i, o in enumerate(O)}; D['osso'] = np.array([o['n'][6:] for o in O])[np.concatenate(OO)]; return np.concatenate(VV), np.concatenate(TT), D

if __name__ == '__main__':
    import sys
    for s in sys.argv[1:] or ('paziente1', 'paziente2', 'paziente3', 'paziente4'):
        V, _, O = posa(s); V = V + [0, PIANO, BACINO]; q = (np.abs(V[:, 0]) < .20) & (V[:, 2] > -1.02) & (V[:, 2] < .62); g = V[:, 1] - schienale(V[:, 2]); z = V[:, 2]
        print(s, 'sotto il materasso (cm) per tratto:', {f'{a:.1f}': round(float(g[q & (z >= a) & (z < a + .15)].min() * 100), 1) for a in np.arange(-1.05, .6, .15) if (q & (z >= a) & (z < a + .15)).any()}, 'testa', (O['Head'] + [0, PIANO, BACINO]).round(2), 'piede', (O['L Foot'] + [0, PIANO, BACINO]).round(2), 'largo', np.abs(V[:, 0]).max().round(2))
