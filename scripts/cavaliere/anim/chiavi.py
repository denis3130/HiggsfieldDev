# chiavi.py: mosse costruite da pose chiave (numeri dell'animatore) sopra mosse.py. Uso tipico in fondo al file (guardia e leggera 1).
# Assi delle chiavi: x DESTRA, y su, z AVANTI (metri); angoli in gradi: imb = gira verso destra, incl = in avanti, piega = verso destra.
# B bacino e P petto: rispetto alla radice. M centro del pugno destro e L direzione elsa->punta: negli assi del PETTO (origine: sterno; spalle a (+-.20,.14,0)). Piedi: nel MONDO (partenza della radice = 0,0).
import numpy as np, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mosse import *
from mosse import ap, nz, Rx, Ry, Rz, RB, PB, LOC, OFF, NOMI, PAD, LATO
FL = np.array([-1., 1, 1]); g3 = lambda v: np.asarray(v, float) * FL                                  # assi delle chiavi -> glTF
OP = np.array([0, PB['LeftArm'][1] - .14, PB['LeftArm'][2]])                                           # origine del petto a riposo
def Rang(a): a = np.radians(np.asarray(a, float)); return Ry(-a[..., 0]) @ Rx(a[..., 1]) @ Rz(a[..., 2])
def _pend(t, y, freno=None):
    """pendenze per Hermite: come PCHIP (niente rimbalzi), moltiplicate per freno 0..1"""
    t, y = np.asarray(t, float), np.asarray(y, float); n = len(t); d = np.zeros_like(y)
    if n < 2: return d
    h = np.diff(t); m = np.diff(y, axis=0) / h.reshape((-1,) + (1,) * (y.ndim - 1))
    for i in range(1, n - 1): w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; a, b = m[i - 1], m[i]; ok = a * b > 0; d[i] = np.where(ok, (w1 + w2) / (w1 / np.where(ok, a, 1) + w2 / np.where(ok, b, 1)), 0)
    return d if freno is None else d * np.asarray(freno, float).reshape((-1,) + (1,) * (y.ndim - 1))
def herm(t, y, x, d):
    t, y = np.asarray(t, float), np.asarray(y, float); x = np.clip(x, t[0], t[-1])
    if len(t) == 1: return np.repeat(y[:1], len(x), 0)
    i = np.clip(np.searchsorted(t, x, 'right') - 1, 0, len(t) - 2); h = t[i + 1] - t[i]; u = ((x - t[i]) / h).reshape((-1,) + (1,) * (y.ndim - 1)); h = h.reshape(u.shape); return y[i] * (2 * u ** 3 - 3 * u ** 2 + 1) + d[i] * h * (u ** 3 - 2 * u ** 2 + u) + y[i + 1] * (-2 * u ** 3 + 3 * u ** 2) + d[i + 1] * h * (u ** 3 - u ** 2)
def num(ch, x):
    """curva numerica per chiavi [(t, valore o tupla[, v])]; v moltiplica la velocità con cui si attraversa la chiave (0 = ci si ferma)"""
    t = [c[0] for c in ch]; y = np.array([np.atleast_1d(np.asarray(c[1], float)) for c in ch]); return herm(t, y, x, _pend(t, y, [c[2] if len(c) > 2 else 1. for c in ch]))
def sfera(ch, x, tondo=.018):
    """direzioni unitarie per chiavi [(t, (x,y,z)[, v])]: archi di cerchio massimo percorsi con velocità continua; si ferma da sola dove la strada torna indietro"""
    t = np.array([c[0] for c in ch], float); Y = nz(np.array([c[1] for c in ch], float)); v = np.array([c[2] if len(c) > 2 else 1. for c in ch], float); n = len(t)
    if n == 1: return np.repeat(Y, len(x), 0)
    om = np.arccos(np.clip((Y[:-1] * Y[1:]).sum(1), -1, 1)); s_ = np.r_[0, np.cumsum(np.maximum(om, 1e-6))]; tg = lambda a, b: nz(b - a * (a @ b)); fr = np.ones(n)
    for i in range(1, n - 1): c = -tg(Y[i], Y[i - 1]) @ tg(Y[i], Y[i + 1]) if min(om[i - 1], om[i]) > 1e-3 else 0; fr[i] = np.clip((c + .35) / 1.35, 0, 1)
    fr[0] = fr[-1] = 0; q = herm(t, s_, x, _pend(t, s_, fr * v)); i = np.clip(np.searchsorted(s_, q, 'right') - 1, 0, n - 2); u = (q - s_[i]) / np.maximum(s_[i + 1] - s_[i], 1e-9); o = np.maximum(om[i], 1e-6)[:, None]; u = u[:, None]; r = np.where(o < 1e-3, Y[i], (np.sin((1 - u) * o) * Y[i] + np.sin(u * o) * Y[i + 1]) / np.sin(o)); return nz(gaussian_filter1d(r, tondo * 60, axis=0, mode='nearest')) if tondo else nz(r)
