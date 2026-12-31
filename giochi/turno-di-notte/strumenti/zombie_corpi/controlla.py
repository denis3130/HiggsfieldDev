"""Controlla gli zombie finiti:  venv/bin/python -I controlla.py [cartella] : triangoli per livello, peso, 43 ossa, pesi che sommano a 255, texture, buchi nati dalla riduzione."""
import base64, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
import base


def leggi(b, tipo, k): return np.frombuffer(base64.b64decode(b), tipo).reshape(-1, k)


def livello(j, nome):
    """(punti, triangoli) di un livello, saldati dove si toccano."""
    P, T, n = [], [], 0
    for p in j['pezzi']:
        if p['n'] != nome or j['materiali'][p['m']]['nome'] == 'capelli': continue
        x = leggi(p['pos']['b'], np.uint16, 4)[:, :3] * np.array(p['pos']['s']) + p['pos']['o']; P.append(x); T.append(leggi(p['idx'], np.uint32 if p['i32'] else np.uint16, 3).astype(int) + n); n += len(x)
    P, T = np.concatenate(P), np.concatenate(T); _, primo, s = np.unique(np.round(P / 2e-4).astype(int), axis=0, return_index=True, return_inverse=True); return P[primo], s.reshape(-1)[T]


def bordi(P, T):
    """Punti medi e lunghezze dei lati aperti."""
    T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; e = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); u = u[c == 1]; return (P[u[:, 0]] + P[u[:, 1]]) / 2, np.linalg.norm(P[u[:, 0]] - P[u[:, 1]], axis=1), P[u]


def controlla(d, s):
    j = json.load(open(f'{d}/{s}.json')); G = []; t = [sum(p['t'] for p in j['pezzi'] if p['n'] == f'lod{i}') for i in range(3)]; file = [f'{s}.json'] + sorted({m[k] for m in j['materiali'] for k in ('colore', 'normale', 'orm') if m[k]}); mb = sum(os.path.getsize(f'{d}/{f}') for f in file) / 1e6
    if [o['n'] for o in j['ossa']] != list(base.OSSA): G.append('ossa diverse dal contratto')
    if t[0] > 7600 or mb > 2.6: G.append('troppo pesante')
    for p in j['pezzi']:
        w = leggi(p['skin']['w'], np.uint8, 4).astype(int).sum(1); i = leggi(p['skin']['i'], np.uint8, 4)
        if (w != 255).any() or i.max() > 42: G.append(f"pesi sbagliati in {p['n']}")
    P0, T0 = livello(j, 'lod0'); m0, _, e0 = bordi(P0, T0); orlo = cKDTree(np.concatenate([e0[:, 0] + (e0[:, 1] - e0[:, 0]) * k for k in np.linspace(0, 1, 9)])); B = []
    for i in (1, 2): m, l, _ = bordi(*livello(j, f'lod{i}')); k = orlo.query(m)[0] > (.012, .03)[i - 1]; B.append((round(float(l[k].sum()), 3), m[k].mean(0).round(2).tolist() if k.any() else None))
    lati = {f[len(s) + 1:-5]: Image.open(f'{d}/{f}').size[0] for f in file[1:]}; print(s, 'tri', t, 'MB', round(mb, 2), 'materiali', [m['nome'] for m in j['materiali']], lati, 'lati aperti nuovi (m, dove) lod1/lod2', B, '  <<< ' + '; '.join(G) if G else 'a posto', flush=True); return not G


if __name__ == '__main__':
    d = sys.argv[1] if len(sys.argv) > 1 else base.USCITA; esiti = [controlla(d, s) for s in base.SIGLE if os.path.exists(f'{d}/{s}.json')]; print(sum(esiti), 'su', len(esiti), 'a posto'); sys.exit(0 if all(esiti) else 1)
