# rev_piedi.py (animatore revisore): quanto striscia davvero il piede. Contatto = suola sotto 1 cm; si misura la strada (cm) del punto d'appoggio (tallone o punta, quello piu' basso) mentre tocca.
#   piedi(M, verso) -> per piede: [(inizio, fine, cm di striscio, cm netti)] . CLI: rev_piedi.py <gruppo> [Mosse] [prima]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chiavi import *
import rev_numeri as RN, mosse as MO, json
VERSO = dict(E_StrafeL=(1, 0), E_StrafeR=(-1, 0), E_WalkBack=(0, -1), StrafeL=(1, 0), StrafeR=(-1, 0), WalkBack=(0, -1))     # assi glTF: +x = sua sinistra
def _strada(M):
    """strada della mossa: quella calcolata, o quella salvata nei metadati (avanza / lato, un valore ogni 1/30 di secondo)"""
    st = getattr(M, 'strada', None)
    if st is not None and len(st) == M.T: return st
    st = np.zeros((M.T, 3)); f = lambda q: np.interp(M.t, np.linspace(0, M.dur, len(q)), q)
    if M.ev.get('avanza'): st[:, 2] = f(M.ev['avanza'])
    if M.ev.get('lato'): st[:, 0] = f(M.ev['lato'])
    return st
def piedi(M, nome='', alt=.010, minimo=.04):
    st = _strada(M); M = M.copia(); v = M.ev.get('vel')
    if v is not None and np.abs(st).max() < 1e-6: dx, dz = VERSO.get(nome, (0, 1)); st = np.stack([dx * abs(v) * M.t, 0 * M.t, dz * abs(v) * M.t], 1)
    M.p = M.p + st; R, P = M.mondo(); o = {}
    for l, L_ in LATO.items():
        tal = P[L_ + 'Foot'] + ap(R[L_ + 'Foot'], RB[L_ + 'Foot'].T @ (np.array([PB[L_ + 'Foot'][0], 0, PB[L_ + 'Foot'][2] - .055]) - PB[L_ + 'Foot'])); pu = P[L_ + 'ToeBase'] + ap(R[L_ + 'ToeBase'], RB[L_ + 'ToeBase'].T @ (np.array([PB[L_ + 'ToeBase'][0], 0, PB[L_ + 'ToeBase'][2] + .01]) - PB[L_ + 'ToeBase']))
        h = np.minimum(tal[:, 1], pu[:, 1]); c = h < alt; giu_t = tal[:, 1] <= pu[:, 1] + .004; giu_p = pu[:, 1] <= tal[:, 1] + .004; d = lambda q: np.linalg.norm(np.diff(q[:, [0, 2]], axis=0), axis=1) * 100; dt_, dp = d(tal), d(pu)
        s = np.where(giu_t[:-1] & giu_p[:-1], np.minimum(dt_, dp), np.where(giu_t[:-1], dt_, dp)); e = np.r_[False, c, False].astype(int); a, b = np.where(np.diff(e) == 1)[0], np.where(np.diff(e) == -1)[0]
        o[l] = [(round(i / M.fps, 2), round((j - 1) / M.fps, 2), round(float(s[i:j - 1].sum()), 1), round(100 * float(np.linalg.norm((pu[j - 1] - pu[i])[[0, 2]])), 1)) for i, j in zip(a, b) if j - i > minimo * M.fps]
    return o
def dove(M, l, t0, t1, nome=''):
    """fotogramma per fotogramma: quota di tallone e punta, passo orizzontale"""
    st = _strada(M); M = M.copia(); v = M.ev.get('vel')
    if v is not None and np.abs(st).max() < 1e-6: dx, dz = VERSO.get(nome, (0, 1)); st = np.stack([dx * abs(v) * M.t, 0 * M.t, dz * abs(v) * M.t], 1)
    M.p = M.p + st; R, P = M.mondo(); L_ = LATO[l]; h, k = M._suola(L_, R, P); q = P[L_ + 'ToeBase']
    for i in range(int(t0 * 60), min(M.T - 1, int(t1 * 60) + 1)): print('%.3f tallone %5.1f punta %5.1f  avampiede x %6.1f z %6.1f  passo %.2f cm' % (i / 60, 100 * h[i], 100 * k[i], -100 * q[i, 0], 100 * q[i, 2], 100 * np.linalg.norm((q[i + 1] - q[i])[[0, 2]])))
if __name__ == '__main__':
    g = sys.argv[1]; J = json.load(open(f'ws/mosse/{g}.json')); nomi = sys.argv[2].split(',') if len(sys.argv) > 2 and sys.argv[2] != 'tutte' else list(J); pr = 'prima' in sys.argv
    for n in nomi: M = RN.leggi_da(RN.PRIMA, g, n) if pr else MO.leggi(g, n); o = piedi(M, n); print('%-11s' % n, ' | '.join(l + ' ' + ' '.join(f'{a}-{b}: {s} ({r})' for a, b, s, r in o[l]) for l in 'SD'))
