"""Le armi viste in mano agli altri: gli stessi modelli della prima persona, alleggeriti e con pochi pezzi.
   /opt/lab/zombie_corpi/venv/bin/python -I strumenti/armi_mondo.py     scrive assets/armi/mondo.json (le texture sono quelle che ci sono gia')
Pezzi: «<arma>» e, se si cambia a mano, «<arma>_caricatore». I materiali tengono il nome di partenza."""
import base64, ctypes as C, json, os, sys
import numpy as np
from meshoptimizer._loader import lib

QUI = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(os.path.dirname(QUI), 'assets/armi')
ARMI = dict(pistola=(4200, 300), mitra=(5200, 500), pompa=(5200, 0), fucile=(5600, 500), coltello=(1100, 0))  # triangoli dell'arma, del caricatore
VIA = {'lente', 'lente2', 'cartuccia', 'vetro'}

def leggi(s, t): return np.frombuffer(base64.b64decode(s), t)
def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()

def apri(p):
    n = p['v']; q = leggi(p['pos']['b'], np.uint16).reshape(n, 4)[:, :3]; u = leggi(p['uv']['b'], np.uint16).reshape(n, 2)
    return q * np.array(p['pos']['s']) + np.array(p['pos']['o']), leggi(p['nor'], np.int8).reshape(n, 4)[:, :3] / 127., u * np.array(p['uv']['s']) + np.array(p['uv']['o']), leggi(p['idx'], np.uint32 if p.get('i32') else np.uint16).reshape(-1, 3).astype(np.int64)

def semplifica(tri, co, att, pesi, voluti):
    f = lib.meshopt_simplifyWithAttributes; f.restype = C.c_size_t; P = C.c_void_p; N = C.c_size_t; f.argtypes = [P, P, N, P, N, N, P, N, P, N, P, N, C.c_float, C.c_uint, P]
    I = np.ascontiguousarray(tri.reshape(-1), np.uint32); X = np.ascontiguousarray(co, np.float32); T = np.ascontiguousarray(att, np.float32); W = np.array(pesi, np.float32); L = np.zeros(len(X), np.uint8); d = np.zeros_like(I); e = C.c_float()
    n = f(d.ctypes.data, I.ctypes.data, len(I), X.ctypes.data, len(X), 12, T.ctypes.data, 4 * T.shape[1], W.ctypes.data, len(W), L.ctypes.data, voluti * 3, 1., 0, C.addressof(e)); return d[:n].reshape(-1, 3).astype(np.int64)

def quant(a):
    lo, hi = a.min(0), a.max(0); s = np.where(hi > lo, (hi - lo) / 65535., 1.); return np.clip(np.round((a - lo) / s), 0, 65535).astype(np.uint16), [float(x) for x in lo], [float(x) for x in s]

def scrivi(nome, m, P, N, U, T):
    usati, I = np.unique(T, return_inverse=True); I = I.reshape(-1); P, N, U = P[usati], N[usati], U[usati]; n = len(P); q, o, s = quant(P); u, uo, us = quant(U)
    return dict(n=nome, m=m, v=n, t=len(T), pos=dict(b=b64(np.c_[q, np.zeros(n, np.uint16)].astype(np.uint16)), o=o, s=s), nor=b64(np.c_[np.round(N * 127), np.zeros(n)].astype(np.int8)), uv=dict(b=b64(u), o=uo, s=us), idx=b64(I.astype(np.uint16)))

def main():
    ML, PZ, PT = [], [], {}
    for arma, (quanti, quantic) in ARMI.items():
        j = json.load(open(f'{A}/{arma}.json')); PT[arma] = {k: v for k, v in j.get('punti', {}).items() if k in ('bocca', 'espulsione', 'mirino_dietro')}; gruppi = {}
        for p in j['pezzi']:
            m = j['materiali'][p['m']]['nome']
            if p['n'] in VIA or m in VIA or m in ('ottone', 'rame', 'bossolo'): continue
            gruppi.setdefault((arma + ('_caricatore' if p['n'] == 'caricatore' and quantic else ''), p['m']), []).append(apri(p))
        tot = {}
        for (n, m), L in gruppi.items(): tot[n] = tot.get(n, 0) + sum(len(x[3]) for x in L)
        for (n, m), L in gruppi.items():
            b = np.cumsum([0] + [len(x[0]) for x in L]); P, N, U = (np.concatenate([x[k] for x in L]) for k in range(3)); T = np.concatenate([x[3] + b[i] for i, x in enumerate(L)]); voluti = int((quantic if n.endswith('_caricatore') else quanti) * len(T) / tot[n])
            if len(T) > voluti: T = semplifica(T, P, np.c_[N, U * 2], [.35] * 3 + [.6] * 2, voluti)
            d = j['materiali'][m]; k = next((i for i, x in enumerate(ML) if x['nome'] == d['nome']), -1)
            if k < 0: k = len(ML); ML.append(d)
            PZ.append(scrivi(n, k, P, N, U, T)); print(f'{n:22s} {d["nome"]:10s} {len(T):6d} tri {PZ[-1]["v"]:6d} v')
    json.dump(dict(formato='tdn1', nome='mondo', materiali=ML, pezzi=PZ, punti=PT), open(f'{A}/mondo.json', 'w'), separators=(',', ':'), ensure_ascii=False); print(os.path.getsize(f'{A}/mondo.json') // 1024, 'KB')

main()