def punti(ch, x, centro):
    """punti (x,y,z) interpolati in direzione+distanza attorno a un centro (la spalla): la mano fa archi, non rette"""
    c = np.asarray(centro, float); Y = np.array([k[1] for k in ch], float) - c; r = np.linalg.norm(Y, axis=1); return c + sfera([(k[0], y, *k[2:]) for k, y in zip(ch, Y)], x) * num([(k[0], q, *k[2:]) for k, q in zip(ch, r)], x)

class Chiavi:
    """raccoglie le chiavi e costruisce la Mossa. Canali: B P testa M L filo S piedi radice gomitoD gomitoS (vedi guardia() per un esempio)"""
    def __init__(s, dur, fps=60): s.dur, s.fps = dur, fps; s.x = np.arange(int(round(dur * fps)) + 1) / fps; s.B = [(0, (0, 0, 0, 0))]; s.P = [(0, (0, 0, 0))]; s.testa = None; s.sguardo = [(0, .85)]; s.M = s.L = None; s.S = None; s.mani2 = None; s.manoS = None; s.radice = [(0, (0, 0))]; s.piedi = {}; s.anca = None; s.polo = {}; s.solleva = {}; s.mira = G['mira']; s.manoD = None; s.D = None; s.palmoD = s.palmoS = None; s.ditaD = None; s.passa = None; s.costo_filo = 1.; s.spalle = 1.
    def piede(s, lato, *app, alto=None):
        """appoggi nel mondo: (t0, t1, x, z, angolo[, tallone_gradi]); tra uno e l'altro il piede vola"""; s.piedi[lato] = list(app); s.solleva[lato] = alto; return s
    def costruisci(s, base=None):
        """base: una Mossa (registrata) lunga uguale: si tengono corpo, gambe e testa e si rifanno solo le braccia con le chiavi M L S D"""
        x, T = s.x, len(s.x)
        if base is None: M = s._corpo(x, T)
        else: M = base.copia(); assert M.T == T, f'la base ha {M.T} fotogrammi, le chiavi {T}: usa Chiavi(base.dur)'; M.radice = getattr(base, 'strada', np.zeros((T, 3)))
        return s._braccia(M, x, T, base is None)
    def _corpo(s, x, T):
        M = Mossa.ferma(s.dur, s.fps); rd = num(s.radice, x); rad3 = np.stack([-rd[:, 0], np.zeros(T), rd[:, 1]], 1); b = num(s.B, x); p = num(s.P, x); RBa, RP = Rang(b[:, :3]), Rang(p); M.radice = rad3
        pf = {l: s._piede(l, x) for l in ('S', 'D')}; C = {l: pf[l][0] for l in pf}
        if s.anca is None: me = .5 * (C['S'] + C['D']) - rad3; an = me * .5
        else: q = num(s.anca, x); an = np.stack([-q[:, 0], np.zeros(T), q[:, 1]], 1)
        an[:, 1] = 0; M.p = rad3 + an; M.p[:, 1] = PB['Hips'][1] + b[:, 3] / 100; M.p[:, 2] += PB['Hips'][2]
        # tronco: bacino, poi la torsione divisa sulle tre ossa (il petto è rigido)
        D = np.swapaxes(RBa, -1, -2) @ RP; W = {'Hips': RBa, 'Spine02': RBa @ _frazione(D, .42), 'Spine01': RBa @ _frazione(D, .74), 'Spine': RP}; M.da_mondo({k: v @ RB[k] for k, v in W.items()}, list(W))
        # testa: guarda il punto di mira (peso `sguardo`), più gli angoli di `testa` sul petto
        R, P = M.mondo(); k = num(s.sguardo, x)[:, 0]; mi = rad3 + g3(s.mira); d = nz(mi - (P['Head'] + ap(R['Head'], [0, .07, .06]))); vis = np.degrees(np.stack([np.arctan2(-d[:, 0], d[:, 2]), -np.arcsin(d[:, 1]), np.zeros(T)], 1)); H = _frazione(np.swapaxes(RP, -1, -2) @ Rang(vis), k)
        if s.testa is not None: H = H @ Rang(num(s.testa, x))
        e = _yxz(H); e[:, 0] = np.clip(e[:, 0], -58, 66); e[:, 1] = np.clip(e[:, 1], -28, 42); H = Rang(e); M.da_mondo({'neck': RP @ _frazione(H, .42) @ RB['neck'], 'Head': RP @ H @ RB['Head']}, ['neck', 'Head'])
        for l in ('S', 'D'): s._gamba(M, l, *pf[l])
        return M
    def misto_g(s, x, g, mezzo, dt=.24):
        """valore della guardia ai due capi della mossa, `mezzo` nel resto (dt = secondi per passare dall'uno all'altro)"""
        u = np.clip(np.minimum(x - x[0], x[-1] - x) / min(dt, .4 * (x[-1] - x[0]) + 1e-6), 0, 1); w = (1 - u * u * (3 - 2 * u))[:, None]; return np.atleast_1d(np.asarray(g, float)) * w + np.atleast_1d(np.asarray(mezzo, float)) * (1 - w)
    def _braccia(s, M, x, T, posto):
        polo = s.polo
        if s.polo.get('D') is None and s.M is not None: s.polo = dict(s.polo, D=s.misto_g(x, G['poloD'], (.55, -.80, -.30)))
        try: return s._braccia_(M, x, T, posto)
        finally: s.polo = polo
    def _braccia_(s, M, x, T, posto):
        R, P = M.mondo(); RP = R['Spine'] @ RB['Spine'].T; O = P['Spine'] + ap(RP, OP - PB['Spine']); Mc = lambda ch, c: O + ap(RP, (ch if isinstance(ch, np.ndarray) else punti(ch, x, c)) * FL); sp = None
        if s.S is not None: s._libero(M, 'S', RP, Mc(s.S, (-.20, .14, 0)), s.palmoS, x)
        if s.M is not None:
            y = nz(ap(RP, (s.L if isinstance(s.L, np.ndarray) else sfera(s.L, x)) * FL)); C = Mc(s.M, (.20, .14, 0))
            if s.passa is not None: k_, w = num(s.passa[0], x)[:, 0], num(s.passa[1], x)[:, 0]; F = stoppino(M, s.passa[2] if len(s.passa) > 2 else 3); C = C * (1 - w)[:, None] + (F - y * k_[:, None]) * w[:, None]; M.F = F
            fz = None if getattr(s, 'filo', None) is None else sfera(s.filo, x); s._braccio_spada(M, RP, C, y, fz); R, P = M.mondo(); sp = (R['PresaD'].copy(), P['PresaD'].copy())
        if s.D is not None and s.manoD is not None:                       # la destra lascia la spada
            w = num(s.manoD, x)[:, 0]; q = M.copia(); s._libero(q, 'D', RP, Mc(s.D, (.20, .14, 0)), s.palmoD, x); [M.L.__setitem__(n, slerpR(q.L[n], M.L[n], w)) for n in ('RightShoulder', 'RightArm', 'RightForeArm', 'RightHand')]
        if s.mani2 is not None: w = num(s.mani2, x)[:, 0]; b = M.copia(); q = M.copia(); q.due_mani(1., spada=sp); [M.L.__setitem__(n, slerpR(b.L[n], q.L[n], w)) for n in ('LeftArm', 'LeftForeArm', 'LeftHand')]
        fr = s.misto_g(x, G['manoS'], .42)[:, 0] if s.manoS is None else num(s.manoS, x)[:, 0]; M.dita('S', 'rilassata'); M.dita('S', 'presa', fr if s.mani2 is None else np.maximum(fr, w)); M.dita('D', 'rilassata')
        M.dita('D', 'presa', 1. if s.manoD is None else np.maximum(num(s.manoD, x)[:, 0], 0 if s.ditaD is None else num(s.ditaD, x)[:, 0])); M.torci()
        if s.manoD is not None and sp is not None: R, P = M.mondo(); Rt = np.swapaxes(R['PresaD'], -1, -2); M.L['Spada'] = Rt @ sp[0]; M.pos = {'Spada': ap(Rt, sp[1] - P['PresaD'])}
        if posto: M.sul_posto_radice()
        return M
    # --- pezzi
    def _piede(s, l, x):
        """posizione della caviglia-suolo (T,3), angolo e tallone, appoggio 0/1"""
        A = s.piedi[l]; T = len(x); q = np.zeros((T, 3)); an = np.zeros(T); ta = np.zeros(T); on = np.zeros(T)
        for i, (t0, t1, px, pz_, a, *r) in enumerate(A):
            m = (x >= t0 - 1e-6) & (x <= t1 + 1e-6); q[m] = (-px, 0, pz_); an[m] = a; ta[m] = r[0] if r else 0; on[m] = 1
            if i + 1 < len(A):
                n0, n1, qx, qz, b, *r2 = A[i + 1]; m = (x > t1 + 1e-6) & (x < n0 - 1e-6); u = (x[m] - t1) / (n0 - t1); e = u * u * (3 - 2 * u); e = .5 * e + .5 * u; d = math.hypot(qx - px, qz - pz_); h = s.solleva.get(l) or np.clip(.035 + .10 * d, .03, .11); q[m] = np.stack([-(px + (qx - px) * e), h * np.sin(np.pi * u ** .8) ** 1.0 * (1 - .15 * u), pz_ + (qz - pz_) * e], 1); an[m] = a + (b - a) * e; k0, k1 = (r[0] if r else 0), (r2[0] if r2 else 0); ta[m] = k0 * (1 - u) + k1 * u + min(1, d / .45) * (34 * np.sin(np.pi * np.clip(u * 1.7, 0, 1)) - 16 * np.sin(np.pi * np.clip((u - .55) / .45, 0, 1)))
        return q, an, on, ta
    def _gamba(s, M, l, q, an, on, ta):
        """piede piatto o sul tallone/punta; il tallone si stacca da solo se la gamba non arriva"""
        L_ = LATO[l]; n = [L_ + k for k in ('UpLeg', 'Leg', 'Foot', 'ToeBase')]; R, P = M.mondo(); lung = np.linalg.norm(OFF[n[1]]) + np.linalg.norm(OFF[n[2]]); f0, t0 = PB[n[2]], PB[n[3]]; an0 = math.degrees(math.atan2(-(t0 - f0)[0], (t0 - f0)[2])); Ry_ = Ry(np.radians(-(an - an0 * 1.)));   # a riposo il piede guarda an0
        # q = punto a terra sotto l'avampiede quando ang=0 sta al centro del piede: uso la caviglia
        cav = np.array([0, f0[1], 0.]); avp = ap(np.broadcast_to(np.eye(3), (3, 3)), t0 - f0); H = P[n[0]]; best = None; rot_ = lambda a: Ry_ @ Rx(np.radians(a))
        punta = np.array([0, -f0[1] + .004, (t0 - f0)[2] + .02]); punta[0] = (t0 - f0)[0]; tall = np.array([0, -f0[1], -.055])
        def caviglia(a): piv = np.where((a > 0)[:, None], punta, tall); base = q + cav; return base + ap(Ry_, piv) - ap(rot_(a), piv)
        a = ta.copy()
        for _ in range(24):
            c = caviglia(a); g = np.linalg.norm(c - H, axis=1) - lung * .985; fuori = g > 0
            if not fuori.any(): break
            a = np.where(fuori & (a < 62), a + 3., a)
        a = gaussian_filter1d(a, .022 * s.fps, mode='nearest'); a = np.maximum(a, ta - 3); c = caviglia(a); Rp = rot_(a) @ RB[n[2]]; dirp = ap(Ry_, np.array([0, 0, 1.])); bac = R['Hips'][..., 2]; polo = nz(dirp * .62 + bac * .38) + np.array([0, .12, 0]); M._due_ossa(n[0], n[1], n[2], c, polo, Rp, np.ones(M.T)); # punta del piede: quando il tallone sale le dita restano a terra
        piega = np.radians(np.clip(a, 0, 50) * (.85 * np.maximum(on, .35))); Rd = Rx(-piega); R, P = M.mondo(); M.da_mondo({n[3]: Ry_ @ Rx(np.radians(a)) @ Rd @ RB[n[3]]}, [n[3]])
    def _spalla(s, M, l, B, k=1.):
        """clavicola: si alza e va avanti seguendo il braccio"""
        L_ = LATO[l]; sg = 1 if l == 'S' else -1; R, P = M.mondo(); Rt = R['Spine'] @ RB['Spine'].T; d = ap(np.swapaxes(Rt, -1, -2), B - P[L_ + 'Arm']); r = np.linalg.norm(d, axis=1); u = nz(d); el = np.degrees(np.arcsin(np.clip(u[:, 1], -1, 1))); av = np.degrees(np.arctan2(u[:, 2], np.maximum(np.abs(u[:, 0]), .15) * np.sign(u[:, 0] * sg + 1e-9))); su = np.clip((el + 35) / 100, 0, 1) * 20 * k * s.spalle; fw = np.clip(u[:, 2], -1, 1) * 11 * k * s.spalle + np.clip(-u[:, 0] * sg, 0, 1) * 9 * k; G = Ry(np.radians(-sg * fw)) @ Rz(np.radians(sg * su)); M.da_mondo({L_ + 'Shoulder': Rt @ G @ RB[L_ + 'Shoulder']}, [L_ + 'Shoulder'])
    def _braccio_spada(s, M, RP, C, y, filo):
        s._spalla(M, 'D', C); pu = C + y * .8; v = np.gradient(gaussian_filter1d(pu, 1.2, axis=0), 1 / s.fps, axis=0); v = v - y * (v * y).sum(1, keepdims=True); sp = np.linalg.norm(v, axis=1)                        # il filo guarda dove va la lama
        fz = nz(v) if filo is None else nz(ap(RP, filo * FL)); pf = np.clip(sp / 5, 0, 1) ** 1.5 * 6 if filo is None else np.full(M.T, 3.); _risolvi(M, 'D', C, y, fz, pf * s.costo_filo, RP, s.polo.get('D'))
    def _libero(s, M, l, RP, C, palmo, x):
        """mano senza spada: C = centro del palmo (mondo); palmo: chiavi [(t, direzione verso cui guarda il palmo, assi del petto)], altrimenti segue l'avambraccio"""
        L_ = LATO[l]; sg = 1 if l == 'S' else -1; s._spalla(M, l, C, .6); R, P = M.mondo(); A = P[L_ + 'Arm']; pol = ap(RP, np.array([sg * .60, -.72, -.45]) if s.polo.get(l) is None else g3(s.polo[l])); fo = nz(C - A); Rm = None
        for _ in range(3):
            Yh = fo; W = C - Yh * .075; N = LOC[L_ + 'Hand'] @ euler((8, 0, 6 * sg)); M._due_ossa(L_ + 'Arm', L_ + 'ForeArm', L_ + 'Hand', W, pol, None, np.ones(M.T)); R, P = M.mondo(); fo = nz(W - P[L_ + 'ForeArm'])
        M.L[L_ + 'Hand'] = np.broadcast_to(N, M.L[L_ + 'Hand'].shape).copy()
        if palmo is not None: R, P = M.mondo(); H = R[L_ + 'Hand']; pw = nz(ap(RP, sfera(palmo, x) * FL)) * sg; Y = H[..., 1]; Z = nz(pw - Y * (pw * Y).sum(1, keepdims=True)); an = np.arctan2((np.cross(H[..., 2], Z) * Y).sum(1), (H[..., 2] * Z).sum(1)); an = np.radians(88) * np.tanh(np.unwrap(an) / np.radians(88)); M.da_mondo({L_ + 'Hand': attorno(Y, an) @ H}, [L_ + 'Hand'])
