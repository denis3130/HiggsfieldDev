# mosse.py: officina delle mosse. Una Mossa = rotazioni LOCALI di ogni osso nel tempo + posizione del bacino (glTF: Y in su, guarda +Z, sinistra +X, metri).
# M = Mossa.da('cmu:02_07', 2.0, 3.6)            tratto di una registrazione vera, già portato sul nostro scheletro (tipi: cmu, stile, ual)
# M.tempi([(0,0),(.8,.35),(1.0,.45),(1.6,.9)])    sposta gli istanti: (secondo di adesso, secondo nuovo)
# M.posa('Spine', (gx,gy,gz), [(0,0),(.3,1),(.6,0)])  rotazione in più nel riferimento dell'osso, con una curva (secondo, peso)
# M.dita('D','presa'); M.due_mani(); M.piedi()    pugno chiuso, mano sinistra sull'impugnatura, piedi fermi quando appoggiano
# M.sul_posto() ; M.cicla(.2) ; foglio(M,'prove/x.png',n=8) ; scrivi('ws/prova.glb',{'L1':M}) ; difetti(M)
import os, sys, json, glob, math
import numpy as np
QUI = os.path.dirname(os.path.abspath(__file__)); CAV = os.path.dirname(QUI); SCR = os.path.dirname(CAV); sys.path[:0] = [QUI, os.path.join(CAV, 'modello')]
import glb, scheletro as SC, ritara as RT, derivate as DV
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d
S = SC.costruisci(); NOMI = S['nomi']; PAD = S['genitore']; RB = S['R']; PB = S['P']; LOC = {n: RB[n] if PAD[n] is None else RB[PAD[n]].T @ RB[n] for n in NOMI}; OFF = {n: PB[n] if PAD[n] is None else RB[PAD[n]].T @ (PB[n] - PB[PAD[n]]) for n in NOMI}
PRESA = json.load(open(os.path.join(CAV, 'ws/presa.json'))); DV_NOMI = set(DV.SPALLA) | {'Falda'} | {L + x for L in ('Left', 'Right') for x in ('Gomito', 'Ginocchio', 'Scarsella')}; LATO = dict(S='Left', D='Right'); IMP = .20                      # lunghezza dell'impugnatura
nz = lambda v: np.asarray(v, float) / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def Rx(a): a = np.asarray(a, float); c, s, o, u = np.cos(a), np.sin(a), np.zeros_like(a), np.ones_like(a); return np.stack([np.stack([u, o, o], -1), np.stack([o, c, -s], -1), np.stack([o, s, c], -1)], -2)
def Ry(a): a = np.asarray(a, float); c, s, o, u = np.cos(a), np.sin(a), np.zeros_like(a), np.ones_like(a); return np.stack([np.stack([c, o, s], -1), np.stack([o, u, o], -1), np.stack([-s, o, c], -1)], -2)
def Rz(a): a = np.asarray(a, float); c, s, o, u = np.cos(a), np.sin(a), np.zeros_like(a), np.ones_like(a); return np.stack([np.stack([c, -s, o], -1), np.stack([s, c, o], -1), np.stack([o, o, u], -1)], -2)
def euler(g): a = np.radians(np.asarray(g, float)); return Rz(a[..., 2]) @ Ry(a[..., 1]) @ Rx(a[..., 0])
def attorno(asse, ang): asse = nz(asse); K = np.zeros(asse.shape[:-1] + (3, 3)); K[..., 0, 1], K[..., 0, 2], K[..., 1, 0], K[..., 1, 2], K[..., 2, 0], K[..., 2, 1] = -asse[..., 2], asse[..., 1], asse[..., 2], -asse[..., 0], -asse[..., 1], asse[..., 0]; a = np.asarray(ang, float)[..., None, None]; return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def slerpR(A, B, t): """tra due famiglie di rotazioni (…,3,3) con peso t"""; q0, q1 = glb.quat(A), glb.quat(B); return glb.mat(RT.slerp(q0, q1, np.broadcast_to(np.asarray(t, float), q0.shape[:-1])))
def terna(y, z): """colonne X,Y,Z con Y esatta e Z vicino a z"""; y = nz(y); x = nz(np.cross(y, z)); return np.stack([x, y, np.cross(x, y)], -1)
ap = lambda R, v: np.einsum('...ij,...j->...i', R, v)
_fonti = {}
def fonte(v):
    if v not in _fonti:
        t, n = v.split(':'); _fonti[v] = RT.Fonte('ual', f'{QUI}/ual.glb', n) if t == 'ual' else RT.Fonte('cmu', glob.glob(f'{SCR}/hf/cmu/skel/{n}-*')[0], None) if t == 'cmu' else RT.Fonte('stile', f'{SCR}/hf/stile/skel/{n}_skeleton.glb', None)
    return _fonti[v]

