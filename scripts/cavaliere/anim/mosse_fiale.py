# mosse_fiale.py (gesti): Cura (beve una fiala) e Accendi (la rompe sulla lama e ci passa sopra il palmo). `python anim/mosse_fiale.py` salva il gruppo «fiale».
# Fiale(Fuoco) aggiunge la mano sinistra guidata da chiavi in riferimenti diversi (petto, fondina, testa, lama), la fiala che passa davvero dalla fondina al pugno e la spada per chiavi nel mondo.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mosse_fuoco import *
import mosse_fuoco as MF
from mosse_fuoco import _guardia1, _giro, _ris, _risolvi2
from chiavi import _pend, _orient
MF._orient = _orient
OP_ = np.array(OFF['PresaS']); FM = 'FialaMano' if 'FialaMano' in PB else None
FIALA = np.array(PB['Fiala2']) if 'Fiala2' in PB else np.array([.148, 1.030, .174]); FIALA_Y = np.array(RB['Fiala2'][:, 1]) if 'Fiala2' in PB else np.array([0, 1., 0])
def mano(dita, palmo, assi=FL):
    """orientamento della mano sinistra (osso) da: dove puntano le dita (polso->nocche) e dove guarda il palmo. Assi delle chiavi (x destra, y su, z avanti)"""
    y = nz(np.asarray(dita, float) * assi); z = np.asarray(palmo, float) * assi; z = nz(z - y * (z @ y)); return np.stack([np.cross(y, z), y, z], 1)
POLLICE = 'LeftHandThumb1'; APRE = 31.                                                                               # gradi: il pollice a riposo sta 4 cm davanti al palmo; girato cosi' alla base si stende di lato e il palmo puo' toccare davvero un piano
def palmo_aperto(w): return attorno(np.broadcast_to(nz(np.array([-.72, -.69, 0.])), (len(np.atleast_1d(w)), 3)), np.radians(APRE) * np.atleast_1d(w))
def _rot(ch):
    """quaternioni in fila senza cambi di segno lungo le chiavi, per ogni fotogramma: (chiavi, T, 4)"""
    q = np.array(ch); 
    for k in range(1, len(q)): q[k] *= np.where((q[k] * q[k - 1]).sum(-1, keepdims=True) < 0, -1, 1)
    return q
