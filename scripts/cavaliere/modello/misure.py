# misure.py: le superfici di base del cavaliere, comuni a tutti i modellatori. Blender: z su, guarda -y, SUA sinistra = +x, metri. th in RADIANTI: 0 davanti, +90 gradi = sua sinistra, 180 dietro.
# Ogni pezzo parte da qui: se due pezzi usano la stessa superficie + il loro strato, combaciano.
import numpy as np, lamiera as L, scheletro as SC
from lamiera import nz, liscio, campana, spigolo, curva, rad
_S = None
def G(nome):
    """giunto dello scheletro in coordinate Blender"""
    global _S
    if _S is None: _S = SC.costruisci()
    return SC.g2b(_S['P'][nome])
STRATO = dict(farsetto=.012, maglia=.016, piastra=.024, sopra=.030, gonnella=.036, scarselle=.045, cintura=.050, mantello=.014)     # distanza dalla pelle; il mantello è misurato dal dorso della corazza
Y0 = -.030                                                                                                             # asse verticale di busto e falde (y)
def _anello(z, Z, yf, yb, w, ef, eb): f = lambda t: curva(Z, t)(np.clip(z, Z[0], Z[-1])); return f(yf), f(yb), f(w), f(ef), f(eb)
def _super(th, yf, yb, w, ef, eb, y0=Y0):
    """raggio dal centro (0,y0) di una sezione con mezza larghezza w, davanti a yf (negativo) e dietro a yb"""
    c, s = np.cos(th), np.sin(th); d = np.where(c >= 0, y0 - yf, yb - y0); e = np.where(c >= 0, ef, eb); return (np.abs(s / w) ** e + np.abs(c / d) ** e + 1e-12) ** (-1 / e)
_Z = [1.10, 1.13, 1.16, 1.20, 1.28, 1.36, 1.43, 1.47, 1.51]
def busto(th, z, gioco=0.):
    """superficie ESTERNA della corazza (petto e dorso): raggio dal centro (0, Y0). Vita a 1.13, massimo a 1.28. Petto con costola mediana morbida"""
    yf, yb, w, ef, eb = _anello(z, _Z, [-.160, -.156, -.160, -.171, -.184, -.178, -.162, -.147, -.125], [.084, .080, .080, .085, .099, .107, .107, .100, .086], [.160, .1535, .156, .164, .183, .182, .176, .168, .150], [2.35] * 9, [2.5, 2.5, 2.5, 2.6, 2.8, 2.9, 2.9, 2.8, 2.6])
    r = _super(th, yf, yb, w, ef, eb); a = np.arctan2(np.sin(th), np.cos(th)); k = liscio(z, 1.12, 1.22) * liscio(z, 1.49, 1.42); r = r + .0055 * k * np.exp(-np.abs(a) / rad(9)); sc = campana(np.abs(np.abs(a) - rad(146)), 0, rad(20)) * campana(z, 1.405, .055); ca = np.exp(-((np.abs(a) - np.pi) / rad(7)) ** 2) * liscio(z, 1.13, 1.20) * liscio(z, 1.49, 1.44); return r + .008 * sc - .007 * ca + gioco
def punto_busto(th, z, gioco=0.): r = busto(th, z, gioco); return np.stack(np.broadcast_arrays(r * np.sin(th), Y0 - r * np.cos(th), z), -1)
def orlo_busto(th):
    """quota del bordo alto della corazza: scollo davanti 1.462, spalle 1.505, giro manica fino a 1.335 sotto l'ascella, nuca 1.505"""
    a = np.degrees(np.abs(np.arctan2(np.sin(th), np.cos(th)))); return np.interp(a, [0, 14, 28, 38, 43, 47, 53, 62, 75, 90, 104, 116, 124, 129, 134, 142, 160, 180], [1.462, 1.466, 1.480, 1.497, 1.497, 1.480, 1.425, 1.372, 1.343, 1.335, 1.345, 1.378, 1.430, 1.482, 1.503, 1.507, 1.506, 1.505])
