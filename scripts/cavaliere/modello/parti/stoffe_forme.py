# stoffe_forme.py: dai cartamodelli alla stoffa caduta (mantello e gonnella), con memoria su disco finché cartamodello e ingombri non cambiano
import numpy as np, os, sys, hashlib, time
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import misure as M, lamiera as L, stoffe_sim as SM
from lamiera import curva, liscio, nz, rad, campana
MEMO = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'prove', 'stoffe_sim_%s.npz')
def memo(nome, arg, f):
    k = hashlib.md5(b''.join(np.ascontiguousarray(np.asarray(a, float)).tobytes() for a in arg) + open(SM.__file__, 'rb').read()).hexdigest(); p = MEMO % nome
    if os.path.exists(p):
        z = np.load(p)
        if str(z['k']) == k: return z['P']
    t = time.time(); P = f(); np.savez(p, P=P, k=k); print(f'  {nome}: simulata in {time.time() - t:.0f} s'); return P

# ------------------------------------------------------------ mantello
TV = .379                       # metri di stoffa dalla spalla alla vita (il percorso vero e' circa 38 cm: il resto sbuffa sopra la cintura)
TT = 1.200                      # metri di stoffa in tutto
ZV = 1.122                      # quota della vita (centro del cinturone)
BOR = [np.array([-.115, 0, 1.499]), np.array([.070, 0, 1.489])]      # le due borchie (x, z)
SPACCO = .030                   # x dello spacco in vita
S0 = .640                       # frazione del cartamodello dove passa lo spacco
_t = [0, .09, .20, .30, TV, .50, .75, 1.0, TT]
LARG = curva(_t, [.236, .284, .318, .345, .388, .440, .535, .620, .650])          # stoffa tagliata: larghezza a ogni altezza
XR = curva(_t, [-.140, -.170, -.181, -.172, -.134, -.162, -.196, -.222, -.234]); XL = curva(_t, [.066, .068, .076, .092, .112, .148, .188, .214, .222])  # dove cadono i due bordi
def XS(t): return SPACCO + .0 * t - .034 * liscio(t, TV + .10, TT), SPACCO + .022 * liscio(t, TV + .06, TT)                # i due lembi dello spacco: coda destra, coda sinistra
FASE = curva([0, .10, .24, .35, .50, .64, .75, .88, 1], [0, .5, 1.0, 1.5, 2.1, 2.7, 3.2, 3.9, 4.3])            # pieghe: passi tutti diversi (3 e mezza a destra, 2 a sinistra)
def cartamodello(s, t): return np.stack(np.broadcast_arrays(LARG(t) * (s - .5), -t), -1)
def mantello(nu=79, nv=121, passi=300, giri=24, extra=()):
    s = np.linspace(0, 1, nu); t = np.linspace(0, TT, nv); S, T = np.meshgrid(s, t); R = cartamodello(S, T); R[..., 1] *= 1 + .040 * liscio(T, .12, .30) * (campana(S, .22, .16) + .55 * campana(S, .80, .14) - .25) * (T <= TV + 1e-6) if False else 1; lungo = .012 * campana(S, .13, .10) + .008 * campana(S, .87, .09) - .003; R[..., 1] -= lungo * liscio(T, .15, TV); H, hx, hz, hq = SM.campo_schiena(extra); H = H + .0075; cam = lambda x, z: np.array([SM._campo(H, hx, hz, hq, float(a), float(b)) for a, b in zip(np.ravel(x), np.ravel(z))]).reshape(np.shape(x))
    iv = int(np.argmin(abs(t - TV))); ic = int(np.argmin(abs(s - S0))); a, b = XS(T); s0 = s[ic]; X = np.where(S <= s0, XR(T) + (a - XR(T)) * S / s0, b + (XL(T) - b) * (S - s0) / (1 - s0)); k = np.clip(T / TV, 0, 1)
    fi = 2 * np.pi * (FASE(S) + .10 * np.sin(5 * T + 9 * S)) + .6; fi2 = fi * .5 + 2.2 + 5 * T
    dx = np.gradient(X, axis=1) / np.gradient(R[..., 0], axis=1); ro = np.clip(1 / np.maximum(dx, .2), 1, 2.2); lam = 1 / np.maximum(np.abs(np.gradient(fi / 2 / np.pi, axis=1) / np.gradient(X, axis=1)), 5); A = np.clip(lam / np.pi * np.sqrt(np.maximum(ro - 1, 0) * 1.1), 0, .024)
    from scipy.ndimage import gaussian_filter
    A = gaussian_filter(A, (3, 3), mode='nearest'); A = A * np.where(T < TV, .35 + .9 * liscio(T, .20, TV) + .25 * (1 - liscio(np.minimum(S, 1 - S), .05, .22)), 1.); vita = 1 - np.exp(-((T - TV) / .035) ** 2); X = X - (.22 * lam * np.sin(2 * fi) / 2 / np.pi) * (ro > 1.02) * liscio(T, TV, TV + .2)                                    # colmi larghi, gole strette
    rag = lambda sx, tx, f, w: np.cos(f * np.arctan2(S * .30 - sx, T - tx + .02)) * np.exp(-(np.hypot(S * .30 - sx, T - tx) / w) ** 2) * liscio(np.hypot(S * .30 - sx, T - tx), .02, .07); vent = 0 * (.0055 * rag(.035, 0, 13, .20) + .0050 * rag(.285, 0, 12, .17)) * (T < TV); y_ = vent + A * (np.cos(fi) + .25 * np.cos(fi2)) * vita; cord = -.020 * (4 * S * (1 - S)) ** 1.0; Z = np.where(T <= TV, (1.493 - .004 * S - .014 * (1 - liscio(S, 0, .13)) + cord) * (1 - k) + ZV * k, ZV - (T - TV)); Y = cam(X, Z) + .003 + (A * 1.1 + .004) * vita + y_; W = np.ones((nv, nu)); P = np.stack([X, Y, Z], -1)
    for j in range(iv - 1, iv + 2): W[j] = 0; P[j, :, 2] = ZV - (t[j] - t[iv]); P[j, :, 1] = cam(P[j, :, 0], P[j, :, 2]) + .0015
    orl = (np.abs(s - .115) < .055) | (s > .91)
    for j in range(3): W[j, orl] = 0; W[0] = 0; P[j, :, 1] = cam(P[j, :, 0], P[j, :, 2]) + .004 + .0025 * np.cos(2 * np.pi * 9 * s + 1)
    tg = np.zeros((nv, nu), np.int64); tg[iv + 3:, ic] = 1; vuoto = np.zeros((0, 4, 3)); gu = (.010 + .080 * (liscio(S, .16, .0) + liscio(S, .84, 1.))) * (T < TV) + .012 * (T >= TV)
    arg = [P, W, R, tg, [passi, giri], np.round(H, 3), gu]
    P = memo('mantello', arg, lambda: SM.simula(P.copy(), W, R, tg, passi, giri, 6, .84, False, H, hx, hz, hq, vuoto, np.zeros((0, 1, 1)), 0., 0., np.zeros((1, 1)), 0., .02, .965, .35, P.copy(), gu, .3))
    return dict(P=P, R=R, s=s, t=t, ic=ic, iv=iv)

