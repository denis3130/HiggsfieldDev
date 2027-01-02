"""I movimenti delle persone vive di «Codice rosso» (colleghi, amici, paziente sulla barella): vere registrazioni, 100STYLE e CMU.

  python vivi.py [nome …]       costruisce le clip chieste (tutte se non dici nulla) e ne disegna i fogli in /opt/lab/vivi/
  python vivi.py --scrivi       le costruisce tutte e scrive assets/clip/vivi.json (con --senza-fogli non disegna)

Le braccia di chi impugna un'arma o spinge la barella si aggiustano nel gioco (src/vivi/): qui contano le gambe, il busto e la testa.
"""
import os, sys
from officina import *
import clip as zombi
from clip import scrivi, controlla

CLIP = {}
S = scheletro('m')
FOGLI = '/opt/lab/vivi/'


def clip(nome):
    def f(g): CLIP[nome] = g; return g
    return f


def vivo(m, seme=1, chiusa=(.9, .9)):
    """Mani morbide di una persona sveglia, bocca quasi chiusa."""
    m.mandibola(1.5); return m.dita(seme, .8, chiusa[0], chiusa[1], .25)


# ---- in piedi, con l'arma spianata -------------------------------------------------------------------------------------------------------
@clip('fermo')
def _(): m = Moto.prendi(S, 'Swat_ID', 2, 11).suolo().fronte().chiudi(3, 6, sfuma=.6, dritto=False); m.scosta().piedi(soglia=.25).a_terra(); return vivo(m, 1)


@clip('avanti')  # passo di squadra, 1,4 m/s
def _(): m = Moto.prendi(S, 'Swat_FW', .5, 9.5).raddrizza().suolo().chiudi(.9, 2.2, petto=45).in_asse(.3); m.passo(1.35); m.scosta().larghi().piedi(soglia=.6, minimo=.07); return vivo(m, 2)


@clip('svelto')  # passo svelto con l'arma spianata, 2,2 m/s
def _(): m = Moto.prendi(S, 'Swat_FR', 8, 36).raddrizza(.35).suolo().chiudi(.7, 1.8, petto=45).in_asse(.2); m.passo(1.55); m.scosta().larghi().piedi(soglia=.9, minimo=.05); return vivo(m, 3)


@clip('corsa')  # corsa vera
def _(): m = Moto.prendi(S, 'cmu_16_45', 0, None).raddrizza(.35).suolo().chiudi(.5, .95, sfuma=.12).in_asse(0); m.ripeti(2); m.busto(5); m.scosta().larghi().piedi(soglia=1.3, minimo=.05, alto=.06); return vivo(m, 4, (1.2, 1.2))


@clip('indietro')  # arretra con l'arma spianata: nel gioco la velocita' e' negativa
def _():
    m = Moto.prendi(S, 'Swat_BW', 43.5, 48).raddrizza().suolo().chiudi(.8, 2.2, petto=180); m.passo(1.55); m.scosta().larghi().piedi(soglia=.6, minimo=.07); m = vivo(m, 5); m.gira(np.pi); m.vel = -m.vel; return m


@clip('spinge')  # dietro alla barella: busto un po' avanti, passi lunghi
def _(): m = Moto.prendi(S, 'LawnMower_FR', 16, 42).raddrizza(.35).suolo().chiudi(.8, 1.9, petto=40).in_asse(.1); m.passo(1.25).busto(7); m.testa([1, 0, 0], -9); m.scosta().larghi().piedi(soglia=.8, minimo=.06); return vivo(m, 6, (1.5, 1.5))


# ---- soccorso -----------------------------------------------------------------------------------------------------------------------------
@clip('ginocchio')  # in ginocchio accanto a chi e' a terra
def _(): m = Moto.prendi(S, 'cmu_23_03', 2.0, 4.3).suolo().fronte().chiudi(1.2, 2.2, sfuma=.5, dritto=False); m.piedi(soglia=.25); return vivo(m, 7, (.5, .5))