_ZF = [.92, .955, 1.00, 1.05, 1.09, 1.125, 1.15]
def falda(th, z, gioco=0.):
    """superficie ESTERNA delle falde (campana da vita 1.13 a orlo .955 davanti e ai lati, .975 dietro)"""
    yf, yb, w, ef, eb = _anello(z, _ZF, [-.186, -.183, -.179, -.172, -.166, -.160, -.158], [.146, .140, .130, .114, .098, .086, .082], [.209, .205, .198, .186, .174, .162, .157], [2.3] * 7, [2.3] * 7); return _super(th, yf, yb, w, ef, eb) + gioco
def punto_falda(th, z, gioco=0.): r = falda(th, z, gioco); return np.stack(np.broadcast_arrays(r * np.sin(th), Y0 - r * np.cos(th), z), -1)
_ZE = [1.630, 1.665, 1.70, 1.76, 1.80, 1.84, 1.868, 1.888, 1.900, 1.906]
def elmo(th, z, gioco=0.):
    """coppo del bacinetto: (raggio, y del centro). Vertice a 1.906, arretrato; la nuca scende a 1.63; mezza larghezza massima .107"""
    yf, yb, w, ef, eb = _anello(z, _ZE, [-.166, -.174, -.180, -.184, -.175, -.147, -.107, -.066, -.032, -.004], [.070, .075, .078, .082, .082, .076, .064, .048, .033, .016], [.101, .103, .105, .107, .102, .086, .064, .042, .024, .008], [2.15] * 10, [2.05] * 10); y0 = (yf + yb) / 2; return _super(th, yf, yb, w, ef, eb, y0) + gioco, y0
def punto_elmo(th, z, gioco=0.): r, y0 = elmo(th, z, gioco); return np.stack(np.broadcast_arrays(r * np.sin(th), y0 - r * np.cos(th), z), -1)
COLLO = np.array([0, -.036]); RCOLLO = .0875                                                                      # maglia al collo: centro (x,y) e raggio a quota 1.585
SPALLA = {'Left': G('LeftArm'), 'Right': G('RightArm')}
CERI = [dict(p=(.325, .018, 1.578), h=.060, r=.018), dict(p=(.262, .050, 1.584), h=.105, r=.0195), dict(p=(.196, .070, 1.588), h=.150, r=.0205)]     # base sul vassoio, altezza, raggio: dal più basso (fuori) al più alto (verso il collo)
def vassoio(x, y):
    """quota della faccia superiore del portacero (piatto raccogli-cera) sulla spalla sinistra: x .125-.355, y -.105 (davanti) .. +.150 (dietro)"""
    return 1.582 - .030 * np.clip((x - .24) / .12, 0, 1) ** 2 - .085 * np.clip((-y - .02) / .10, 0, 1) ** 2 - .10 * np.clip((y - .085) / .08, 0, 1) ** 2
def dorso_mantello(x, z, gioco=0.):
    """y della schiena (corazza sopra la vita, falde sotto) alla quota z e ascissa x, più gioco: qui appoggia il mantello"""
    x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float)); yb = np.where(z > 1.13, curva(_Z, [.084, .080, .080, .085, .099, .107, .107, .100, .086])(np.clip(z, _Z[0], _Z[-1])), curva(_ZF, [.146, .140, .130, .114, .098, .086, .082])(np.clip(z, _ZF[0], _ZF[-1]))); w = np.where(z > 1.13, curva(_Z, [.160, .1535, .156, .164, .183, .182, .176, .168, .150])(np.clip(z, _Z[0], _Z[-1])), curva(_ZF, [.209, .205, .198, .186, .174, .162, .157])(np.clip(z, _ZF[0], _ZF[-1]))); e = 2.6; k = np.clip(1 - np.abs(x / w) ** e, 0, 1) ** (1 / e); return Y0 + (yb - Y0) * k + gioco
A = L.arti(); CO, ST, BR, AV = A['coscia'], A['stinco'], A['braccio'], A['avambraccio']                      # assi degli arti sinistri (il destro si fa con L.specchia, tranne dove la scheda dice diverso)
