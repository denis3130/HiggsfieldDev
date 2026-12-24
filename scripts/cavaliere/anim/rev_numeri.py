# rev_numeri.py (animatore revisore): numeri di una mossa, prima (copia) e dopo, sulle stesse misure. `rev_numeri.py <gruppo> [Mossa,Mossa]` confronta copie/animatore/mosse con ws/mosse
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chiavi import *
import mosse as MO
CAV_ = MO.CAV; PRIMA = os.path.join(CAV_, 'ws/_rev/prima')
def leggi_da(rad, g, n):
    v = MO.CAV; MO.CAV = rad
    try: return MO.leggi(g, n)
    finally: MO.CAV = v
def ang(A, B): return np.degrees(np.arccos(np.clip((np.einsum('...ij,...ij->...', A, B) - 1) / 2, -1, 1)))
OSSA = ('Hips', 'Spine', 'Head', 'LeftShoulder', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot')
def ceri(M):
    """distanza minima (cm) tra lama (dal pomo alla punta) o mano destra e i ceri, con l'istante"""
    b, a, _ = M.lama('D', -.14, 1.05); pt = b[:, None] + (a - b)[:, None] * np.linspace(0, 1, 40)[None, :, None]; o = (9., 0)
    for k in (1, 2, 3):
        F = stoppino(M, k); R, P = M.mondo(); giu = P['LeftShoulder'] * 0; base = F - .10 * R['Spine'][..., 1]
        for q in (F, .5 * (F + base), base):
            d = np.linalg.norm(pt - q[:, None], axis=-1).min(1); i = int(d.argmin()); o = min(o, (float(d[i]), i / M.fps))
    return round(100 * o[0], 1), round(o[1], 2)
def scatti(M):
    """scatto = quanto cambia la velocita' angolare da un fotogramma all'altro (gradi/fotogramma^2): il massimo, l'osso, l'istante"""
    R, _ = M.mondo(); o = []
    for n in OSSA:
        D = np.swapaxes(R[n][:-1], -1, -2) @ R[n][1:]; q = glb.quat(D); q = q * np.where(q[..., 3:] < 0, -1, 1); w = np.degrees(2 * q[..., :3]); j = np.linalg.norm(np.diff(w, axis=0), axis=1); i = int(j.argmax()); o.append((round(float(j[i]), 1), n, round((i + 1) / M.fps, 2)))
    return sorted(o)[::-1][:3]
def numeri(M, g=None):
    d = MO.difetti(M); o = {k: d[k] for k in ('pattina_S_cm', 'pattina_D_cm', 'sottoterra_S_cm', 'sottoterra_D_cm', 'polso_D_max', 'polso_S_max', 'gomito_D', 'gomito_S', 'lama_corpo_cm', 'lama_suolo_cm', 'giro_max_per_fotogramma', 'punta_max_m_s')}; o['ceri_cm'] = ceri(M); o['scatti'] = scatti(M)
    if g is not None: o['dalla_guardia'] = tuple((round(max(float(ang(M.L[n][i], g.L[n][0])) for n in OSSA), 2), round(100 * float(np.linalg.norm((M.p[i] - g.p[0]) * [1, 1, 1])), 1)) for i in (0, -1))
    return o
def confronta(gr, nomi=None, nuove=None, solo_diverse=False):
    import json; J = json.load(open(os.path.join(PRIMA, 'ws/mosse', gr + '.json'))); g1 = guardia().istante(0); g0 = leggi_da(PRIMA, 'passi', 'Guardia').istante(0)
    for n in (nomi or J):
        a = numeri(leggi_da(PRIMA, gr, n), g0); b = numeri(nuove[n] if nuove else MO.leggi(gr, n), g1); print(f'== {n}')
        for k in b: print('   %-24s %-52s %s' % (k, a.get(k), b[k]))
if __name__ == '__main__': confronta(sys.argv[1], sys.argv[2].split(',') if len(sys.argv) > 2 else None)
