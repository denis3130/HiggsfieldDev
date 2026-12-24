# spazio libero attorno alla spalla sinistra: dove arrivano elmo e visiera, viste dal riferimento dello spallaccio (a riposo), in tutte le pose, in tutte le mosse e con lo sguardo del gioco al limite.
#   from spalle_spazio import nuvola; N = nuvola() -> {gruppo: {posa: punti (n,3)}} ; distanza(V, N) -> per ogni posa il minimo in mm
import sys, os, json, glob, pickle; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np, parti_io as IO, vedi as VE, glb
from scipy.spatial import cKDTree
CAV = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); MEMO = os.path.join(CAV, 'ws/_spl_nuvola.pkl')
POSE = ['in_piedi', 'guardia', 'cammina', 'corsa', 'scatto', 'capriola', 'capriola2', 'carica', 'affondo', 'pesante_alto', 'pesante_basso', 'accovacciato', 'morte', 'a_terra', 'testa_sx', 'testa_dx', 'testa_giu', 'testa_su']
def campiona(p, passo=.006):
    T = VE.triangoli(p)[0]; T = T[p.tipo[VE.triangoli(p)[2]] < 2]; q = p.V[T]; A = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) / 2; n = np.maximum(1, np.ceil(A / passo ** 2)).astype(int); i = np.repeat(np.arange(len(T)), n); g = np.random.default_rng(0); u = g.random((len(i), 2)); s = u.sum(1) > 1; u[s] = 1 - u[s]; B = np.stack([1 - u.sum(1), u[:, 0], u[:, 1]], 1); P = np.einsum('ij,ijk->ik', B, q[i]); P = np.r_[p.V[np.unique(T)], P]; return P
def rel(M, a, b='LeftSpallaccio'):
    """porta un punto dell'osso a (a riposo) nel riferimento a riposo di b"""
    return np.linalg.inv(M[b]) @ M[a]
def _app(A, P): return P @ A[:3, :3].T + A[:3, 3]
def mosse():
    for f in sorted(glob.glob(os.path.join(CAV, 'ws/mosse/*.json'))):
        g = os.path.basename(f)[:-5]
        if g.startswith(('_', 'spento')): continue
        J = json.load(open(f)); Z = np.load(f[:-5] + '.npz'); C = {}
        for k in Z.files: a, t, o = k.split('|'); C.setdefault(a, {}).setdefault(t, {})[o] = Z[k]
        for n in J: yield n, J[n]['fps'], C[n]
def sguardo(M_, posa, yaw, alto, S):
    """come fa il gioco (_giraTesta): collo e testa verso una direzione nel riferimento del petto"""
    from scipy.spatial.transform import Rotation as R
    q = {n: x for n, x in posa['_quat'].items()}; G = S['genitore']; loc = lambda n: q[n] if n in q else glb.quat(S['R'][G[n]].T @ S['R'][n]); qn, qh = R.from_quat(loc('neck')), R.from_quat(loc('Head')); v = np.array([np.sin(yaw) * np.cos(alto), np.sin(alto), np.cos(yaw) * np.cos(alto)]); w = (qn * qh).apply([0, 0, 1.]); ax = np.cross(w, v); s = np.linalg.norm(ax); an = np.arctan2(s, w @ v); q2 = R.from_rotvec(ax / (s + 1e-12) * an); fr = lambda k: R.from_rotvec(q2.as_rotvec() * k); q['neck'] = (fr(.4) * qn).as_quat(); q['Head'] = (fr(.6) * qh).as_quat(); return dict(posa, _quat=q)
def nuvola(rifai=False):
    if os.path.exists(MEMO) and not rifai: return pickle.load(open(MEMO, 'rb'))
    E = {p.nome: p for p in IO.leggi('elmo')}; te = np.concatenate([campiona(E[n]) for n in ('elm_coppo', 'elm_cordone')]); vi = campiona(E['elm_visiera']); te = te[te[:, 0] > -.05]; o = dict(pose={}, mosse={}, sguardi={}); S = VE.scheletro(); VE._carica_pose()
    def metti(gr, n, M): P = np.r_[_app(rel(M, 'Head'), te), _app(rel(M, 'Visiera'), vi)]; k = (P[:, 2] < 1.80) & (P[:, 0] > .02); o[gr][n] = P[k].astype(np.float32)
    for po in POSE: metti('pose', po, VE.matrici_posa(po))
    for n, fps, C in mosse():
        T = len(next(iter(C['q'].values()))); 
        for t in range(0, T, max(1, int(fps / 12))): metti('mosse', f'{n}@{t / fps:.2f}', VE.matrici_posa(dict(_quat={b: v[t] for b, v in C['q'].items()})))
    gu = None
    for n, fps, C in mosse():
        if n in ('Guardia', 'StrafeL', 'Walk'):
            po = dict(_quat={b: v[0] for b, v in C['q'].items()})
            for y in (-1.05, -.5, 0, .35, .7, 1.05):
                for a in (-.42, -.2, 0, .3): metti('sguardi', f'{n} y{np.degrees(y):.0f} a{np.degrees(a):.0f}', VE.matrici_posa(sguardo(None, po, y, a, S)))
    pickle.dump(o, open(MEMO, 'wb')); return o
def distanza(V, N, gruppi=('pose', 'mosse', 'sguardi')):
    k = cKDTree(V); o = {}
    for g in gruppi: o[g] = {n: (round(float(k.query(P)[0].min()) * 1000, 1) if len(P) else 999.) for n, P in N[g].items()}
    return o
if __name__ == '__main__':
    import time; t0 = time.time(); N = nuvola('rifai' in sys.argv); print({g: len(x) for g, x in N.items()}, round(time.time() - t0, 1), 's')
    # pianta: per ogni quota z e direzione dal collo, fin dove arriva l'elmo (cm dall'asse (0,-.036))
    az = np.radians(np.arange(-70, 91, 10)); 
    for g in N:
        P = np.concatenate(list(N[g].values())); a = np.arctan2(P[:, 1] + .036, P[:, 0]); r = np.hypot(P[:, 0], P[:, 1] + .036)
        print(g); print('  z\\az ', *(f'{np.degrees(x):5.0f}' for x in az))
        for z in np.arange(1.56, 1.72, .02): m = np.abs(P[:, 2] - z) < .01; print(f'  {z:.2f}', *(f'{100 * r[m & (np.abs(a - x) < .087)].max():5.1f}' if (m & (np.abs(a - x) < .087)).any() else '    -' for x in az))