class Fiale(Fuoco):
    sin = None; gom = None; mondo_spada = None; fiala = None; ospita = None
    # chiavi della sinistra: (t, riferimento, punto, mano 3x3[, freno[, appiglio]]). appiglio = punto della mano (assi dell'osso) che va nel punto; di norma il centro della presa
    def riferimenti(s, M):
        RP, O = mondoP(M); R, P = M.mondo(); o = P['PresaD'] + ap(R['PresaD'], M.pos['Spada']) if hasattr(M, 'pos') else P['Spada']; I = np.broadcast_to(np.eye(3), (M.T, 3, 3))
        return dict(petto=(RP, O), bacino=(R['Hips'] @ RB['Hips'].T, P['Hips'] - ap(R['Hips'] @ RB['Hips'].T, PB['Hips'])), testa=(R['Head'] @ RB['Head'].T, P['Head'] - ap(R['Head'] @ RB['Head'].T, PB['Head'])), lama=(R['Spada'], o), mondo=(I, 0 * O))
    def _chiave_w(s, rif, k):
        """una chiave come posizione (centro della presa) e orientamento nel mondo per ogni fotogramma"""
        t, r, pu, H = k[:4]; ag = np.asarray(k[5] if len(k) > 5 and k[5] is not None else OP_, float); RR, OO = rif[r]; q = np.asarray(pu, float); q = q * FL if r in ('petto', 'mondo') else q
        Hw = RR @ np.asarray(H, float); W = OO + ap(RR, np.broadcast_to(q, OO.shape)) - ap(Hw, np.broadcast_to(ag, OO.shape)); return W + ap(Hw, np.broadcast_to(OP_, OO.shape)), Hw
    def _sinistra(s, M, x):
        rif = s.riferimenti(M); RP, O = rif['petto']; Rt = np.swapaxes(RP, -1, -2); t = np.array([k[0] for k in s.sin], float); fr = [k[4] if len(k) > 4 and k[4] is not None else 1. for k in s.sin]; C, Q = [], []
        for k in s.sin: c, h = s._chiave_w(rif, k); C.append(ap(Rt, c - O)); Q.append(glb.quat(Rt @ h))
        C = np.array(C); Q = _rot(Q); i = np.clip(np.searchsorted(t, x, 'right') - 1, 0, len(t) - 2); j = np.arange(len(x)); h = (t[i + 1] - t[i])[:, None]; u = np.clip((x - t[i])[:, None] / h, 0, 1)
        def H(Y): d = _pend(t, Y, fr); return Y[i, j] * (2 * u ** 3 - 3 * u ** 2 + 1) + d[i, j] * h * (u ** 3 - 2 * u ** 2 + u) + Y[i + 1, j] * (-2 * u ** 3 + 3 * u ** 2) + d[i + 1, j] * h * (u ** 3 - u ** 2)
        c, q = H(C), nz(H(Q))
        if s.liscia_S: c = gaussian_filter1d(c, s.liscia_S * s.fps, axis=0, mode='nearest')
        Hw = RP @ glb.mat(q); Cw = O + ap(RP, c); return Cw, Hw
    liscia_S = 0.
    def _braccia(s, M, x, T, posto):
        M = super()._braccia(M, x, T, posto)
        if s.palmo: M.L[POLLICE] = palmo_aperto(num(s.palmo, x)[:, 0]) @ M.L[POLLICE]
        if s.sin is None: return M
        base = {n: M.L[n].copy() for n in MANO['S']}; Cw, Hw = s._sinistra(M, x)
        for giro in range(2 if s.ospita else 1):
            if giro: Cw, Hw = s.ospita(M, x, Cw, Hw)
            for n in MANO['S']: M.L[n] = base[n].copy()
            W = Cw - ap(Hw, np.broadcast_to(OP_, Cw.shape)); RP, O = mondoP(M); s._spalla(M, 'S', W + Hw[..., 1] * .075, s.kspalla); M._due_ossa('LeftArm', 'LeftForeArm', 'LeftHand', W, ap(RP, sfera(s.gom, x) * FL), Hw, np.ones(T))
        M.polso_S = np.degrees(np.arccos(np.clip(np.einsum('tij,ij->tj', M.L['LeftHand'], np.eye(3))[:, 1] * 0 + (np.swapaxes(LOC['LeftHand'], -1, -2) @ M.L['LeftHand'])[:, 1, 1], -1, 1))); _, tw = _giro(M.L['LeftHand'], 'LeftHand'); M.giro_S = np.degrees(tw); G_ = attorno(np.broadcast_to(nz(OFF['LeftHand']), (T, 3)), tw * s.torce); M.L['LeftForeArm'] = M.L['LeftForeArm'] @ G_; M.L['LeftHand'] = np.swapaxes(G_, -1, -2) @ M.L['LeftHand']
        if FM and s.fiala: s._fiala(M, x)
        return M
    torce = .5; kspalla = .6; palmo = None                                                                            # palmo = [(t, 0..1)]: quanto il pollice sta di lato, in piano col palmo (mano aperta appoggiata) invece che davanti
    def _fiala(s, M, x):
        """la fiala nel pugno: al momento della presa sta ESATTAMENTE dove stava nella fondina, poi in `dt` secondi scivola nella presa piena. fiala = (prende, dt[, chiavi di quanto scorre in piu' verso il pollice])"""
        t0, dt = s.fiala[:2]; i = min(M.T - 1, int(round(t0 * s.fps))); R, P = M.armatura().mondo(); L0 = R['LeftHand'][i].T @ R['Fiala2'][i]; p0 = R['LeftHand'][i].T @ (P['Fiala2'][i] - P['LeftHand'][i]); w = sm((x - t0) / dt); M.L[FM] = slerpR(np.broadcast_to(L0, (M.T, 3, 3)), np.broadcast_to(LOC[FM], (M.T, 3, 3)), w); sc = num(s.fiala[2], x) if len(s.fiala) > 2 else np.zeros((M.T, 1)); po = dict(getattr(M, 'pos', {})); po[FM] = p0 * (1 - w)[:, None] + (OFF[FM] + LOC[FM][:, 1] * sc) * w[:, None]; M.pos = po