class Mossa:
    def __init__(s, L, p, fps=60): s.L = L; s.p = np.asarray(p, float); s.fps = fps; s.ev = {}; s.loop = False; s.fuoco = None
    @property
    def T(s): return len(s.p)
    @property
    def dur(s): return (s.T - 1) / s.fps
    @property
    def t(s): return np.arange(s.T) / s.fps
    def copia(s): m = Mossa({k: v.copy() for k, v in s.L.items()}, s.p.copy(), s.fps); m.ev = dict(s.ev); m.loop = s.loop; [setattr(m, k, getattr(s, k)) for k in ('pos', 'radice', 'strada', 'F') if hasattr(s, k)]; return m
    @staticmethod
    def da(voce, a=0, b=None, fps=60, tronco=.45, gira=True, terra=True):
        """gira: all'inizio guarda +Z; terra: piedi al suolo e partenza in x=z=0 (lo spostamento resta: vedi sul_posto)"""
        f = fonte(voce); i1 = int(round(b * f.fps)) + 1 if b is not None else None; R, p, q = RT.mondo(f, int(round(a * f.fps)), i1, tronco=tronco); R, p = RT.ricampiona(R, p, q, fps); R = {k: np.array(v) for k, v in R.items()}
        if gira: h = R['Hips'][0][:, 2]; G = Ry(-math.atan2(h[0], h[2])); R = {k: G @ v for k, v in R.items()}; p = p @ G.T
        RT.cinematica(R, p); L = {n: (R[n] if PAD[n] is None else np.swapaxes(R[PAD[n]], -1, -2) @ R[n]) for n in NOMI}; m = Mossa(L, p, fps); 
        if terra: m.p[:, [0, 2]] -= m.p[0, [0, 2]]; m.a_terra()
        return m
    @staticmethod
    def ferma(dur=1., fps=60): T = int(round(dur * fps)) + 1; return Mossa({n: np.tile(LOC[n], (T, 1, 1)) for n in NOMI}, np.tile(PB['Hips'], (T, 1)), fps)
    # --- cinematica
    def mondo(s, solo=None):
        R, P = {}, {}
        for n in NOMI:
            g = PAD[n]
            if g is None: R[n], P[n] = s.L[n], s.p
            else: R[n] = R[g] @ s.L[n]; P[n] = P[g] + R[g] @ OFF[n]
        return R, P
    def da_mondo(s, R, ossa): """rimette nei locali gli orientamenti mondo di `ossa` (genitori prima dei figli)"""; Q, _ = s.mondo(); Q.update(R); [s.L.__setitem__(n, (R[n] if PAD[n] is None else np.swapaxes(Q[PAD[n]], -1, -2) @ R[n])) for n in ossa]; return s
    def curva(s, c):
        """peso nel tempo: numero, array lungo T, o punti [(secondo, peso), ...] raccordati"""
        if np.ndim(c) == 0: return np.full(s.T, float(c))
        c = np.asarray(c, float)
        if c.ndim == 1: return c
        return PchipInterpolator(c[:, 0], c[:, 1], extrapolate=False)(np.clip(s.t, c[0, 0], c[-1, 0]))
    def curva3(s, c): """vettore nel tempo: (3,) fisso oppure punti [(secondo, (x,y,z)), ...]"""; return np.tile(np.asarray(c, float), (s.T, 1)) if np.ndim(c[0]) == 0 else np.stack([PchipInterpolator([x[0] for x in c], [x[1][k] for x in c])(np.clip(s.t, c[0][0], c[-1][0])) for k in range(3)], 1)
    # --- tempo
    def _campiona(s, u):
        u = np.clip(np.asarray(u, float) * s.fps, 0, s.T - 1); i = np.minimum(u.astype(int), s.T - 2); a = u - i; return {n: glb.mat(RT.slerp(glb.quat(v[i]), glb.quat(v[i + 1]), a)) for n, v in s.L.items()}, s.p[i] * (1 - a)[:, None] + s.p[i + 1] * a[:, None]
    def tempi(s, punti): """[(secondo di adesso, secondo nuovo), ...] crescente: rallenta la carica, accelera il colpo"""; a = np.asarray(punti, float); T = int(round(a[-1, 1] * s.fps)) + 1; s.L, s.p = s._campiona(PchipInterpolator(a[:, 1], a[:, 0])(np.arange(T) / s.fps)); return s
    def taglia(s, a, b=None): i, j = int(round(a * s.fps)), None if b is None else int(round(b * s.fps)) + 1; s.L = {n: v[i:j] for n, v in s.L.items()}; s.p = s.p[i:j]; return s
    def attacca(s, m, sfuma=.15, segue=True):
        """mette in coda un'altra Mossa con dissolvenza; segue: parte da dove si è arrivati (posizione e direzione)"""
        m = m.copia(); k = int(round(sfuma * s.fps))
        if segue: h0, h1 = s.L['Hips'][-1][:, 2], m.L['Hips'][0][:, 2]; G = Ry(math.atan2(h0[0], h0[2]) - math.atan2(h1[0], h1[2])); m.L['Hips'] = G @ m.L['Hips']; q = m.p @ G.T; q[:, [0, 2]] += s.p[-k - 1 if k else -1, [0, 2]] - q[0, [0, 2]]; m.p = q
        w = np.linspace(0, 1, k + 2)[1:-1]; w = w * w * (3 - 2 * w); s.L = {n: np.concatenate([s.L[n][:s.T - k], slerpR(s.L[n][s.T - k:], m.L[n][:k], w), m.L[n][k:]]) if k else np.concatenate([s.L[n], m.L[n]]) for n in NOMI}; s.p = np.concatenate([s.p[:len(s.p) - k], s.p[len(s.p) - k:] * (1 - w)[:, None] + m.p[:k] * w[:, None], m.p[k:]]); return s
    # --- pose
    def posa(s, osso, gradi, peso=1., mondo=False):
        """rotazione in più. mondo=True: assi del mondo (utile su bacino e busto), altrimenti assi dell'osso. I figli seguono"""
        w = s.curva(peso); g = s.curva3(gradi) * w[:, None]; E = euler(g)
        if mondo: R, _ = s.mondo(); g_ = PAD[osso]; W = E @ R[osso]; s.L[osso] = W if g_ is None else np.swapaxes(R[g_], -1, -2) @ W
        else: s.L[osso] = s.L[osso] @ E
        return s
    def verso(s, osso, altra, peso): """avvicina un osso (o una lista) alla posa di un'altra Mossa lunga uguale (o di una posa ferma T=1)"""; w = s.curva(peso); [s.L.__setitem__(n, slerpR(s.L[n], np.broadcast_to(altra.L[n], s.L[n].shape) if altra.T == 1 else altra.L[n], w)) for n in ([osso] if isinstance(osso, str) else osso)]; return s
    def istante(s, t): i = int(round(np.clip(t, 0, s.dur) * s.fps)); return Mossa({n: v[i:i + 1].copy() for n, v in s.L.items()}, s.p[i:i + 1].copy(), s.fps)
    def dita(s, lato, come='presa', peso=1.):
        """come: 'presa' (pugno sull'impugnatura), 'rilassata', 'aperta', 'pugno', numero 0..1 tra aperta e presa"""
        L_ = LATO[lato]; w = s.curva(peso)
        for o, g in PRESA['dita'].items():
            if not o.startswith(L_): continue
            k = {'presa': 1., 'rilassata': .38, 'aperta': .06, 'pugno': 1.18}[come] if isinstance(come, str) else come; i = 'IMRP'.find(o[len(L_) + 4]); k2 = k * (1 + (.10 * i if come == 'rilassata' and i >= 0 else 0)); s.L[o] = slerpR(s.L[o], np.broadcast_to(LOC[o] @ euler(np.array(g) * k2), s.L[o].shape), w)
        return s
    def liscia(s, ossa, sigma=.03):
        """toglie il tremolio della registrazione (sigma in secondi)"""
        for n in ([ossa] if isinstance(ossa, str) else ossa): q = gaussian_filter1d(glb.continui(glb.quat(s.L[n])), sigma * s.fps, axis=0, mode='nearest'); s.L[n] = glb.mat(nz(q))
        return s
    def specchia(s):
        """destra <-> sinistra"""
        F = np.diag([-1., 1, 1]); R, P = s.mondo(); sc = lambda n: 'PresaS' if n == 'PresaD' else 'PresaD' if n == 'PresaS' else n.replace('Left', '@').replace('Right', 'Left').replace('@', 'Right'); D = {n: RB[sc(n)].T @ F @ RB[n] for n in NOMI}; W = {}
        for n in NOMI: m = sc(n); W[n] = F @ R[m] @ (RB[m].T @ F @ RB[n])
        s.p = s.p * [-1, 1, 1]; s.L = {n: (W[n] if PAD[n] is None else np.swapaxes(W[PAD[n]], -1, -2) @ W[n]) for n in NOMI}; return s
    # --- IK
    def _due_ossa(s, a, b, c, B, polo, Rc, w):
        """catena a-b-c: porta l'origine di c in B; polo: direzione (mondo) verso cui sta il gomito/ginocchio; Rc: orientamento finale di c (None = com'è nel mondo)"""
        R, P = s.mondo(); A = P[a]; l1, l2 = np.linalg.norm(OFF[b]), np.linalg.norm(OFF[c]); B = P[c] * (1 - w)[:, None] + B * w[:, None]; Rc = R[c] if Rc is None else slerpR(R[c], Rc, w); d = B - A; D = np.linalg.norm(d, axis=1); Dm = np.clip(D, abs(l1 - l2) + 1e-4, (l1 + l2) * .9985); u = d / D[:, None]; polo = polo - u * (polo * u).sum(1, keepdims=True); polo = nz(polo); ca = np.clip((l1 ** 2 + Dm ** 2 - l2 ** 2) / (2 * l1 * Dm), -1, 1); M = A + u * (l1 * ca)[:, None] + polo * (l1 * np.sqrt(1 - ca * ca))[:, None]; C = A + u * Dm[:, None]; va, vb = nz(M - A), nz(C - M); x = nz(np.cross(va, vb))
        # le mie ossa hanno Y lungo l'osso verso il figlio e X = asse della piega
        def orient(v, x, n, f): y0 = nz(OFF[f]); x0 = np.array([1., 0, 0]); x0 = nz(x0 - y0 * (x0 @ y0)); K = np.stack([x0, y0, np.cross(x0, y0)], 1); X = nz(x - v * (x * v).sum(1, keepdims=True)); return np.stack([X, v, np.cross(X, v)], -1) @ K.T
        s.da_mondo({a: orient(va, x, a, b), b: orient(vb, x, b, c), c: Rc}, [a, b, c]); return s
    def braccio(s, lato, polso, mano=None, gomito=None, peso=1.):
        """polso (T,3) o curva3; mano (T,3,3) orientamento mondo dell'osso mano; gomito: direzione mondo (default: dov'è adesso)"""
        L_ = LATO[lato]; R, P = s.mondo(); B = s.curva3(polso) if np.ndim(polso) != 2 or not isinstance(polso, np.ndarray) else polso
        if gomito is None: u = nz(P[L_ + 'Hand'] - P[L_ + 'Arm']); g = P[L_ + 'ForeArm'] - P[L_ + 'Arm']; pol = g - u * (g * u).sum(1, keepdims=True)
        else: pol = s.curva3(gomito)
        return s._due_ossa(L_ + 'Arm', L_ + 'ForeArm', L_ + 'Hand', B, pol, mano, s.curva(peso))
    def gamba(s, lato, caviglia, piede=None, ginocchio=None, peso=1.):
        L_ = LATO[lato]; R, P = s.mondo(); B = s.curva3(caviglia) if not isinstance(caviglia, np.ndarray) else caviglia
        if ginocchio is None: u = nz(P[L_ + 'Foot'] - P[L_ + 'UpLeg']); g = P[L_ + 'Leg'] - P[L_ + 'UpLeg']; pol = g - u * (g * u).sum(1, keepdims=True); av = R['Hips'][..., 2]; pol = pol + av * .02
        else: pol = s.curva3(ginocchio)
        return s._due_ossa(L_ + 'UpLeg', L_ + 'Leg', L_ + 'Foot', B, pol, piede, s.curva(peso))
    # --- spada
    def lama(s, lato='D', da=.12, a=1.05): """base e punta della lama nel mondo"""; R, P = s.mondo(); n = 'Spada' if lato == 'D' else 'PresaS'; y = R[n][..., 1]; o = P[n] + (ap(R['PresaD'], s.pos['Spada']) if lato == 'D' and hasattr(s, 'pos') else 0); return o + y * da, o + y * a, R[n][..., 2]
    def mano_da_presa(s, lato, centro, Rp):
        """da dove deve stare il pugno (centro della presa, assi: Y lungo la lama, Z filo) a polso + orientamento della mano"""
        n = 'PresaD' if lato == 'D' else 'PresaS'; Rm = Rp @ LOC[n].T; return centro - Rm @ OFF[n], Rm
    def impugna(s, centro, lama, filo, gomito=None, peso=1., lato='D'):
        """la mano porta la spada dove dico: centro del pugno, direzione della lama, direzione del filo (curve3 nel mondo)"""
        c, y, z = s.curva3(centro), nz(s.curva3(lama)), s.curva3(filo); p, R = s.mano_da_presa(lato, c, terna(y, z)); return s.braccio(lato, p, R, gomito, peso)
    def due_mani(s, peso=1., sotto=.105, giro=None, gomito=None, spada=None):
        """mano sinistra sull'impugnatura sotto la destra. giro: gradi attorno all'impugnatura (None = il più comodo per il polso)"""
        R, P = s.mondo(); Rp, cs = (R['PresaD'], P['PresaD']) if spada is None else spada; c = cs - Rp[..., 1] * sotto
        def prova(g): F = Rp @ Ry(np.radians(g)); p, Rm = s.mano_da_presa('S', c, F); return p, Rm
        if giro is None:
            spalla = P['LeftArm']; costo = []; G_ = np.arange(-180, 180, 10)
            for g in G_: p, Rm = prova(g); av = nz(p - (spalla + P['LeftForeArm']) / 2); costo.append(np.arccos(np.clip((av * nz(Rm[..., 1])).sum(1), -1, 1)))
            C_ = np.array(costo).T ** 2; D_ = np.abs((G_[:, None] - G_[None] + 180) % 360 - 180) / 10.; J_ = C_[0]; b = []                                          # cammino più comodo e senza scatti (Viterbi)
            for i in range(1, s.T): Q = J_[None] + .15 * D_ ** 2; k = Q.argmin(1); b.append(k); J_ = Q[np.arange(len(G_)), k] + C_[i]
            k = J_.argmin(); seq = [k]
            for v in b[::-1]: k = v[k]; seq.append(k)
            giro = gaussian_filter1d(np.degrees(np.unwrap(np.radians(G_[np.array(seq[::-1])]))), .05 * s.fps, mode='nearest')
        p, Rm = prova(np.broadcast_to(giro, (s.T,))); s.giro2 = np.broadcast_to(giro, (s.T,)); s.braccio('S', p, Rm, gomito, peso); return s.dita('S', 'presa', peso)
    # --- terra e passi
    def _suola(s, L_, R, P):
        """altezza da terra di tallone e punta (0 = appoggiato)"""
        d = lambda n, off: P[n][:, 1] + ap(R[n], off)[:, 1]; t0 = RB[L_ + 'Foot'].T @ (np.array([PB[L_ + 'Foot'][0], 0, PB[L_ + 'Foot'][2] - .055]) - PB[L_ + 'Foot']); p0 = RB[L_ + 'ToeBase'].T @ (np.array([PB[L_ + 'ToeBase'][0], 0, PB[L_ + 'ToeBase'][2] + .01]) - PB[L_ + 'ToeBase']); return d(L_ + 'Foot', t0), d(L_ + 'ToeBase', p0)
    def a_terra(s, quota=8): R, P = s.mondo(); y = np.min([np.minimum(*s._suola(L_, R, P)) for L_ in ('Left', 'Right')], 0); s.p[:, 1] -= np.percentile(y, quota); return s
    def appoggi(s, alt=.030, vel=.45):
        """{lato: [(i0,i1)]} tratti in cui il piede è fermo a terra"""
        R, P = s.mondo(); o = {}
        for k, L_ in LATO.items():
            h = np.minimum(*s._suola(L_, R, P)); q = P[L_ + 'ToeBase']; v = np.linalg.norm(np.gradient(gaussian_filter1d(q, 1.2, axis=0), 1 / s.fps, axis=0)[:, [0, 2]], axis=1); c = (h < alt) & (v < vel); c = np.r_[False, c, False]; a = np.where(np.diff(c.astype(int)) == 1)[0]; b = np.where(np.diff(c.astype(int)) == -1)[0]; o[k] = [(i, j) for i, j in zip(a, b) if j - i > .05 * s.fps]
        return o
    def piedi(s, alt=.030, vel=.45, raccordo=.08, app=None):
        """tiene fermo il piede in ogni appoggio (niente pattinate) e non lo lascia entrare nel suolo. Da usare PRIMA di sul_posto()"""
        app = app or s.appoggi(alt, vel); k = max(1, int(round(raccordo * s.fps)))
        for l, tr in app.items():
            L_ = LATO[l]; R, P = s.mondo(); D = np.zeros((s.T, 3)); W = np.zeros(s.T); q = P[L_ + 'ToeBase']
            for i, j in tr: m = np.median(q[i:j], 0); D[i:j] = m - q[i:j]; W[i:j] = 1
            ii = np.arange(s.T); on = np.where(W > 0)[0]
            if len(on): near = on[np.abs(ii[:, None] - on[None]).argmin(1)]; dist = np.abs(ii - near); w = np.clip(1 - dist / k, 0, 1); w = w * w * (3 - 2 * w); D = D[near] * w[:, None]
            tal, pun = s._suola(L_, R, P); y = np.minimum(tal, pun) + D[:, 1]; D[:, 1] += np.maximum(0, -y); s.gamba(l, P[L_ + 'Foot'] + D)
        return s
    def sul_posto(s, medio=True):
        """toglie lo spostamento orizzontale; ritorna la strada fatta (T,3). medio=True: velocità costante (cicli), False: toglie tutto (mosse)"""
        q = s.p.copy(); q[:, 1] = 0
        if medio: t = np.linspace(0, 1, s.T)[:, None]; q = q[0] * (1 - t) + q[-1] * t
        s.p = s.p - q; s.strada = q; return q
    def cicla(s, sfuma=.2):
        """fa combaciare fine e inizio (chiamare dopo sul_posto): l'ultimo fotogramma diventa uguale al primo"""
        k = int(round(sfuma * s.fps)); T = s.T; w = np.zeros(T); w[T - k:] = np.linspace(0, 1, k); w = w * w * (3 - 2 * w) * .5; v = np.zeros(T); v[:k] = np.linspace(1, 0, k); v = v * v * (3 - 2 * v) * .5
        for n in NOMI: A, B = s.L[n][0].copy(), s.L[n][-1].copy(); s.L[n] = slerpR(np.eye(3)[None] @ np.broadcast_to(np.eye(3), (T, 3, 3)), np.broadcast_to(A @ B.T, (T, 3, 3)), w) @ slerpR(np.broadcast_to(np.eye(3), (T, 3, 3)), np.broadcast_to(B @ A.T, (T, 3, 3)), v) @ s.L[n]
        d = s.p[-1] - s.p[0]; s.p = s.p - d * w[:, None] + d * v[:, None]; s.loop = True; return s
    def cresci(s, ossa, k): """allarga (k>1) o smorza (k<1) il movimento attorno alla posa media"""; [s.L.__setitem__(n, _scala(s.L[n], k)) for n in ([ossa] if isinstance(ossa, str) else ossa)]; return s
    def armatura(s): """calcola spallacci, scarselle, mezzi gomiti e ginocchia, falda"""; s.L.update(DV.calcola(s.L, S)); return s
    def clip(s, fps=None): s.armatura(); f = fps or s.fps; m = s if f == s.fps else Mossa(*s._campiona(np.arange(int(round(s.dur * f)) + 1) / f), f); po = {'Hips': m.p}; [po.__setitem__(n, OFF[n] + LOC[n] @ 0 if v is None else _ric(v, s.fps, f, m.T)) for n, v in getattr(s, 'pos', {}).items()]; return f, {n: glb.continui(glb.quat(m.L[n])) for n in NOMI}, po
