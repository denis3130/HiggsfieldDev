# fiale_attrezzi.py (gesti): anteprime e misure delle due mosse delle fiale con i pezzi veri. Solo letture dalle parti; tiene una copia leggera in anim/fiale_pezzi.pkl
import sys, os, pickle, json, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mosse import *
import parti_io, vedi as VD, cv2
from scipy.spatial import cKDTree
COPIA = os.path.join(QUI, 'fiale_pezzi.pkl'); GRUPPI = ('elmo', 'viso', 'busto', 'braccia', 'gambe', 'spalle', 'stoffe', 'armi', 'fiale')
SU = -58.4                                                          # visiera alzata nel gioco nuovo (config.visiera.su = -1.02 rad)
def pezzi():
    f = [os.path.join(parti_io.QUI, n + '.pkl') for n in GRUPPI]; k = [(x, os.path.getmtime(x)) for x in f if os.path.exists(x)]
    if os.path.exists(COPIA):
        a, p = pickle.load(open(COPIA, 'rb'))
        if a == k: return p
    p = [q for n in GRUPPI if os.path.exists(os.path.join(parti_io.QUI, n + '.pkl')) for q in parti_io.leggi(n) if not q.nome.startswith(('spa_cero', 'spa_stoppino', 'spa_moncherini'))]
    for q in p: q.tele = None
    pickle.dump((k, p), open(COPIA, 'wb'), protocol=5); return p
_P = None
def P_():
    global _P
    if _P is None: _P = pezzi()
    return _P
def posa(M, i, visiera=0.): f = pose_vedi(M, i); f['Visiera'] = (visiera, 0, 0); return f
def matrici(M, i, visiera=0.): return VD.matrici_posa(posa(M, i, visiera))
def nuvola(m, inizio=(), senza=(), passo=1):
    """vertici glTF nel mondo dei pezzi col nome che comincia cosi'"""
    o = {p.nome: SC.b2g(VD.deforma(p.V[::passo], {a: w[::passo] for a, w in p.W.items()}, m)) for p in P_() if p.nome.startswith(tuple(inizio)) and not p.nome.startswith(tuple(senza) or ('@',))}; return o
def vis(M, t):
    """angolo della visiera come la muove il gioco"""
    v = M.ev.get('visiera')
    if not v: return 0.
    a = np.clip((t - v[0]) / .55, 0, 1) if t < v[1] else np.clip(1 - (t - v[1]) / .34, 0, 1); x = 1 - a; q = 1. if x >= .72 else (lambda u: u * u * (3 - 2 * u))(x / .72); return SU * (1 - q)
def foglio2(M, via, t, viste=(180, 137, 29), w=230, h=300, alto=2.3, cy=1.05, cx=0., colonne=None, nudo=False, ss=2, solo=None, scia=True, centro=None):
    """una riga per vista, armatura vera, fiala nel pugno da prende a lascia/rompe, visiera come nel gioco. viste in gradi (0 = davanti, + = sua sinistra) o (az, el)"""
    pr, la = M.ev.get('prende', 9), M.ev.get('lascia', M.ev.get('rompe', 9)); righe = [[] for _ in viste]; R, P = M.mondo(); o = P['PresaD'] + ap(R['PresaD'], M.pos['Spada']) if hasattr(M, 'pos') else P['Spada']; pu = o + R['Spada'][..., 1] * .972
    for x in t:
        i = min(M.T - 1, int(round(x * M.fps))); mano = pr <= x < la; pz = [p for p in P_() if not (p.nome == 'fia_mano' and not mano) and not (p.nome == 'fia_2' and x >= pr) and (solo is None or p.nome.startswith(tuple(solo)))]
        c = (cx, 0, cy) if centro is None else tuple(SC.g2b(centro(i))); vv = [dict(az=v if np.ndim(v) == 0 else v[0], el=5 if np.ndim(v) == 0 else v[1], centro=c, alto=alto, nome=f'{x:.2f}') for v in viste]
        ims = VD.vedi(pz, None, vv, posa=posa(M, i, vis(M, x)), w=w, h=h, ritorna=True, ss=ss, corpo=False)
        for r, v, im in zip(righe, vv, ims):
            if scia: oo, de, su, av, foc, dist = VD._inquadra(v, w, h); q = SC.g2b(pu[max(0, i - int(.16 * M.fps)):i + 1]) - oo; z = q @ av; cv2.polylines(im, [np.round(np.stack([w / 2 + q @ de / z * foc, h / 2 - q @ su / z * foc], 1) * 8).astype(np.int32).reshape(-1, 1, 2)], False, (60, 170, 255), 1, cv2.LINE_AA, 3)
            r.append(im)
    VD.foglio([im for r in righe for im in r], via, colonne or len(t)); print(via)