@clip('seduto')  # a terra ferito: appoggiato su un braccio, l'altro libero per la pistola
def _(): m = Moto.prendi(S, 'cmu_82_05', 2.0, 9.0).suolo().fronte().chiudi(3, 6, sfuma=.8, dritto=False); m.testa([1, 0, 0], 4); return vivo(m, 8, (.2, 1.4))


@clip('alza')  # da seduto a in piedi
def _():
    m = Moto.prendi(S, 'cmu_140_08', 2.55, 5.9).suolo().fronte(-40); m.tempi([(0, 0), (.45, 1.1), (1.0, 2.3), (1.5, m.dur)]); m.cammino(); m.eventi = [dict(t=1.3, n='piede_sx')]; return vivo(m, 9)


@clip('crolla')  # cede e finisce seduto a terra: la stessa alzata al contrario
def _():
    m = Moto.prendi(S, 'cmu_140_08', 2.55, 5.9).suolo().fronte(-40); m.r, m.rad, m.cav = m.r[::-1].copy(), m.rad[::-1].copy(), {l: x[::-1].copy() for l, x in m.cav.items()}; m.tempi([(0, 0), (.28, 1.0), (.60, 2.2), (.90, m.dur)])
    m.cammino(); m.eventi = [dict(t=.45, n='tonfo')]; return vivo(m, 10)


@clip('steso')  # il paziente sulla barella: respira a fatica, gira un po' la testa, una mano trema
def _():
    T = 6.; m = Moto.riposo(S, T, True); t = m.t; n = lambda k, b=(1, 2, 3): rumore(m.F, 60, T, 510 + k, b); f = 2 * np.pi * t / T; resp = np.sin(3 * f) + .25 * np.sin(6 * f + .6)
    # schienale alzato di 32 gradi: il bacino ne prende una parte, il busto il resto
    m.corpo(-66, 0, 0); m.rad = np.stack([0 * t, .111 + 0 * t, 0 * t], 1); m.busto(15 + 1.5 * resp, .8 * n(1), 1.2 * n(2), testa=False); m.testa([1, 0, 0], -2 + 2 * n(3)); m.testa([0, 1, 0], 15 * n(4, (1, 2))); m.testa([0, 0, 1], 5 * n(5, (1, 2)))
    for l, d in (('L', 1), ('R', -1)):
        W, P = m.mondo(); a = P[:, S.i[f'{l} Thigh']]; m.arto(l, 'gamba', a + np.array([d * .035, -.045, .815]), polo=(d * .25, 1, 0)); m.r[:, S.i[f'{l} Foot']] = S.r[S.i[f'{l} Foot']]; m.cav[l] = m.mondo()[1][:, S.i[f'{l} Foot']]
    for l, d, p in (('L', 1, (.160, .345, -.120)), ('R', -1, (-.272, .110, -.030))):
        m.arto(l, 'braccio', np.array(p) + np.stack([0 * t, (.007 * resp if l == 'L' else .004 * n(7)), .004 * n(8, (2, 3, 5))], 1), polo=(d * .9, .05, .1)); m.mano(l, (-.75, -.12, .45) if l == 'L' else (.10, -.08, 1), (0, -1, 0))
    m.polsi(60); m.vel = 0.; m.mandibola(5 + 2.5 * np.maximum(0, resp)); return m.dita(11, .55, .5, .6, .8)


def costruisci(n): m = CLIP[n](); m.nome = n; return m.rifinisci().pari()


if __name__ == '__main__':
    from foglio import foglio
    tutte = '--scrivi' in sys.argv; chi = [a for a in sys.argv[1:] if not a.startswith('-')] or list(CLIP); os.makedirs(FOGLI, exist_ok=True); fatte = []
    for n in chi:
        m = costruisci(n); print(controlla(m)[:330], flush=True); fatte.append(m)
        if '--senza-fogli' not in sys.argv: foglio(m, f'{FOGLI}v_{n}.jpg', N=8, viste=((1, .15, .35),), w=150, h=190, testo=f'{n}  {m.dur:.2f} s  {m.vel:.2f} m/s', mondo=False, **(dict(centro_y=.5) if n in ('steso', 'seduto', 'ginocchio') else {}))
    if tutte: scrivi(fatte, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/clip/vivi.json'))