def _ric(v, a, b, T): t = np.clip(np.arange(T) / b, 0, (len(v) - 1) / a); return np.stack([np.interp(t, np.arange(len(v)) / a, v[:, k]) for k in range(3)], 1)
def _scala(R, k): q = glb.continui(glb.quat(R)); m = nz(q.mean(0)); M = glb.mat(m); D = M.T @ R; a = glb.quat(D); a = a * np.sign(a[:, 3:]); an = 2 * np.arctan2(np.linalg.norm(a[:, :3], axis=1), a[:, 3]); return M @ attorno(nz(a[:, :3] + 1e-12), an * k)

# ---------------------------------------------------------------- guardare e controllare
_sp = None
def spada_prova():
    global _sp
    if _sp is None:
        import lamiera as LA; o, y, z = PB['PresaD'], RB['PresaD'][:, 1], RB['PresaD'][:, 2]; g = SC.g2b; f = lambda a, b, r, m, n, q=1.: LA.tubo(g(o + y * np.linspace(a, b, 10)[:, None]), r, 8, mat=m, nome=n, su=g(z), schiaccia=q).osso('Spada'); x = RB['PresaD'][:, 2]; gu = LA.tubo(g(o + y * .11 + x * np.linspace(-.11, .11, 8)[:, None]), .008, 6, mat='ottone', nome='guardia').osso('Spada'); _sp = [f(-.10, .10, .0142, 'cuoio', 'imp'), f(-.15, -.10, .022, 'ottone', 'pomolo'), gu, f(.115, 1.05, .026, 'lama', 'lama_p', .25)]
    return _sp