_GS = None
def guardia_S():
    """la mano sinistra della guardia di adesso, nel petto: (centro della presa in assi delle chiavi, mano 3x3, direzione del gomito). Cosi' se la guardia cambia basta rilanciare"""
    global _GS
    if _GS is None: g = _guardia1(); RP, O = mondoP(g); R, P = g.mondo(); Rt = RP[0].T; H = R['LeftHand'][0]; C = P['LeftHand'][0] + H @ OP_; a, e, w = [P['Left' + k][0] for k in ('Arm', 'ForeArm', 'Hand')]; u = nz(w - a); _GS = ((Rt @ (C - O[0])) * FL, Rt @ H, tuple((Rt @ nz(e - a - u * ((e - a) @ u))) * FL))
    return _GS
def guardia_spada():
    """pugno destro e direzione della lama della guardia, nel mondo (assi delle chiavi), e il filo nel petto"""
    g = _guardia1(); R, P = g.mondo(); RP, O = mondoP(g); return tuple(P['PresaD'][0] * FL), tuple(R['Spada'][0][:, 1] * FL), tuple((RP[0].T @ R['Spada'][0][:, 2]) * FL)
def spada_nel_mondo(K, punti_, dirs):
    """la spada per chiavi nel mondo (pugno, direzione), radice compresa"""
    def cad(M, x, Cw, yw): r = M.radice if hasattr(M, 'radice') else 0; return num(punti_, x) * FL + r, sfera(dirs, x) * FL
    K.cad = cad
def finito(M):
    """rifinisci (inizio e fine esattamente sulla guardia) senza perdere la traccia di posizione della fiala nel pugno"""
    p = getattr(M, 'pos', {}).get(FM); M = rifinisci(M)
    if p is not None: w = sm((M.t - M.dur + .12) / .12)[:, None]; M.pos[FM] = p * (1 - w) + OFF[FM] * w
    return M
def dir_(az, el): a, e = math.radians(az), math.radians(el); return (math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e))
# ------------------------------------------------------------------ Cura
def corpo_cura(K):
    gp, gd, _ = guardia_spada()
    K.B = [(0, G['B']), (.16, (23, 7, -2, -11)), (.36, (24, 9, -3, -12.5)), (.62, (16, 5, -1, -10.5)), (.92, (10, 0, 0, -9.5)), (1.06, (8, -4, 1, -12)), (1.20, (8, -4.5, 1, -12.6)), (1.32, (4, 1, -1, -11.5)), (1.48, (10, 4, -1, -11.5)), (1.85, G['B'])]
    K.P = [(0, G['P']), (.14, (31, 14, -3)), (.36, (33, 17, -6)), (.62, (18, 8, -2)), (.90, (2, -3, 1)), (1.06, (-6, -13, 3)), (1.20, (-7, -14.5, 3.5)), (1.35, (-16, -2, -3)), (1.48, (-10, 6, -4)), (1.85, G['P'])]
    K.anca = [(0, (.005, 0)), (.36, (0, .0)), (.92, (.005, .02)), (1.06, (.005, .045)), (1.20, (.005, .05)), (1.36, (-.01, .02)), (1.85, (.005, 0))]
    K.testa = [(0, (0, 0, 0)), (.12, (-30, 20, -3)), (.36, (-36, 28, -4)), (.56, (-18, 12, -2)), (.80, (-2, -2, 0)), (.92, (2, -7, 1)), (1.06, (3, -16, 2)), (1.20, (3, -18, 2)), (1.36, (-6, -2, -2)), (1.52, (-4, 5, 0)), (1.85, (0, 0, 0))]; K.sguardo = [(0, .85), (.14, .15), (1.36, 0), (1.65, .7), (1.85, .85)]
    spada_nel_mondo(K, [(0, gp), (.36, (.36, .84, .0)), (.92, (.37, .88, .0)), (1.06, (.375, .875, -.02)), (1.20, (.378, .872, -.024)), (1.42, (.36, .855, .0)), (1.85, gp)], [(0, gd), (.36, (.45, -.42, .78)), (.92, (.50, -.48, .72)), (1.06, (.52, -.52, .68)), (1.20, (.52, -.54, .66)), (1.42, (.47, -.42, .77)), (1.85, gd)])
    K.M = [(0, G['M'])]; K.L = [(0, G['L'])]; K.S = [(0, G['S'])]; K.poli['D'] = [(0, GPD)]; K.kpolo = 3.; piedi_g(K, 'S'); piedi_g(K, 'D')
