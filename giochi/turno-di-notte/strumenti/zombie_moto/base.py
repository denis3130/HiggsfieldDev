"""Attrezzi comuni per i movimenti degli zombie: quaternioni, scheletro del gioco, lettura delle registrazioni, cinematica diretta e inversa.

Tutto nelle coordinate del gioco: x = destra di chi guarda verso +z … attenzione: il personaggio guarda +z, la sua SINISTRA e' +x, y = alto. Metri, secondi.
Quaternioni (x, y, z, w) come in three.js. Gli array dei movimenti hanno forma (fotogrammi, ossa, 4) o (fotogrammi, ossa, 3, 3).
"""
import base64, json, os, struct
import numpy as np

LAV = os.environ.get('ZM_LAVORO', '/opt/lab/zombie_moto/')          # lavori e scarti
MAT = os.environ.get('ZM_MATERIALI', '/opt/asset/zombie_moto/')     # registrazioni scaricate
GIOCO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')) + '/'

LATO = ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Finger0', 'Finger01', 'Finger1', 'Finger11', 'Finger2', 'Finger21', 'Finger3', 'Finger31', 'Finger4', 'Finger41', 'Thigh', 'Calf', 'Foot', 'Toe0']


# ---- quaternioni -------------------------------------------------------------------------------------------------------------------
def norm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(np.asarray(a), -1, 0); bx, by, bz, bw = np.moveaxis(np.asarray(b), -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)


def qinv(q): return np.asarray(q) * np.array([-1., -1, -1, 1])


def qrot(q, v):
    q = np.asarray(q, float); v = np.asarray(v, float); u, w = q[..., :3], q[..., 3:]; t = 2 * np.cross(u, v); return v + w * t + np.cross(u, t)


def qasse(asse, ang):
    """Rotazione di `ang` radianti attorno ad `asse`."""
    a = norm(np.asarray(asse, float)); h = np.asarray(ang, float)[..., None] / 2; return np.concatenate([np.broadcast_to(a * np.sin(h), np.broadcast_shapes(a.shape, h.shape[:-1] + (3,))), np.broadcast_to(np.cos(h), np.broadcast_shapes(a.shape, h.shape[:-1] + (3,))[:-1] + (1,))], -1)


def qtra(a, b):
    """La rotazione piu' corta che porta la direzione a su b."""
    a, b = np.broadcast_arrays(norm(np.asarray(a, float)), norm(np.asarray(b, float))); d = np.sum(a * b, -1, keepdims=True); c = np.cross(a, b); q = np.concatenate([c, 1 + d], -1)
    op = d[..., 0] < -0.99999
    if np.any(op):
        alt = np.cross(a, np.array([1., 0, 0])); alt2 = np.cross(a, np.array([0, 0, 1.])); alt = np.where(np.linalg.norm(alt, axis=-1, keepdims=True) > .1, alt, alt2)
        q = np.where(op[..., None], np.concatenate([norm(alt), np.zeros_like(d)], -1), q)
    return norm(q)


def qmat(q):
    x, y, z, w = np.moveaxis(np.asarray(q), -1, 0)
    return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], -1), np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], -1), np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1)], -2)


def matq(R):
    R = np.asarray(R, float); m = R.reshape(-1, 3, 3); t = np.trace(m, axis1=1, axis2=2); q = np.empty((len(m), 4)); d = np.stack([m[:, 0, 0], m[:, 1, 1], m[:, 2, 2], t], 1); k = d.argmax(1)
    for i in range(3):
        s = k == i; j, l = (i + 1) % 3, (i + 2) % 3
        if s.any():
            a = m[s]; r = np.sqrt(np.maximum(1 + a[:, i, i] - a[:, j, j] - a[:, l, l], 1e-12)); q[s, i] = r / 2; q[s, j] = (a[:, j, i] + a[:, i, j]) / (2 * r); q[s, l] = (a[:, l, i] + a[:, i, l]) / (2 * r); q[s, 3] = (a[:, l, j] - a[:, j, l]) / (2 * r)
    s = k == 3
    if s.any(): a = m[s]; r = np.sqrt(np.maximum(1 + t[s], 1e-12)); q[s, 3] = r / 2; q[s, 0] = (a[:, 2, 1] - a[:, 1, 2]) / (2 * r); q[s, 1] = (a[:, 0, 2] - a[:, 2, 0]) / (2 * r); q[s, 2] = (a[:, 1, 0] - a[:, 0, 1]) / (2 * r)
    return norm(q).reshape(R.shape[:-2] + (4,))