BOCCA = np.array([0, 1.6565, .1555]); COLLO = .0385                       # punto delle labbra a riposo (glTF); orlo del collo dalla fiala: distanza dal centro del corpo lungo Y
def bocca_w(M): R, P = M.mondo(); return P['Head'] + ap(R['Head'] @ RB['Head'].T, BOCCA - PB['Head'])
def fiala_w(M):
    """centro e assi della fiala nel pugno, nel mondo (con lo scorrimento)"""
    R, P = M.mondo(); n = 'FialaMano' if 'FialaMano' in PB else 'PresaS'; o = P[n] if n not in getattr(M, 'pos', {}) else P['LeftHand'] + ap(R['LeftHand'], M.pos[n]); return o, R[n]
def collo_w(M): o, R = fiala_w(M); return o + R[..., 1] * COLLO, R[..., 1]
def dmin(A, B):
    """distanza minima (cm) tra due nuvole di punti"""
    A, B = [np.concatenate(list(v.values())) if isinstance(v, dict) else v for v in (A, B)]; return 100 * float(cKDTree(A).query(B)[0].min())
_TRI = {}
def _tri(p):
    if p.nome not in _TRI:
        t = []
        for f in p.F: f = list(f); t += [(f[0], f[k], f[k + 1]) for k in range(1, len(f) - 1)]
        _TRI[p.nome] = np.array(t, int)
    return _TRI[p.nome]
def guscio(m, inizio, senza=(), asse=None):
    """punti e normali (verso fuori) della superficie esterna dei pezzi: per misurare quanto un braccio ci entra. asse = (punto, punto) nel mondo attorno a cui «fuori» ha senso"""
    A, B = asse; u = B - A; L = u @ u; Ps, Ns, Nm = [], [], []
    for p in P_():
        if not p.nome.startswith(tuple(inizio)) or p.nome.startswith(tuple(senza) or ('@',)): continue
        V = SC.b2g(VD.deforma(p.V, p.W, m)); T = _tri(p); n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V); [np.add.at(N, T[:, k], n) for k in range(3)]; N = nz(N); q = A + np.clip((V - A) @ u / L, 0, 1)[:, None] * u; k = ((V - q) * N).sum(1) > 0; Ps.append(V[k]); Ns.append(N[k]); Nm += [p.nome] * int(k.sum())
    return np.concatenate(Ps), np.concatenate(Ns), np.array(Nm)
BRACCIO = ('bra_guanto', 'bra_scaglia', 'bra_nocca', 'bra_dorso', 'bra_polsino', 'bra_cannone_basso', 'bra_cin_basso', 'bra_coppa')
def entra(M, t, soglia=.4, corpo=('bus_', 'arm_vita', 'arm_arme', 'arm_borsa', 'gam_', 'fia_fondina', 'sto_colletto'), stampa=True):
    """per ogni istante: quanto (cm) mano e avambraccio sinistri entrano nel corpo e nell'elmo, e dove"""
    R, P = M.mondo(); out = []
    for x in t:
        i = min(M.T - 1, int(round(x * M.fps))); m = matrici(M, i, vis(M, x)); br = {n: v for n, v in nuvola(m, BRACCIO).items() if not n.endswith('_dx')}; riga = []
        for nome, ini, se, ax in (('corpo', corpo, ('bus_farsetto', 'bus_bretella', 'bus_scaglia'), (P['Hips'][i] - [0, .9, 0], P['Neck'][i] if 'Neck' in P else P['Head'][i])), ('elmo', ('elm_', 'vis_pelle'), ('elm_cuffia',), (P['Head'][i], P['Head'][i] + R['Head'][i][:, 1] * .16))):
            V, N, nm = guscio(m, ini, se, ax); k = cKDTree(V)
            for n, v in br.items():
                d, j = k.query(v); s = ((v - V[j]) * N[j]).sum(1); s = np.where(d < .035, s, 9); w = s.argmin()
                if s[w] < -soglia / 100: riga.append((round(float(-100 * s[w]), 1), n, nm[j[w]]))
        riga.sort(reverse=True); out.append((round(float(x), 2), riga[:4]))
    if stampa: [print('  entra', a, b) for a, b in out if b]; print('  liberi', [a for a, b in out if not b])
    return out