def pose_vedi(M, i): f = {n: glb.quat(M.L[n][i]) for n in NOMI if n not in DV_NOMI}; return {'_quat': f, '_bacino': M.p[i], **({'_pos': {n: v[i] for n, v in M.pos.items()}} if hasattr(M, 'pos') else {})}
def foglio(M, via, n=8, t=None, viste=(35,), w=230, h=270, alto=2.5, cy=1.05, pezzi=None, spada=True, segui=True, scia=True):
    """foglio di fotogrammi: una riga per vista (azimut), con la scia della punta"""
    import cv2; from vedi import vedi, foglio as F_, _inquadra; t = np.linspace(0, M.dur, n) if t is None else np.asarray(t, float); ims = []; b, a, _ = M.lama()
    for az in viste:
        az, el = (az, 8) if np.ndim(az) == 0 else az
        for x in t:
            i = int(round(x * M.fps)); i = min(i, M.T - 1); c = (M.p[i, 0], -M.p[i, 2], cy) if segui else (0, 0, cy); v = dict(az=az, el=el, centro=c, alto=alto, nome=f'{x:.2f}'); im = vedi((spada_prova() if spada else []) + (pezzi or []), None, [v], posa=pose_vedi(M, i), w=w, h=h, ritorna=True, tinta=None if pezzi else 'creta')[0]
            if scia and spada: o, de, su, av, foc, dist = _inquadra(v, w, h); q = SC.g2b(a[max(0, i - int(.18 * M.fps)):i + 1]) - o; z = q @ av; cv2.polylines(im, [np.round(np.stack([w / 2 + q @ de / z * foc, h / 2 - q @ su / z * foc], 1) * 8).astype(np.int32).reshape(-1, 1, 2)], False, (60, 170, 255), 2, cv2.LINE_AA, 3)
            ims.append(im)
    F_(ims, via, len(t)); print(via, f'{M.dur:.2f} s'); return via