CERI_P = np.array([[.325, 1.642, -.018], [.262, 1.693, -.050], [.196, 1.742, -.070]])                                    # punta degli stoppini a riposo (glTF); se spalle.py ha scritto i nodi Cero1..3 valgono quelli
def stoppino(M, n=3):
    """dove sta nel mondo lo stoppino del cero n (1 basso, 3 alto) in ogni fotogramma"""
    q = M.copia(); q.armatura(); R, P = q.mondo(); c = PB[f'Cero{n}'] if f'Cero{n}' in PB else CERI_P[n - 1]; return P['LeftSpallaccio'] + ap(R['LeftSpallaccio'] @ RB['LeftSpallaccio'].T, c - PB['LeftSpallaccio'])
PRESA_S = np.array(OFF['PresaS'])
def _frazione(D, k): D = np.asarray(D); c = np.clip((np.trace(D, axis1=-2, axis2=-1) - 1) / 2, -1, 1); a = np.stack([D[..., 2, 1] - D[..., 1, 2], D[..., 0, 2] - D[..., 2, 0], D[..., 1, 0] - D[..., 0, 1]], -1); return attorno(a + 1e-15, np.arccos(c) * k)
def _yxz(R): return np.degrees(np.stack([-np.arctan2(R[..., 0, 2], R[..., 2, 2]), np.arcsin(np.clip(-R[..., 1, 2], -1, 1)), np.arctan2(R[..., 1, 0], R[..., 1, 1])], -1))
def _risolvi(M, l, C, y, fz, pf, RP, polo=None, ns=24, ng=36):
    """trova insieme gomito e giro della mano attorno all'impugnatura: polso comodo, filo nel verso del colpo, gomito fuori dal busto, niente scatti"""
    L_ = LATO[l]; sg = 1 if l == 'S' else -1; pr = 'PresaD' if l == 'D' else 'PresaS'; R, P = M.mondo(); A = P[L_ + 'Arm']; T = M.T; l1, l2 = np.linalg.norm(OFF[L_ + 'ForeArm']), np.linalg.norm(OFF[L_ + 'Hand']); gr = np.radians(np.arange(ng) * 360 / ng); sw = np.radians(np.arange(ns) * 360 / ns); z0 = _trasporta(y, fz[0]); x0 = np.cross(y, z0); Z = np.cos(gr)[None, :, None] * z0[:, None] + np.sin(gr)[None, :, None] * x0[:, None]; Y = np.broadcast_to(y[:, None], Z.shape); X = np.cross(Y, Z); Rp = np.stack([X, Y, Z], -1); Rm = Rp @ LOC[pr].T; W = C[:, None] - ap(Rm, OFF[pr]); d = W - A[:, None]; D = np.linalg.norm(d, axis=-1); Dm = np.clip(D, .17, (l1 + l2) * .995); u = d / D[..., None]; ca = np.clip((l1 ** 2 + Dm ** 2 - l2 ** 2) / (2 * l1 * Dm), -1, 1); sa = np.sqrt(1 - ca * ca)
    giu = ap(RP, np.array([sg * .55, -.80, -.30]) if polo is None else g3(polo)); e1 = nz(giu[:, None] - u * (giu[:, None] * u).sum(-1, keepdims=True)); e2 = np.cross(u, e1); co = np.full((T, ns, ng), 0.); Rt = np.swapaxes(RP, -1, -2); mis = np.degrees(np.arccos(np.clip(np.abs((Z * fz[:, None]).sum(-1)), 0, 1))) / 45; co += (pf[:, None] * mis ** 2)[:, None]; co += ((np.maximum(0, D - (l1 + l2) * .99) * 200) ** 2)[:, None] + ((np.maximum(0, .20 - D) * 60) ** 2)[:, None]
    for i, a in enumerate(sw):
        po = np.cos(a) * e1 + np.sin(a) * e2; El = A[:, None] + u * (l1 * ca)[..., None] + po * (l1 * sa)[..., None]; fo = nz(W - El); br = nz(El - A[:, None]); ax = nz(np.cross(br, fo) + 1e-9); RF = _orient(fo, ax, OFF[L_ + 'Hand']); rel = LOC[L_ + 'Hand'].T @ np.swapaxes(RF, -1, -2) @ Rm; q = glb.quat(rel); q = q * np.where(q[..., 3:] < 0, -1, 1); tw = np.degrees(2 * np.arctan2(q[..., 1], q[..., 3])); fx = np.degrees(np.arccos(np.clip(rel[..., 1, 1], -1, 1))); e = ap(Rt[:, None], El - A[:, None]); alto = np.maximum(0, e[..., 1] - .06) * 100; den = np.maximum(0, .02 - sg * e[..., 0] - np.clip(.10 - np.abs(e[..., 2] - .0), 0, .1) * 0) * 100; co[:, i] += (fx / 28) ** 2 + (np.maximum(0, np.abs(tw) - 55) / 16) ** 2 + (tw / 90) ** 2 * .4 + (alto / 10) ** 2 + (den / 9) ** 2 + (1 - np.cos(a)) * 1.1 + (np.maximum(0, fx - 55) / 6) ** 2
    J = co[0].copy(); B = []; V = [(a, b) for a in range(-2, 3) for b in range(-2, 3)]
    for t in range(1, T): c = np.stack([np.roll(J, (a, b), (0, 1)) + .30 * (a * a * (24 / ns) ** 2 * .8 + b * b * (36 / ng) ** 2) for a, b in V]); k = c.argmin(0); B.append(k); J = c.min(0) + co[t]
    st = np.unravel_index(J.argmin(), J.shape); se = [st]
    for k in B[::-1]: a, b = V[k[se[-1]]]; se.append(((se[-1][0] - a) % ns, (se[-1][1] - b) % ng))
    se = np.array(se[::-1]); li = lambda q, n: gaussian_filter1d(np.unwrap(q * 2 * np.pi / n), .035 * M.fps, mode='nearest'); a, g = li(se[:, 0], ns), li(se[:, 1], ng); z = np.cos(g)[:, None] * z0 + np.sin(g)[:, None] * x0; Rp = terna(y, z); W, Rm = M.mano_da_presa(l, C, Rp); d = nz(W - A); e1 = nz(giu - d * (giu * d).sum(1, keepdims=True)); po = np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * np.cross(d, e1); M._due_ossa(L_ + 'Arm', L_ + 'ForeArm', L_ + 'Hand', W, po, Rm, np.ones(T)); M.comodo = J.min() / T; return M