def slerp(a, b, t):
    a, b = np.broadcast_arrays(np.asarray(a, float), np.asarray(b, float)); t = np.asarray(t, float); t = t[..., None] if t.ndim else t; d = np.sum(a * b, -1, keepdims=True); b = np.where(d < 0, -b, b); d = np.clip(np.abs(d), 0, 1); o = np.arccos(d); s = np.sin(o)
    with np.errstate(divide='ignore', invalid='ignore'): wa = np.where(s > 1e-5, np.sin((1 - t) * o) / s, 1 - t); wb = np.where(s > 1e-5, np.sin(t * o) / s, t)
    return norm(wa * a + wb * b)


def qlog(q):
    """Vettore di rotazione (asse per angolo)."""
    q = np.asarray(q, float); q = np.where(q[..., 3:] < 0, -q, q); v = q[..., :3]; n = np.linalg.norm(v, axis=-1, keepdims=True); a = 2 * np.arctan2(n, q[..., 3:]); return np.where(n > 1e-9, v / np.maximum(n, 1e-12) * a, 2 * v)


def qexp(v):
    v = np.asarray(v, float); a = np.linalg.norm(v, axis=-1, keepdims=True); return np.concatenate([np.where(a > 1e-9, np.sin(a / 2) / np.maximum(a, 1e-12), .5) * v, np.cos(a / 2)], -1)


def continuo(q):
    """Toglie i cambi di segno lungo il tempo (asse 0)."""
    q = np.array(q, float); d = np.sum(q[1:] * q[:-1], -1); s = np.cumprod(np.where(d < 0, -1., 1.), 0); q[1:] *= s[..., None]; return q


def torsione(q, asse):
    """Scompone q = resto * torsione, con la torsione attorno ad `asse` (nel riferimento locale)."""
    q = np.asarray(q, float); p = np.sum(q[..., :3] * asse, -1, keepdims=True) * asse; t = np.concatenate([p, q[..., 3:]], -1); n = np.linalg.norm(t, axis=-1, keepdims=True); t = np.where(n > 1e-9, t / np.maximum(n, 1e-12), np.array([0, 0, 0, 1.])); return qmul(q, qinv(t)), t


def liscia(x, s, ciclo=False):
    """Media pesata (gaussiana di `s` fotogrammi) lungo il tempo."""
    if s <= 0: return x
    r = int(np.ceil(s * 3)); k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum(); x = np.asarray(x, float); p = np.concatenate([x[-r:], x, x[:r]], 0) if ciclo else np.concatenate([np.repeat(x[:1], r, 0), x, np.repeat(x[-1:], r, 0)], 0)
    return np.apply_along_axis(lambda c: np.convolve(c, k, 'valid'), 0, p)


def liscia_q(q, s, ciclo=False):
    q = continuo(q)
    if not ciclo: return norm(liscia(q, s))
    n = int(np.ceil(s * 3)); v = np.where(np.sum(q[:1] * q[-1:], -1, keepdims=True) < 0, -1., 1.); return norm(liscia(np.concatenate([q[-n:] * v, q, q[:n] * v]), s)[n:-n])  # alla giuntura del ciclo il segno puo' cambiare


def campiona(x, t, q=False):
    """Valori di x (campioni a passo 1) agli istanti t, tra un fotogramma e l'altro."""
    t = np.clip(np.asarray(t, float), 0, len(x) - 1); i = np.minimum(np.floor(t).astype(int), len(x) - 2); f = (t - i)
    if q: return slerp(x[i], x[i + 1], f[:, None] if x.ndim == 3 else f)
    f = f.reshape((-1,) + (1,) * (x.ndim - 1)); return x[i] * (1 - f) + x[i + 1] * f


def scivolo(x, a, b): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