BOCCA = np.array([0, 1.6565, .1555]); COLLO = .0385                                                                  # labbra (a riposo, glTF) e orlo del collo della fiala (dal centro del corpo, lungo il suo asse)
PESCA = [[(-.24, .04), (-.10, -.02), (0, .85), (.10, 1.05)], [(-.24, .04), (-.10, .10), (0, 1.05)], [(-.24, .20), (-.10, .60), (0, 1.05)], [(-.24, .35), (-.10, .95), (0, 1.05)], [(-.24, .35), (-.10, 1.0), (0, 1.05)]]                # chiusura delle dita alla fondina (tempo dalla presa): pollice, indice e medio pescano la fiala, anulare e mignolo sono gia' raccolti, cosi' non entrano nella falda
def appiglio_collo(su): return OFF[FM] + LOC[FM][:, 1] * (COLLO + su)
def alla_bocca(az, el, ro, gap=.004):
    """(punto, mano) nella testa: il collo della fiala alle labbra. az, el = da dove arriva (gradi, fondo alzato con el), ro = giro del pugno attorno alla fiala"""
    a, e, r = (math.radians(v) for v in (az, el, ro)); d = np.array([math.sin(a) * math.cos(e), -math.sin(e), -math.cos(a) * math.cos(e)]); z0 = nz(np.cross(d, [0, 1., .1])); x0 = np.cross(d, z0); return tuple(BOCCA - d * gap), terna(d, z0 * math.cos(r) + x0 * math.sin(r)) @ LOC['PresaS'].T