def _trasporta(y, z):
    """riferimento che segue y senza girarci attorno (niente salti quando il colpo cambia verso)"""
    o = [nz(z - y[0] * (z @ y[0]) + 1e-9)]
    for i in range(1, len(y)): v = o[-1] - y[i] * (o[-1] @ y[i]); o.append(nz(v))
    return np.array(o)
def _orient(v, x, off): y0 = nz(off); x0 = np.array([1., 0, 0]); x0 = nz(x0 - y0 * (x0 @ y0)); K = np.stack([x0, y0, np.cross(x0, y0)], 1); X = nz(x - v * (x * v).sum(-1, keepdims=True)); return np.stack([X, v, np.cross(X, v)], -1) @ K.T
def _torci(M, k=.5):
    """metà della rotazione della mano sul suo asse passa all'avambraccio (il bracciale gira con la mano)"""
    for L_ in ('Left', 'Right'):
        h = L_ + 'Hand'; f = L_ + 'ForeArm'; rel = LOC[h].T @ M.L[h]; q = glb.continui(glb.quat(rel)); q = q * (1 if np.median(q[:, 3]) >= 0 else -1); tw = np.unwrap(2 * np.arctan2(q[:, 1], q[:, 3])); ax = LOC[h][:, 1]; G = attorno(np.broadcast_to(ax, (M.T, 3)), tw * k); M.L[f] = M.L[f] @ G; M.L[h] = np.swapaxes(G, -1, -2) @ M.L[h]
    return M