# ---- scheletro del gioco ------------------------------------------------------------------------------------------------------------
class Scheletro:
    """43 ossa. `t`, `r`: posa di riposo locale; `W0`, `P0`: rotazione e posizione di riposo nel mondo."""
    def __init__(s, ossa):
        s.nomi = [o['n'] for o in ossa]; s.n = len(ossa); s.p = np.array([o['p'] for o in ossa]); s.t = np.array([o['t'] for o in ossa], float); s.r = norm(np.array([o['r'] for o in ossa], float)); s.i = {n.replace('Bip01 ', ''): k for k, n in enumerate(s.nomi)}
        s.W0, s.P0 = s.fk(s.r[None], s.t[:1]); s.W0, s.P0 = s.W0[0], s.P0[0]
        s.gamba = np.linalg.norm(s.t[s.i['L Calf']]) + np.linalg.norm(s.t[s.i['L Foot']]); s.anca = s.P0[s.i['Pelvis'], 1]
    def fk(s, r, rad):
        """r: (F, 43, 4) rotazioni locali; rad: (F, 3) posizione del bacino. Ritorna rotazioni (quaternioni) e posizioni nel mondo."""
        W = np.empty_like(r); P = np.empty(r.shape[:-1] + (3,))
        for k in range(s.n):
            p = s.p[k]
            if p < 0: W[:, k] = r[:, k]; P[:, k] = rad
            else: W[:, k] = qmul(W[:, p], r[:, k]); P[:, k] = P[:, p] + qrot(W[:, p], s.t[k])
        return W, P
    def locali(s, W):
        r = np.empty_like(W)
        for k in range(s.n): r[:, k] = W[:, k] if s.p[k] < 0 else qmul(qinv(W[:, s.p[k]]), W[:, k])
        return norm(r)


def scheletro(quale='m'): return Scheletro(json.load(open(os.path.join(os.path.dirname(__file__), 'scheletri.json')))[quale])


# ---- registrazioni .glb (100STYLE e CMU): solo scheletro, posa di riposo a T con tutte le rotazioni nulle -----------------------------
class Registrazione:
    def __init__(s, nome):
        b = open(f'{MAT}glb/{nome}.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); dati = b[20 + n + 8:]
        def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(dati, '<f4', a['count'] * c, o).reshape(a['count'], c).astype(float)
        s.nome = nome; s.nomi = [x['name'] for x in j['nodes']]; s.i = {x: k for k, x in enumerate(s.nomi)}; N = len(s.nomi); s.p = np.full(N, -1)
        for k, x in enumerate(j['nodes']):
            for c in x.get('children', []): s.p[c] = k
        s.t = np.array([x.get('translation', [0, 0, 0]) for x in j['nodes']], float); an = j['animations'][0]; s.tempi = acc(an['samplers'][0]['input'])[:, 0]; F = len(s.tempi); s.fps = (F - 1) / (s.tempi[-1] - s.tempi[0])
        s.r = np.tile(np.array([0, 0, 0, 1.]), (F, N, 1)); s.rad = np.tile(s.t[0], (F, 1))
        for c in an['channels']:
            v = acc(an['samplers'][c['sampler']]['output']); k = c['target']['node']
            if c['target']['path'] == 'rotation': s.r[:, k] = norm(v)
            elif c['target']['path'] == 'translation' and s.p[k] < 0: s.rad = v
        s.cmu = 'lfemur' in s.i; s.F = F
        s.ordine = []; coda = [k for k in range(N) if s.p[k] < 0]
        while coda: k = coda.pop(0); s.ordine.append(k); coda += [c for c in range(N) if s.p[c] == k]
    def fk(s, a=0, b=None, passo=1):
        r = s.r[a:b:passo]; W = np.empty_like(r); P = np.empty(r.shape[:-1] + (3,))
        for k in s.ordine:
            p = s.p[k]
            if p < 0: W[:, k] = r[:, k]; P[:, k] = s.rad[a:b:passo]
            else: W[:, k] = qmul(W[:, p], r[:, k]); P[:, k] = P[:, p] + qrot(W[:, p], s.t[k])
        return W, P
    def riposo(s):
        P = np.zeros((len(s.p), 3))
        for k in s.ordine: P[k] = (0 if s.p[k] < 0 else P[s.p[k]]) + (s.t[k] if s.p[k] >= 0 else 0)
        return P


def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode('ascii')