PRESA_H = mano((.85, -.14, .51), (.49, -.13, -.86)); ARRIVO_H = mano((.80, -.27, .53), (.51, -.13, -.85)); SOPRA = .041; SU0 = float((OFF[FM] - OP_) @ LOC[FM][:, 1]) if FM else .032; SPINTA = .0425 - SU0; AVANTI = np.array([.0, .0, .007])                              # la mano alla fondina: dita verso destra, pollice in su, il pugno chiude sul collo (4 cm sopra il centro della fiala) per restare fuori da falda e cosciale; per bere il centro della fiala sta 4,25 cm fuori dal centro del pugno, dalla parte del pollice, cosi' si vede (SPINTA = quanto manca rispetto a dov'e' l'osso FialaMano, SU0)
def cura():
    K = Fiale(1.85); corpo_cura(K); cg, hg, gg = guardia_S(); ac = appiglio_collo(SPINTA + .002); f = tuple(FIALA); ap_ = lambda giu: OP_ - LOC['PresaS'][:, 1] * giu
    b0, b1, b2, b3 = [alla_bocca(-28, e, -168) for e in (-44, -27, -13, -8)]
    K.sin = [(0, 'petto', tuple(cg), hg), (.25, 'bacino', (f[0] + .040, f[1] + .035, f[2] + .060), ARRIVO_H, None, ap_(SOPRA)), (.36, 'bacino', tuple(FIALA + AVANTI), PRESA_H, 0, ap_(SOPRA)), (.47, 'bacino', (f[0] + .010, f[1] + .10, f[2] + .045), mano((.90, -.12, .42), (.38, -.10, -.92)), None, ap_(SOPRA * .6)),
             (.65, 'petto', (-.10, .02, .34), mano((.95, .20, .20), (.20, -.45, -.87))), (.80, 'testa', (.03, 1.585, .290), b0[1], None, ac), (.93, 'testa', *b1, None, ac), (1.06, 'testa', *b2, None, ac), (1.20, 'testa', *b3, .3, ac),
             (1.28, 'petto', (-.21, .20, .43), mano((.55, .25, .80), (.35, -.93, .10))), (1.36, 'petto', (-.47, .11, .43), mano((-.20, .0, .98), (.30, -.95, .05))), (1.47, 'petto', (-.64, -.11, .25), mano((-.80, -.35, .48), (.05, -.85, -.52))), (1.85, 'petto', tuple(cg), hg)]
    K.gom = [(0, gg), (.36, (-.84, -.03, -.54)), (.62, (-.85, -.45, -.1)), (.80, (-.88, -.25, .35)), (.93, (-.86, -.10, .50)), (1.06, (-.86, -.04, .50)), (1.20, (-.87, .0, .48)), (1.36, (-.80, -.50, .05)), (1.50, (-.50, -.60, -.60)), (1.85, gg)]
    g0 = G['manoS']; pesca = [[(.36 + t, v) for t, v in l] for l in PESCA]                          # a .58 il pollice fa saltare il tappo (il suono del gioco e' li')
    K.chiude['S'] = [(0, 1)]; K.chiude[('S', 'dita')] = [[(0, g0)] + l + ([(.48, 1.05), (.53, 1.05), (.585, .45), (.68, 1.05)] if j == 0 else [(.48, 1.05)]) + [(1.31, 1.05), (1.37, .24), (1.45, .10), (1.64, .24), (1.85, g0)] for j, l in enumerate(pesca)]; K.fiala = (.36, .36, [(0, SPINTA), (1.85, SPINTA)])
    M = finito(K.costruisci()); M.ev.update(prende=.36, visiera=[.42, 1.42], effetto=1.05, lascia=1.36, cancel=1.38, dist=0.); M.fps_uscita = 60; return M
# ------------------------------------------------------------------ Accendi
_GU = None
def _guanto():
    """i punti della manopola sinistra (anim/fiale_guanto.npz). Se il file manca, o i guanti in ws/parti/braccia.pkl sono piu' nuovi, se lo rifa' da solo con fiale_guanto.py"""
    global _GU
    if _GU is None:
        f, g = os.path.join(QUI, 'fiale_guanto.npz'), os.path.join(QUI, '..', 'ws', 'parti', 'braccia.pkl')
        if not os.path.exists(f) or (os.path.exists(g) and os.path.getmtime(g) > os.path.getmtime(f)): import subprocess; subprocess.run([sys.executable, os.path.join(QUI, 'fiale_guanto.py')], check=True)
        z = np.load(f); _GU = z['livelli'], z['V0'].astype(float), z['D'].astype(float), z['DP'].astype(float)
    return _GU
SPES = lambda y: np.interp(y, [.09, .2, .575, .58, .9, .972], [.0056, .0056, .0052, .0026, .0020, .0016])                       # mezzo spessore della lama (con lo stoppino nello sguscio fino a 57 cm) e mezza larghezza, lungo la lama dal pugno
LARG = lambda y: np.interp(y, [.09, .2, .5, .7, .85, .93, .96, .972], [.0268, .0261, .021, .0185, .0147, .0112, .0088, .002])
def guanto(ch, pa):
    """i punti del guanto per le cinque chiusure (pollice, indice, medio, anulare, mignolo) e il pollice steso di pa"""
    li, V0, D, DP = _guanto(); V = V0.copy()
    for f, c in enumerate(ch):
        c = min(max(c, li[0]), li[-1]); k = min(len(li) - 2, int(np.searchsorted(li, c, 'right') - 1)); u = (c - li[k]) / (li[k + 1] - li[k]); d = lambda A: A[k] * (1 - u) + A[k + 1] * u
        V += d(D[f]) if f else d(D[0]) * (1 - pa) + d(DP) * pa
    return V