def festone(nu=51, nv=23, passi=260, giri=24):
    """il bordo alto rovesciato in fuori: una striscia di lana raccolta nelle due borchie, che cade a festone (pieghe a U)"""
    H, hx, hz, hq = SM.campo_schiena(); m = mantello()['P'][:60]; from scipy.interpolate import griddata; Xg, Zg = np.meshgrid(hx + np.arange(H.shape[1]) * hq, hz + np.arange(H.shape[0]) * hq); q = m.reshape(-1, 3); sopra = griddata(q[:, [0, 2]], q[:, 1], (Xg, Zg), 'linear', -1.); H = np.maximum(H + .008, sopra + .0065); cam = lambda x, z: np.array([SM._campo(H, hx, hz, hq, float(a), float(b)) for a, b in zip(np.ravel(x), np.ravel(z))]).reshape(np.shape(x)); a, b = BOR[0], BOR[1]; s = np.linspace(0, 1, nu); t = np.linspace(0, 1, nv); S, T = np.meshgrid(s, t); lu = .206 + .058 * T; R = np.stack([lu * (S - .5), -.066 * T * (.45 + .66 * np.sin(np.pi * S) ** .7)], -1); f = S ** (1.12); sag = (.006 + .026 * T) * (4 * f * (1 - f)); X = a[0] + (b[0] - a[0]) * S; Z = a[2] + .004 + (b[2] - a[2]) * S - .026 * T * (1 - .9 * np.sin(np.pi * S)) - sag; Y = cam(X, Z) + .003 + .008 * np.sin(np.pi * S) * (1 + np.cos(2 * np.pi * (2.4 * T + .1))); W = np.ones((nv, nu)); W[:, [0, 1, -2, -1]] = 0; P = np.stack([X, Y, Z], -1)
    P[:, [0, 1, -2, -1], 1] = cam(P[:, [0, 1, -2, -1], 0], P[:, [0, 1, -2, -1], 2]) + .002 + .003 * np.cos(2 * np.pi * 2 * t)[:, None]; tg = np.zeros((nv, nu), np.int64); vuoto = np.zeros((0, 4, 3)); gu = np.full((nv, nu), .003)
    return dict(P=memo('festone', [P, W, R, [passi, giri], np.round(H, 3)], lambda: SM.simula(P.copy(), W, R, tg, passi, giri, 5, .80, False, H, hx, hz, hq, vuoto, np.zeros((0, 1, 1)), 0., 0., np.zeros((1, 1)), 0., .0, .965, .35, P.copy(), gu, .5)), R=R, s=s, t=t)