def difetti(M, sinistra_libera=True):
    """numeri per scovare i guai: piedi che pattinano o bucano il suolo, polsi storti, gomiti rovesci, spada nel corpo, scatti"""
    st = getattr(M, 'strada', None); M = M.copia(); M.p = M.p + (st if st is not None and len(st) == M.T else 0); R, P = M.mondo(); o = {}
    for l, tr in M.appoggi().items():
        L_ = LATO[l]; q = P[L_ + 'ToeBase']; o[f'pattina_{l}_cm'] = round(100 * max([np.linalg.norm(np.ptp(q[i:j][:, [0, 2]], 0)) for i, j in tr] or [0]), 1); o[f'sottoterra_{l}_cm'] = round(100 * -min(0, np.minimum(*M._suola(L_, R, P)).min()), 1)
        e = np.degrees(np.arccos(np.clip((nz(P[L_ + 'Hand'] - P[L_ + 'ForeArm']) * R[L_ + 'Hand'][..., 1]).sum(1), -1, 1))); o[f'polso_{l}_max'] = round(float(e.max())); b = np.degrees(np.arccos(np.clip((nz(P[L_ + 'ForeArm'] - P[L_ + 'Arm']) * nz(P[L_ + 'Hand'] - P[L_ + 'ForeArm'])).sum(1), -1, 1))); o[f'gomito_{l}'] = [round(float(b.min())), round(float(b.max()))]
        r0 = np.swapaxes(R[L_ + 'ForeArm'], -1, -2) @ R[L_ + 'Hand']; D = LOC[L_ + 'Hand'].T @ r0; o[f'torsione_{l}'] = [round(float(x)) for x in np.percentile(np.degrees(2 * np.arctan2(glb.quat(D)[:, 1] * np.sign(glb.quat(D)[:, 3]), np.abs(glb.quat(D)[:, 3]))), [0, 100])]
    a, b, _ = M.lama(); CAP = [('Hips', 'Spine', .17), ('Spine', 'neck', .17), ('neck', 'Head', .10), ('LeftUpLeg', 'LeftLeg', .10), ('RightUpLeg', 'RightLeg', .10), ('LeftLeg', 'LeftFoot', .07), ('RightLeg', 'RightFoot', .07), ('LeftArm', 'LeftForeArm', .07)]; pt = a[:, None] + (b - a)[:, None] * np.linspace(0, 1, 24)[None, :, None]; m = []
    for x, y, r in CAP: A, B = P[x][:, None], P[y][:, None]; B = B + (np.array([0, .12, 0]) if y == 'Head' else 0); d = B - A; h = np.clip(((pt - A) * d).sum(-1) / (d * d).sum(-1), 0, 1); m.append((np.linalg.norm(pt - A - d * h[..., None], axis=-1) - r).min(1))
    m = np.array(m); k = np.unravel_index(m.argmin(), m.shape); o['lama_corpo_cm'] = (round(100 * float(m.min()), 1), CAP[k[0]][:2], round(k[1] / M.fps, 2)); o['lama_suolo_cm'] = round(100 * float(min(a[:, 1].min(), b[:, 1].min())), 1); w = np.array([np.degrees(np.arccos(np.clip((np.trace(np.swapaxes(R[n][:-1], -1, -2) @ R[n][1:], axis1=1, axis2=2) - 1) / 2, -1, 1))) for n in ('Hips', 'Spine', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg')]); k = np.unravel_index(w.argmax(), w.shape); o['giro_max_per_fotogramma'] = (round(float(w.max()), 1), ('Hips', 'Spine', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg')[k[0]], round(float(k[1] / M.fps), 2)); v = np.linalg.norm(np.gradient(b, 1 / M.fps, axis=0), axis=1); o['punta_max_m_s'] = (round(float(v.max()), 1), round(float(v.argmax() / M.fps), 2)); return {k: (round(float(v), 1) if isinstance(v, np.floating) else v) for k, v in o.items()}
def profilo(M, passo=2):
    """velocità della punta (m/s) nel tempo e picchi: un colpo buono ne ha uno solo, al contatto (tra strike[0] e strike[1])"""
    st = getattr(M, 'strada', None); b, a, _ = M.lama(); a = a + (st if st is not None and len(st) == M.T else 0); v = gaussian_filter1d(np.linalg.norm(np.gradient(a, 1 / M.fps, axis=0), axis=1), 1.); pk = [i for i in range(1, M.T - 1) if v[i] >= v[i - 1] and v[i] > v[i + 1] and v[i] > .35 * v.max()]
    return dict(picchi=[(round(i / M.fps, 3), round(float(v[i]), 1)) for i in pk], curva=[(round(i / M.fps, 2), round(float(v[i]), 1)) for i in range(0, M.T, passo)])
def passi(M):
    """istanti in cui ogni piede tocca terra: [[secondo,'S'|'D'],...] (suoni e polvere)"""
    q = M.copia(); st = getattr(M, 'strada', None); q.p = q.p + (st if st is not None and len(st) == M.T else 0); R, P = q.mondo(); o = []
    for l, L_ in LATO.items():
        h = np.minimum(*q._suola(L_, R, P)); g = h < .018; o += [[round(i / M.fps, 3), l] for i in range(1, M.T) if g[i] and not g[max(0, i - max(3, int(.10 * M.fps))):i].any()]
        if M.loop and g[0] and not g[-max(3, int(.10 * M.fps)):-1].any(): o.append([0., l])
    return sorted(o)
def velocita_ciclo(M):
    """per i cicli sul posto: a che velocità (m/s, avanti e di lato verso DESTRA) scorre il piede d'appoggio = la velocità giusta del gioco"""
    R, P = M.mondo(); vs = []
    for L_ in LATO.values():
        h = np.minimum(*M._suola(L_, R, P)); q = P[L_ + 'ToeBase']; v = np.gradient(q, 1 / M.fps, axis=0); g = h < .012; g[:1] = g[-1:] = False; vs += list(v[g])
    v = np.median(np.array(vs), 0) if vs else np.zeros(3); return round(float(-v[2]), 2), round(float(v[0]), 2)
def raccorda(M, posa, dentro=.12, fuori=.12, ossa=None):
    """porta i primi `dentro` e gli ultimi `fuori` secondi su una posa comune (Mossa di T=1, per esempio la guardia): così ogni mossa parte e finisce uguale"""
    w = np.zeros(M.T); t = M.t; f = lambda u: (lambda x: x * x * (3 - 2 * x))(np.clip(u, 0, 1)); 
    if dentro: w = np.maximum(w, f(1 - t / dentro))
    if fuori: w = np.maximum(w, f((t - (M.dur - fuori)) / fuori))
    for n in (ossa or NOMI): M.L[n] = slerpR(M.L[n], np.broadcast_to(posa.L[n][0], M.L[n].shape), w)
    if ossa is None: M.p = M.p * (1 - w)[:, None] + posa.p[0] * w[:, None]
    return M
def catena(*pezzi, sfuma=.10):
    """come le vedrà il gioco: catena((L1,.50),(L2,.46),(L3,None)): ogni mossa si taglia al secondo dato e si dissolve nella successiva"""
    o = None; base = np.zeros(3)
    for M, t in pezzi:
        m = M.copia(); st = getattr(M, 'strada', None); st = st if st is not None and len(st) == M.T else np.zeros((M.T, 3)); m.p = m.p + st + base; base = base + st[-1 if t is None else min(M.T - 1, int(round(t * M.fps)))]; m = m if t is None else m.taglia(0, t + sfuma); [delattr(m, k) for k in ('pos', 'radice', 'strada', 'F') if hasattr(m, k)]; o = m if o is None else o.attacca(m, sfuma, segue=False)
    return o
MOLLE = ('Manto', 'Gonna', 'Fodero', 'Borsa', 'Chiave', 'Cordino', 'Spegnitoio', 'Cero', 'Occhio', 'Palpebra')
def salva(gruppo, mosse):
    """ws/mosse/<gruppo>.npz + .json: le mosse pronte da montare. {nome: Mossa}; M.ev = tempi per il gioco; M.fps_uscita = 60 per i colpi, 30 per il resto (predefinito: 60 se c'è strike, se no 30)"""
    d = os.path.join(CAV, 'ws/mosse'); os.makedirs(d, exist_ok=True); D, J = {}, {}
    for n, M in mosse.items():
        f, Q, po = M.clip(getattr(M, 'fps_uscita', 60 if 'strike' in M.ev else 30))
        for o, q in Q.items():
            if o.startswith(MOLLE): continue
            D[f'{n}|q|{o}'] = q.astype(np.float32)
        for o, v in po.items(): D[f'{n}|p|{o}'] = v.astype(np.float32)
        ev = dict(M.ev); ev.setdefault('passi', passi(M)); J[n] = dict(durata=round(M.dur, 3), loop=bool(M.loop), fps=f, **ev)
    t = os.path.join(d, f'.{gruppo}.tmp.npz'); np.savez(t, **D); os.replace(t, os.path.join(d, f'{gruppo}.npz')); json.dump(J, open(os.path.join(d, f'{gruppo}.json'), 'w'), indent=1); print('salvate', gruppo, {n: v['durata'] for n, v in J.items()}); return J
def leggi(gruppo, nome):
    """rilegge una mossa salvata (anche di un altro gruppo) come Mossa a 60 fps"""
    d = os.path.join(CAV, 'ws/mosse'); Z = np.load(os.path.join(d, f'{gruppo}.npz')); J = json.load(open(os.path.join(d, f'{gruppo}.json')))[nome]; T = len(Z[f'{nome}|p|Hips']); L = {n: (glb.mat(Z[f'{nome}|q|{n}'].astype(float)) if f'{nome}|q|{n}' in Z else np.tile(LOC[n], (T, 1, 1))) for n in NOMI}; m = Mossa(L, Z[f'{nome}|p|Hips'].astype(float), J['fps']); m.ev = {k: v for k, v in J.items() if k not in ('durata', 'loop', 'fps')}; m.loop = J['loop']
    if f'{nome}|p|Spada' in Z: m.pos = {'Spada': Z[f'{nome}|p|Spada'].astype(float)}
    if J['fps'] != 60: g = m.dur; q = getattr(m, 'pos', None); fr = m.fps; a, b = m._campiona(np.arange(int(round(g * 60)) + 1) / 60); m.L, m.p = a, b; m.fps = 60; 
    if J['fps'] != 60 and q is not None: m.pos = {k: _ric(v, fr, 60, m.T) for k, v in q.items()}
    return m
def scrivi(via, mosse, meta=None, fps=30):
    """mosse {nome: Mossa}: manichino + clip in GLB, più il json dei tempi (M.ev) accanto"""
    import manichino as MA; via = via if os.path.isabs(via) else os.path.join(CAV, via); MA.scrivi(via, [(n, *m.clip(getattr(m, 'fps_uscita', fps))) for n, m in mosse.items()]); json.dump({n: dict(durata=round(m.dur, 3), loop=bool(m.loop), **m.ev) for n, m in mosse.items()}, open(via.rsplit('.', 1)[0] + '.json', 'w'), indent=1); return via
def pose_modellatori():
    """le pose estreme per chi modella: ws/pose.npz, usate da vedi(posa='nome')"""
    A = lambda v, a, b=None: Mossa.da(v, a, b).dita('D').dita('S', 'rilassata'); P = {}
    def m(n, M, t): P[n] = pose_vedi(M, min(M.T - 1, int(round(t * M.fps))))
    g = Mossa.ferma(.1).posa('LeftArm', (0, 0, -24)).posa('RightArm', (0, 0, 24)).dita('D').dita('S', 'rilassata'); m('in_piedi', g, 0)
    m('guardia', A('ual:Sword_Idle', 0), .2); m('cammina', A('ual:Walk_Loop', 0), .35); m('corsa', A('ual:Jog_Fwd_Loop', 0), .25); m('scatto', A('ual:Sprint_Loop', 0), .2); r = A('ual:Roll', 0); m('capriola', r, .45); m('capriola2', r, .7); f = A('ual:Sword_Attack', 0); m('carica', f, .3); m('affondo', f, .65)
    h = A('cmu:79_01', 1.0, 2.8).due_mani(); m('pesante_alto', h, .75); m('pesante_basso', h, 1.3); m('accovacciato', A('ual:Crouch_Idle_Loop', 0), .3); d = A('ual:Death01', 0); m('morte', d, 1.0); m('a_terra', d, 2.3)
    m('testa_sx', g.copia().posa('Head', (0, 45, 0)).posa('neck', (0, 10, 0)), 0); m('testa_dx', g.copia().posa('Head', (0, -50, 0)).posa('neck', (0, -12, 0)), 0); m('testa_giu', g.copia().posa('Head', (28, 0, 0)).posa('neck', (12, 0, 0)), 0); m('testa_su', g.copia().posa('Head', (-25, 0, 0)).posa('neck', (-10, 0, 0)), 0)
    np.savez(os.path.join(CAV, 'ws/pose.npz'), **{k: np.array(v, dtype=object) for k, v in P.items()}); return P
if __name__ == '__main__' and sys.argv[1:] == ['pose']: print(sorted(pose_modellatori())); sys.exit()
if __name__ == '__main__':
    M = Mossa.da('cmu:79_01', 1.0, 2.8).dita('D').due_mani().piedi(); print(difetti(M)); foglio(M, 'prove/mos1.png', 9, viste=(35, 180)); A = Mossa.da('ual:Sword_Attack').dita('D').piedi(); print(difetti(A)); foglio(A, 'prove/mos2.png', 9, viste=(35, 180))