def _sul_posto_radice(M):
    """toglie lo spostamento della radice (curva in M.radice): il gioco lo rimette con ev['avanza'] a 30 al secondo"""
    r = M.radice; M.p = M.p - r; M.strada = r; k = np.arange(0, M.T, 2); M.ev['avanza'] = [round(float(v), 3) for v in r[k, 2]]; 
    if np.abs(r[:, 0]).max() > .01: M.ev['lato'] = [round(float(v), 3) for v in r[k, 0]]
    return M
Mossa.torci = _torci; Mossa.sul_posto_radice = _sul_posto_radice

# ------------------------------------------------------------------ guardia (una sola per tutto il gioco) e leggera 1
# guardia (rifatta dal revisore guardandola nel gioco vero): lama bassa in fuori a destra, che si vede anche di spalle; mano sinistra aperta, avanti e staccata dal fianco, gomito a 55 gradi
G = dict(B=(20, 5, 0, -9.5), P=(28, 11, 0), M=(.288, -.350, .193), L=(-.033, -.122, .992), S=(-.548, -.230, .207), piedeS=(-.13, .24, -5), piedeD=(.15, -.24, 45), poloD=(.30, -.85, -.45), manoS=.10, mira=(0, 1.46, 3.0))
def _piu(a, *d): return tuple(float(p + q) for p, q in zip(a, d))
def guardia(dur=3.6):
    K = Chiavi(dur); on = 2 * np.pi / dur; x = np.linspace(0, dur, 25); br = lambda t: .5 * (1 - math.cos(on * t)); K.B = [(t, _piu(G['B'], 0, 0, 0, -.7 * br(t))) for t in x]; K.P = [(t, _piu(G['P'], .5 * math.sin(on * t), -1.2 * br(t), 0)) for t in x]; K.M = [(t, _piu(G['M'], 0, .004 * (math.cos(on * .25) - math.cos(on * (t - .25))), 0)) for t in x]; K.L = [(t, _piu(G['L'], 0, .014 * (math.sin(on * (t - .40)) + math.sin(on * .40)), 0)) for t in x]; K.S = [(t, _piu(G['S'], 0, .004 * (math.sin(on * (t - .2)) + math.sin(on * .2)), 0)) for t in x]; K.manoS = [(0, G['manoS'])]; K.polo['D'] = G['poloD']; K.piede('S', (0, dur, *G['piedeS'])); K.piede('D', (0, dur, *G['piedeD'])); M = K.costruisci(); M.loop = True; return M