# ------------------------------------------------------------ gonnella: quattro teli separati, cuciti a un giro in vita
GZ0, GL = 1.020, .470
TELI = [(4, 86), (94, 176), (184, 266), (274, 356)]                       # gradi: davanti-sinistra, dietro-sinistra, dietro-destra, davanti-destra (0 = davanti)
def gonnella(k, nu=41, nv=48, passi=220, giri=18):
    a0, a1 = TELI[k]; s = np.linspace(0, 1, nu); t = np.linspace(0, GL, nv); S, T = np.meshgrid(s, t); amp = 1.32 + .34 * T / GL; th = rad(a0 + (a1 - a0) * (s + .012 * np.sin(2 * np.pi * (3.3 * s + .2 * k)))); g = lambda z: M.falda(np.linspace(-np.pi, np.pi, 120, endpoint=False) + np.pi / 120, z)
    r0 = M.falda(th, GZ0) - .020; larg = np.sum(np.hypot(np.diff(r0 * np.sin(th)), np.diff(r0 * np.cos(th)))); R = np.stack([(S - .5) * larg * (amp + .22), -T], -1); th2 = rad((a0 + a1) / 2) + (th - rad((a0 + a1) / 2)) * (1 + .02 * T / GL); r = r0 + .055 * T / GL + .017 * np.sin(2 * np.pi * ((2.6 + .3 * k) * S + .2 + .3 * T)) * liscio(T, 0, .16); P = np.stack([r * np.sin(th2), M.Y0 - r * np.cos(th2), GZ0 - T], -1); W = np.ones((nv, nu)); W[0] = 0; W[1] = 0; P[1] = P[0] - [0, 0, t[1]]
    zz = np.arange(.952, 1.05, .01); fmax = np.stack([g(np.clip(z, .955, 1.15)) - .0085 - .004 * (z > .99) for z in zz]); ga, Rg, tm = SM.assi_gambe(); tg = np.zeros((nv, nu), np.int64)
    gu = np.full((nv, nu), .012)
    return dict(P=memo(f'gonna{k}', [P, W, R, [passi, giri], fmax, Rg], lambda: SM.simula(P.copy(), W, R, tg, passi, giri, 4, .80, False, np.zeros((1, 1)), 0., 0., 1., ga, Rg, tm, .952, fmax, M.Y0, 0., .96, .3, P.copy(), gu, .3)), R=R, s=s, t=t)
if __name__ == '__main__':
    from vedi import vedi; import parti_io as IO, time; t0 = time.time()
    G = [gonnella(k) for k in range(4)]; pg = [L.piastra(g['P'][::-1][::2, ::1], sp=.003, fuori=(0, M.Y0, .8), mat='lana_scura', nome=f'g{k}').osso('Hips') for k, g in enumerate(G)]; m = mantello(extra=pg); ic = m['ic']; P = m['P'][::-1]; n = m['iv']; pz = [L.piastra(P[:, :ic + 1], sp=.004, fuori=(0, -.2, .9), mat='lana', nome='a').osso('Hips'), L.piastra(P[:, ic + 1:], sp=.004, fuori=(0, -.2, .9), mat='lana', nome='b').osso('Hips')]; print(time.time() - t0, 's'); al = IO.altri('stoffe')
    V = [dict(az=a, el=4, centro=(0, 0, .95), alto=1.35, nome=str(a)) for a in (180, 215, 145, 90, 270)]; vedi(pz + pg + al, 'prove/sto_sim.png', V, w=400, h=620); vedi(pz + pg, 'prove/sto_sim2.png', V[:3] + [dict(az=0, centro=(0, 0, .85), alto=.8), dict(az=60, centro=(0, 0, .85), alto=.8)], w=400, h=620, tinta='creta')