def luce(M, Cw, Hw, chiude, palmo):
    """per ogni fotogramma la distanza minima (m) tra guanto e piatto della lama, dalla parte alta (-X della spada); 9 se il guanto non sta sopra la lama. chiude (T,5), palmo (T)"""
    R, P = M.mondo(); o = P['PresaD'] + ap(R['PresaD'], M.pos['Spada']); Rs = R['Spada']; h = np.full(M.T, 9.); W = Cw - ap(Hw, np.broadcast_to(OP_, Cw.shape))
    for i in range(M.T):
        if np.linalg.norm(Cw[i] - o[i] - Rs[i][:, 1] * np.clip((Cw[i] - o[i]) @ Rs[i][:, 1], .05, 1.)) > .30: continue
        q = (guanto(chiude[i], palmo[i]) @ Hw[i].T + W[i] - o[i]) @ Rs[i]; g = (np.abs(q[:, 2]) < LARG(q[:, 1]) + .002) & (q[:, 1] > .10) & (q[:, 1] < .974)
        if g.any(): h[i] = (-q[g, 0] - SPES(q[g, 1])).min()
    return h
def sulla_lama(K, peso, veglia, gioco=((0, .0015),)):
    """tiene il guanto appoggiato al piatto: peso = [(t, 0..1)] quanto segue la lama; veglia = [(t, 0..1)] quando la mano, anche libera, non puo' entrarci; gioco = [(t, metri)] luce tra guanto e lama (di piu' quando sotto il palmo c'e' ancora la fiala)"""
    def f(M, x, Cw, Hw):
        h = luce(M, Cw, Hw, np.stack([num(c, x)[:, 0] for c in K.chiude[('S', 'dita')]], 1), num(K.palmo, x)[:, 0] if K.palmo else 0 * x); w, ve, gi = num(peso, x)[:, 0], num(veglia, x)[:, 0], num(list(gioco) + [(99, gioco[-1][1])], x)[:, 0]; c = np.where(h > 5, 0, gi - h); c = np.where(c > 0, c * ve, c * w); cs = gaussian_filter1d(c, .8, mode='nearest'); cs = np.maximum(cs, np.where(c > 0, c, -9) - .001); M.corr = cs; Rs = M.mondo()[0]['Spada']; return Cw - Rs[..., 0] * cs[:, None], Hw
    K.ospita = f