def leggera1():
    K = Chiavi(.90); K.B = [(0, G['B']), (.20, (36, 2, 4, -9)), (.26, (36, 2, 4, -9)), (.37, (-8, 6, 0, -13)), (.46, (-30, 10, -4, -15)), (.60, (-26, 9, -3, -13)), (.90, G['B'])]; K.P = [(0, G['P']), (.20, (56, 0, 6)), (.26, (57, 0, 6)), (.37, (4, 12, -4)), (.46, (-40, 16, -8)), (.53, (-45, 16, -8)), (.62, (-40, 15, -7)), (.90, G['P'])]
    K.M = [(0, G['M']), (.20, (.50, .24, -.14)), (.26, (.50, .25, -.15)), (.37, (.12, .06, .57)), (.46, (-.12, -.20, .38)), (.53, (-.14, -.24, .33)), (.62, (-.12, -.26, .34)), (.90, G['M'])]; K.L = [(0, G['L']), (.10, (.10, .62, .60)), (.20, (.35, .62, -.70)), (.26, (.36, .60, -.72)), (.37, (-.10, .02, .99)), (.46, (-.86, -.42, .28)), (.53, (-.84, -.42, -.34)), (.62, (-.86, -.42, -.20)), (.90, G['L'])]
    K.S = [(0, G['S']), (.20, (-.20, -.10, .34)), (.37, (-.34, -.16, .06)), (.46, (-.36, -.24, -.10)), (.62, (-.36, -.25, -.08)), (.90, G['S'])]; K.radice = [(0, (0, 0)), (.16, (0, .03)), (.37, (0, .42)), (.50, (0, .58)), (.60, (0, .60)), (.90, (0, .60))]
    K.piede('S', (0, .55, -.13, .24, -5), (.74, .90, -.13, .84, -5)); K.piede('D', (0, .13, .15, -.24, 45), (.33, .62, .12, .78, 5), (.86, .90, .15, .36, 45)); M = K.costruisci(); M.ev.update(strike=[.32, .46], cancel=.54, dist=.60); return M
if __name__ == '__main__':
    import time; t0 = time.time(); A = guardia(); print('guardia', round(time.time() - t0, 1), A.comodo, difetti(A)); t0 = time.time(); B = leggera1(); print('L1', round(time.time() - t0, 1), B.comodo, difetti(B)); foglio(A, 'prove/chi_g.png', 4, viste=(35, 90, 180), t=[0, .9, 1.8, 2.7], w=330, h=360); foglio(B, 'prove/chi_l1.png', t=[0, .10, .20, .26, .32, .37, .42, .46, .53, .70, .90], viste=(35, 90, 180), w=190, h=230)