UNO = np.ones(3)
def accendi():
    K = Fiale(1.60); cg, hg, gg = guardia_S(); f = tuple(FIALA); ap_ = lambda giu: OP_ - LOC['PresaS'][:, 1] * giu
    K.B = [(0, G['B']), (.14, (23, 7, -2, -11)), (.28, (24, 8, -3, -12)), (.45, (20, 3, 0, -8.5)), (.56, (18, 7, 0, -11.5)), (.66, (12, 6, 0, -11)), (.80, (2, 4, 1, -9.5)), (.94, (-8, 2, 1, -10)), (1.02, (-13, 4, 0, -13)), (1.10, (12, 7, 0, -13)), (1.17, (28, 9, 1, -12.5)), (1.27, (32, 9, 2, -12)), (1.60, G['B'])]
    K.P = [(0, G['P']), (.12, (32, 14, -3)), (.28, (34, 16, -6)), (.45, (24, 3, -1)), (.56, (18, 13, -2)), (.66, (8, 9, -1)), (.80, (-12, 3, 2)), (.94, (-32, -1, 3)), (1.02, (-42, 3, 4)), (1.10, (4, 9, 1)), (1.17, (42, 13, -2)), (1.26, (52, 14, -3)), (1.38, (46, 14, -2)), (1.60, G['P'])]
    K.M = [(0, G['M']), (.16, (.31, -.25, .28)), (.30, (.22, -.13, .355)), (.38, (.15, -.10, .375)), (.46, (.085, -.095, .375)), (.55, (.080, -.100, .375)), (.585, (.083, -.118, .372)), (.66, (.110, -.112, .365)), (.80, (.22, -.11, .31)), (.94, (.345, -.10, .245)), (1.02, (.29, -.08, .30)), (1.065, (.20, -.07, .385)), (1.10, (.19, -.10, .47)), (1.135, (.30, -.12, .48)), (1.17, (.43, -.14, .36)), (1.24, (.49, -.18, .22)), (1.34, (.44, -.29, .13)), (1.46, (.32, -.345, .17)), (1.60, G['M'])]
    K.L = [(0, G['L']), (.16, (-.42, .06, .90)), (.30, (-.52, .22, .83)), (.38, (-.74, .24, .63)), (.46, (-.985, .13, .10)), (.55, (-.985, .14, .08)), (.585, (-.99, .10, .07)), (.66, (-.985, .13, .09)), (.80, (-.985, .10, .12)), (.92, (-.985, .068, .14)), (.97, (-.98, .115, .02))] + [(t, dir_(a_, e_)) for t, a_, e_ in ((1.02, -101, 7), (1.055, -96, 12), (1.085, -68, 22), (1.11, -28, 26), (1.135, 14, 22), (1.16, 48, 14), (1.20, 70, 8), (1.26, 75, 0), (1.36, 58, -8), (1.47, 25, -9))] + [(1.60, G['L'])]
    K.S = [(0, G['S'])]; K.poli['D'] = [(0, GPD), (.18, (.72, -.66, -.2)), (.45, (.80, -.55, -.15)), (.66, (.80, -.55, -.2)), (.94, (.62, -.55, -.75)), (1.04, (.75, -.55, -.45)), (1.10, (.75, -.65, -.1)), (1.20, (.65, -.65, -.4)), (1.34, GPD), (1.60, GPD)]; K.kpolo = 4.; K.filo_w = ([(0, 0), (.16, 0), (.40, 1), (.99, 1), (1.07, 0), (1.60, 0)], [(0, (0, 0, 1)), (1.60, (0, 0, 1))])
    # sinistra: fondina, su, giu' di colpo sul piatto, palmo aperto fino in punta, poi si apre di fianco
    A = lambda y, z: np.array([0, y, z]); H = lambda d, p=(1, 0, 0): mano(d, p, UNO); h0, h1, h3 = H((0, -.80, .60)), H((0, -.74, .67)), H((0, .46, .89))
    K.sin = [(0, 'petto', tuple(cg), hg), (.19, 'bacino', (f[0] + .035, f[1] + .035, f[2] + .055), ARRIVO_H, None, ap_(SOPRA)), (.28, 'bacino', tuple(FIALA + AVANTI), PRESA_H, 0, ap_(SOPRA)), (.37, 'bacino', (f[0] - .01, f[1] + .13, f[2] + .10), mano((.80, .05, .60), (.42, -.60, -.68)), None, ap_(SOPRA * .5)),
             (.48, 'lama', (-.170, .190, .0), H((0, -.80, .60), (.95, .0, -.30)), .3, A(.085, .045)), (.54, 'lama', (-.055, .195, .0), h0, None, A(.085, .045)), (.56, 'lama', (-.008, .195, .0), h0, 0, A(.085, .045)),
             (.62, 'lama', (-.006, .225, .0), h1, None, A(.072, .030)), (.72, 'lama', (-.006, .355, .0), H((0, -.55, .83)), None, A(.066, .030)), (.82, 'lama', (-.005, .600, .0), H((0, -.12, .99)), None, A(.064, .030)), (.90, 'lama', (-.005, .850, .0), H((0, .28, .96)), None, A(.062, .030)), (.94, 'lama', (-.005, .965, .0), h3, None, A(.060, .030)),
             (1.025, 'petto', (-.685, .175, .05), mano((-.90, .22, .38), (.12, -.70, .70))), (1.13, 'petto', (-.63, -.06, -.05), mano((-.80, -.38, .46), (.25, -.92, .28))), (1.30, 'petto', (-.50, -.25, .08), mano((-.45, -.60, .66), (.62, -.75, -.15))), (1.60, 'petto', tuple(cg), hg)]
    K.gom = [(0, gg), (.28, (-.84, -.03, -.54)), (.38, (-.93, -.18, -.25)), (.48, (-.90, -.35, .0)), (.60, (-.92, -.32, .0)), (.72, (-.95, -.10, -.20)), (.82, (-.88, .02, -.45)), (.94, (-.55, -.45, -.70)), (1.04, (-.40, -.62, -.67)), (1.14, (-.42, -.62, -.66)), (1.60, gg)]
    g0 = G['manoS']; dt = lambda j, a_, c_: [(0, g0)] + [(.28 + t * .75, v) for t, v in PESCA[j]] + [(.39, 1.05), (.505, 1.05), (.552, c_), (.60, a_ + .02), (.70, a_ + .02), (.92, a_), (1.06, .10), (1.30, .18), (1.60, g0)]
    K.chiude['S'] = [(0, 1)]; K.chiude[('S', 'dita')] = [dt(0, .0, .30), dt(1, -.06, -.08), dt(2, -.03, -.06), dt(3, .0, -.03), dt(4, .04, .02)]; K.palmo = [(0, 0), (.50, 0), (.552, 1), (.95, 1), (1.12, .15), (1.30, 0), (1.60, 0)]; K.fiala = (.28, .20, [(0, .032 - SU0), (1.6, .032 - SU0)])
    sulla_lama(K, [(0, 0), (.54, 0), (.56, 1), (.945, 1), (.99, 0), (1.60, 0)], [(0, 0), (.44, 0), (.50, 1), (.96, 1), (1.02, 0), (1.60, 0)], ((0, .0105), (.565, .0105), (.60, .0015)))
    K.testa = [(0, (0, 0, 0)), (.11, (-30, 20, -3)), (.27, (-36, 26, -4)), (.44, (-20, 20, 0)), (.60, (-22, 22, 0)), (.78, (-24, 14, 2)), (.93, (-14, 4, 3)), (1.02, (12, 0, 0)), (1.20, (-8, 0, 0)), (1.60, (0, 0, 0))]; K.sguardo = [(0, .85), (.12, .15), (.92, .0), (1.02, .85), (1.60, .85)]
    K.radice = [(0, (0, 0)), (.78, (0, .0)), (.90, (0, .08)), (1.05, (0, .25)), (1.16, (0, .28)), (1.60, (0, .28))]; K.piede('S', (0, .80, -.13, .24, -5), (1.015, 1.60, -.13, .52, -5)); K.piede('D', (0, 1.25, .15, -.24, 45), (1.48, 1.60, .15, .04, 45))
    M = finito(K.costruisci()); R, P = M.mondo(); o = P['PresaD'] + ap(R['PresaD'], M.pos['Spada']); pal = P['LeftHand'] + ap(R['LeftHand'], np.broadcast_to(A(.066, .028), o.shape)); q = ((pal - o) * R['Spada'][..., 1]).sum(1); M.quanto = q
    qu = lambda t: float(np.clip((np.interp(t, M.t, q) - .09) / (TIP - .09), 0, 1)); fr = [[round(float(t), 3), round(qu(t), 3)] for t in np.linspace(.56, .94, 16)]; v = np.maximum.accumulate([b for a, b in fr]); fr = [[a, float(round(c, 3))] for (a, b), c in zip(fr, v)]; fr[-1][1] = 1.
    M.ev.update(prende=.28, rompe=.56, fuoco=fr, effetto=.94, strike=[1.04, 1.17], catena=1.20, cancel=1.24, dist=.28); M.fps_uscita = 60; return M
FAI = dict(Cura=cura, Accendi=accendi)
def mosse(): return {n: f() for n, f in FAI.items()}
if __name__ == '__main__': salva('fiale', mosse())
