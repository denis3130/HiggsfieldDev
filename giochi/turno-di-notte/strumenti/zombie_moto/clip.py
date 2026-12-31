"""Tutte le clip degli zombie: da quale registrazione vengono e che cosa ci si aggiunge.

  python clip.py [nome …]       costruisce le clip chieste (tutte se non dici nulla) e scrive i fogli in /opt/lab/zombie_moto/clip/
  python clip.py --scrivi       le costruisce tutte e scrive assets/clip/zombie.json (con --senza-fogli non disegna)
"""
import json, os, sys
from officina import *

CLIP = {}
S = scheletro('m')


def clip(nome):
    def f(g): CLIP[nome] = g; return g
    return f


def morto(m, seme, bocca=(8, 7), testa=(0, 0, 0), scatti=0, artiglio=1., L=None, R=None, tremito=1.):
    """Quello che un attore non fa: testa storta che ciondola e scatta, mandibola molle, dita ad artiglio."""
    T = m.dur if m.ciclo else max(m.dur, 2.5); n = lambda k, b=(1, 2, 3): rumore(m.F, m.fps, T, seme * 10 + k, b, m.ciclo)
    for k, (asse, g, a) in enumerate((([1, 0, 0], testa[0], 4.), ([0, 0, 1], testa[1], 5.), ([0, 1, 0], testa[2], 5.))): m.testa(asse, g + a * n(k))
    if scatti:
        g = np.random.default_rng(seme + 77); y = np.zeros(m.F)
        for q in range(scatti):
            c = (q + g.uniform(.25, .75)) / scatti * m.dur; u = m.t - c; y += np.where(u > 0, np.exp(-np.abs(u) * 9) * np.sin(np.clip(u, 0, 9) * 34), 0) * g.choice([-1, 1]) * g.uniform(.7, 1.1)
        m.testa([0, 0, 1], y * 13); m.testa([0, 1, 0], y * 9)
    m.mandibola(np.clip(bocca[0] + bocca[1] * n(5, (1, 2, 3, 4)), 1, 30)); return m.dita(seme, artiglio, L, R, tremito)


# ---- camminate ----------------------------------------------------------------------------------------------------------------------------
@clip('cammina_1')  # la vera camminata da zombie di un attore: busto che ondeggia, braccia piegate
def _(): m = Moto.prendi(S, 'cmu_120_22', 1.5, 10, tempo=1.18).raddrizza().suolo().chiudi(2.6, 5); m.passo(1.3).busto(5); m.testa([1, 0, 0], -8); m.piedi(); return morto(m, 1, (9, 7), (0, 6, 0), 1)


@clip('cammina_2')  # braccia protese
def _(): m = Moto.prendi(S, 'Zombie_FR', 11, 20).raddrizza().suolo().chiudi(3, 5.2); m.testa([1, 0, 0], -14); m.piedi(); return morto(m, 2, (13, 8), (0, -9, 0), 1)


@clip('cammina_3')  # ubriaca
def _(): m = Moto.prendi(S, 'Drunk_FW', 17, 29, tempo=1.1).raddrizza().suolo().chiudi(2.4, 5, petto=40).in_asse(); m.passo(1.1).busto(6); m.scosta().piedi(); return morto(m, 3, (9, 7), (-6, 9, 0), 1)


@clip('cammina_4')  # trascina la gamba sinistra
def _(): m = Moto.prendi(S, 'DragLeftLeg_FW', 11, 20, tempo=1.25).raddrizza().suolo().chiudi(2.6, 5); m.passo(1.3).busto(8, 4); m.piedi(trascina='L'); return morto(m, 4, (10, 7), (-16, 12, 5))


@clip('cammina_5')  # zoppa
def _(): m = Moto.prendi(S, 'LimpRight_FR', 1, 10).raddrizza().suolo().chiudi(3, 5.2); m.busto(10); m.larghi().piedi(); return morto(m, 5, (9, 6), (0, -10, 0), 1)


@clip('cammina_6')  # mano sul ventre
def _(): m = Moto.prendi(S, 'cmu_105_26', 3.5, 14).raddrizza().suolo().chiudi(2.4, 5); m.scosta().piedi().a_terra(); return morto(m, 6, (7, 6), (0, 8, 0))


@clip('cammina_7')  # piegata in avanti
def _(): m = Moto.prendi(S, 'BentForward_FR', 14, 23).raddrizza().suolo().chiudi(3, 5).in_asse(); m.testa([1, 0, 0], -36); m.piedi(); return morto(m, 7, (12, 8), (0, 0, 0), 2)


@clip('cammina_8')  # goffa, inciampa nei suoi piedi
def _(): m = Moto.prendi(S, 'cmu_105_15', 3, 12).raddrizza().suolo().chiudi(2.6, 5.4); m.larghi().piedi().a_terra(); return morto(m, 8, (8, 7), (0, -6, 0))


@clip('cammina_9')  # rigida, come un cadavere in piedi
def _(): m = Moto.prendi(S, 'Stiff_FR', 11, 21).raddrizza().suolo().chiudi(3, 5); m.piedi(); return morto(m, 9, (15, 6), (8, 20, 0), 2)


# ---- passo svelto (2 m/s): inseguono barcollando -------------------------------------------------------------------------------------------------
def braccia_da(nome, da, a, dur, **k):
    """Un ciclo di sole braccia, lungo `dur` secondi, da mettere sopra un altro."""
    return Moto.prendi(S, nome, da, a, **k).raddrizza().chiudi(dur * .8, dur * 1.2, petto=50).ricampiona(dur)


@clip('svelta_1')
def _(): m = Moto.prendi(S, 'Drunk_FR', 14, 23, tempo=1.22).raddrizza(.35).suolo().chiudi(2, 3.4, petto=40).in_asse(.5); m.passo(1.12).busto(10); m.testa([1, 0, 0], -14); m.scosta().larghi().piedi(soglia=.8, minimo=.07); return morto(m, 21, (14, 7), (0, 5, 0), 1)


@clip('svelta_2')
def _(): m = Moto.prendi(S, 'Angry_FR', 5, 12).raddrizza(.35).suolo().chiudi(1.6, 3.2, petto=40).in_asse(.2); m.ripeti(2); m.busto(8, 5 * rumore(m.F, 60, m.dur, 3)); m.braccia(braccia_da('Zombie_FR', 11, 20, m.dur), 'L', .75); m.testa([1, 0, 0], -16); m.scosta().larghi().piedi(soglia=.8, minimo=.07); return morto(m, 22, (14, 7), (0, -7, 0), 1)


@clip('svelta_3')
def _(): m = Moto.prendi(S, 'WildArms_FR', 3, 20, tempo=1.25).raddrizza(.35).suolo().chiudi(1.6, 3.2, petto=40).in_asse(); m.passo(1.12).busto(12); m.scosta().larghi().piedi(soglia=.8, minimo=.07); return morto(m, 23, (14, 7), (0, 0, 0), 1)


@clip('svelta_4')
def _(): m = Moto.prendi(S, 'LimpRight_FR', 1, 26, tempo=1.4).raddrizza(.35).suolo().chiudi(2, 3.4, petto=40).in_asse(.6); m.passo(1.3).busto(16); m.braccia(braccia_da('Zombie_FR', 11, 20, m.dur), 'R', .8); m.testa([1, 0, 0], -14); m.scosta().larghi().piedi(soglia=.8, minimo=.07); return morto(m, 24, (14, 7), (0, 0, 0), 1)


@clip('svelta_5')
def _(): m = Moto.prendi(S, 'Roadrunner_FR', 3, 20, tempo=1.2).raddrizza(.35).suolo().chiudi(1.6, 3.2, petto=40).in_asse(.15); m.busto(6, 4 * rumore(m.F, 60, m.dur, 5)); m.braccia(braccia_da('Dinosaur_FR', 6, 24, m.dur)); m.testa([1, 0, 0], -14); m.scosta().larghi().piedi(soglia=.8, minimo=.07); return morto(m, 25, (14, 7), (0, 0, 0), 1)


# ---- corsa (4 m/s): gambe di corridori veri, busto e braccia da infetto --------------------------------------------------------------------------------
def corsa(nome, da, a, seme, volte=4, tempo=1., passo=1., avanti=14., giri=(.5, .95)):
    m = Moto.prendi(S, nome, da, a, tempo=tempo).raddrizza(.35).suolo().chiudi(*giri, sfuma=.12).in_asse(.0); m.passo(passo).ripeti(volte); n = lambda k, b=(1, 2, 3, 5): rumore(m.F, 60, m.dur, seme * 7 + k, b)
    for k, l in enumerate('LR'): m.cav[l] = m.cav[l] + np.stack([.018 * n(k, (1, 2, 3)), 0 * m.t, .02 * n(k + 2, (1, 2, 3))], 1)
    m.busto(avanti + 4 * n(4), 5 * n(5), 7 * n(6)); return m


@clip('corsa_1')  # mani avanti, addosso
def _(): m = corsa('cmu_16_45', 0, None, 31); m.braccia(braccia_da('Zombie_FR', 11, 20, m.dur), 'LR', [.85]); m.testa([1, 0, 0], -12); m.scosta().larghi().piedi(soglia=1.3, minimo=.05, alto=.06); return morto(m, 31, (17, 7), (0, 0, 0), 1)


@clip('corsa_2')  # braccia che mulinano
def _(): m = corsa('cmu_127_07', 0, None, 32); m.braccia(braccia_da('WildArms_FR', 3, 20, m.dur)); m.testa([1, 0, 0], -12); m.scosta().larghi().piedi(soglia=1.3, minimo=.05, alto=.06); return morto(m, 32, (17, 7), (0, 8, 0), 1)


@clip('corsa_3')  # un braccio morto, l'altro che cerca
def _(): m = corsa('cmu_09_01', 0, None, 33, tempo=1.12, passo=1.05, avanti=18); m.braccia(braccia_da('LimpRight_FR', 1, 12, m.dur), 'L'); m.braccia(braccia_da('Zombie_FR', 11, 20, m.dur), 'R'); m.testa([1, 0, 0], -16); m.scosta().larghi().piedi(soglia=1.3, minimo=.05, alto=.06); return morto(m, 33, (17, 7), (0, -12, 0), 1)


@clip('corsa_4')  # braccia morte che sbattono, testa bassa
def _(): m = corsa('cmu_35_22', 0, None, 34, avanti=20); m.braccia(braccia_da('Drunk_FR', 14, 23, m.dur)); m.testa([1, 0, 0], -20); m.scosta().larghi().piedi(soglia=1.3, minimo=.05, alto=.06); return morto(m, 34, (17, 7), (6, 12, 0), 1)


@clip('corsa_5')  # storta, un braccio teso
def _(): m = corsa('cmu_09_08', 0, None, 35, avanti=12); m.braccia(braccia_da('Zombie_FR', 11, 20, m.dur), 'L'); m.braccia(braccia_da('Angry_FR', 5, 14, m.dur), 'R'); m.testa([1, 0, 0], -12); m.scosta().larghi().piedi(soglia=1.3, minimo=.05, alto=.06); return morto(m, 35, (17, 7), (0, 10, 0), 1)


# ---- fermi: in piedi ma mai immobili ------------------------------------------------------------------------------------------------------------------
def fermo(nome, da, a, minimo, massimo, **k): return Moto.prendi(S, nome, da, a, **k).suolo().fronte().chiudi(minimo, massimo, sfuma=.6, dritto=False)


@clip('ferma_1')  # ciondola
def _(): m = fermo('cmu_137_15', 2, 22, 4, 6.5); m.busto(6); m.scosta().piedi(soglia=.25).a_terra(); return morto(m, 41, (9, 7), (4, 8, 0), 1)


@clip('ferma_2')  # testa bassa, spalle cadute
def _(): m = fermo('Depressed_ID', 2, 30, 4, 6.5); m.busto(9 + 4 * rumore(m.F, 60, m.dur, 6, (1, 2)), 5 + 5 * rumore(m.F, 60, m.dur, 7, (1, 2))); m.scosta().piedi(soglia=.25); return morto(m, 42, (7, 5), (8, -14, 0), 2)


@clip('ferma_3')  # piegato in due, dondola
def _(): m = fermo('BentForward_ID', 2, 30, 4, 6.5); m.busto(-34 + 5 * rumore(m.F, 60, m.dur, 9, (1, 2)), 5 * rumore(m.F, 60, m.dur, 8, (1, 2)), testa=False); m.testa([1, 0, 0], -22); m.scosta().piedi(soglia=.25); return morto(m, 43, (13, 8), (0, 0, 0), 1)


@clip('ferma_4')  # curvo, mani davanti
def _(): m = fermo('Zombie_ID', 2, 30, 4, 6.5); m.busto(9 + 4 * rumore(m.F, 60, m.dur, 4, (1, 2)), 4 * rumore(m.F, 60, m.dur, 5, (1, 2))); m.braccia(fermo('Dinosaur_ID', 2, 30, m.dur * .8, m.dur * 1.2).ricampiona(m.dur)); m.testa([1, 0, 0], -14); m.scosta().piedi(soglia=.25); return morto(m, 44, (12, 8), (0, 10, 0), 1)


# ---- attacchi: il colpo arriva a 0,46 s, tutto dura 1,15 s (CONFIG.zombie.attacco) ------------------------------------------------------------------------------
COLPO, DURATA = .46, 1.15


def attacco(nome, da, colpo, a, **k):
    m = Moto.prendi(S, nome, da, a, **k).suolo().davanti(); q = colpo - da; m.tempi([(0, 0), (COLPO * .55, q - .20 - .02), (COLPO, q), (DURATA, m.dur)]); m.eventi.append(dict(t=COLPO, n='colpo')); return m


@clip('attacco_1')  # manata destra, col corpo dietro
def _(): m = attacco('cmu_54_02', 8.45, 8.93, 9.75); m.busto(-26, testa=False); m.arriva('R', COLPO, (.02, 1.32, .72), .30, .25); m.cammino().scosta().piedi(soglia=.6); return morto(m, 51, (18, 5), L=1.1, R=np.clip(1.3 - .9 * m.campana(COLPO, .3, .3), 0, 2))


@clip('attacco_2')  # doppia presa dall'alto
def _(): m = attacco('cmu_54_02', 12.7, 13.42, 14.3); m.busto(-26, testa=False); m.percorso(.12).arriva('R', COLPO, (-.18, 1.30, .64), .25, .25); m.arriva('L', COLPO, (.14, 1.34, .64), .25, .25); m.cammino().scosta().piedi(soglia=.6); return morto(m, 52, (20, 5), L=np.clip(.4 + 1.2 * scivolo(m.t, .40, .52), 0, 2), R=np.clip(.4 + 1.2 * scivolo(m.t, .42, .55), 0, 2))


@clip('attacco_3')  # manata sinistra
def _(): m = attacco('cmu_54_02', 10.0, 10.44, 11.3); m.busto(-26, testa=False); m.percorso(.3).arriva('L', COLPO, (-.04, 1.34, .72), .28, .25); m.cammino().scosta().piedi(soglia=.6); return morto(m, 53, (18, 5), R=1.1, L=np.clip(1.3 - .9 * m.campana(COLPO, .3, .3), 0, 2))


@clip('attacco_4')  # ti afferra con tutte e due le mani
def _():
    m = attacco('cmu_30_22', 12.42, 13.20, 14.02); g = m.campana(.62, .25, .45); m.busto(-30 * g, testa=False)
    for l, x in (('R', -.17), ('L', .16)): m.arriva(l, COLPO, (x, 1.32, .64), .22, .3, .10)
    q = .30 * scivolo(m.t, .12, .50); m.rad[:, 2] += q; m.cav['R'][:, 2] += .42 * scivolo(m.t, .14, .44); m.cav['R'][:, 1] += .10 * m.campana(.29, .15, .15); m.cav['L'][:, 2] += .20 * scivolo(m.t, .70, 1.0); m.cav['L'][:, 1] += .06 * m.campana(.85, .15, .15)
    m.testa([1, 0, 0], -30 * m.campana(.40, .25, .3, .35)); m.cammino().scosta().piedi(soglia=.5); return morto(m, 54, (20, 5), artiglio=np.clip(.2 + 1.3 * scivolo(m.t, .40, .54), 0, 2))


@clip('attacco_5')  # morso: un passo, mani alle spalle, la testa scatta avanti
def _():
    m = Moto.prendi(S, 'cmu_120_22', 6.15, 7.3).raddrizza().suolo().davanti(resta=.4); m.tempi([(0, 0), (.38, .55), (DURATA, .95)]); m.eventi.append(dict(t=COLPO, n='colpo')); t = m.t
    m.busto(24 * scivolo(t, .1, .42) * (1 - .7 * scivolo(t, .75, 1.1)), 0, 0)
    for l, x in (('R', -.20), ('L', .19)): m.arriva(l, .36, (x, 1.36, .84), .30, .35, .36, polo=(-.8 if l == 'R' else .8, -.6, -.1))
    scuoti = m.campana(.60, .10, .25, .10) * np.sin(2 * np.pi * 4.2 * (t - .5)); m.testa([1, 0, 0], -46 * m.campana(.40, .32, .3, .3) + 16 * m.campana(.50, .10, .3, .1)); m.testa([0, 0, 1], 24 * m.campana(.42, .25, .4, .15)); m.testa([0, 1, 0], 16 * scuoti)
    m.cammino().scosta().piedi(soglia=.5); m = morto(m, 55, artiglio=np.clip(.3 + 1.3 * scivolo(t, .30, .44), 0, 2)); return m.mandibola(6 + 25 * scivolo(t, .12, .38) * (1 - scivolo(t, .46, .53)) + 9 * scivolo(t, .62, .9))


# ---- colpiti: barcollano 0,8 s. Passi veri all'indietro (o in avanti) piu' il contraccolpo ---------------------------------------------------------------------------
def urto(t, su=.035, giu=.24, da=0.):
    """Contraccolpo: scatto quasi istantaneo, ritorno lento (massimo 1)."""
    u = np.clip(t - da, 0, None); f = lambda u: np.exp(-u / giu) - np.exp(-u / su); q = np.log(giu / su) * giu * su / (giu - su); return f(u) / f(q)


def indietro(da, a, dur, lungo, **k):
    m = Moto.prendi(S, 'Zombie_BW', da, a, **k).raddrizza().suolo(); m.gira(np.pi, m.rad[0]); m.fronte(0, 5); m.ricampiona(dur); z = m.rad[-1, 2] - m.rad[0, 2]
    for l in 'LR': m.cav[l][:, 2] = m.rad[:, 2] + (m.cav[l][:, 2] - m.rad[:, 2]) * np.clip(lungo / z, .8, 1.6)
    m.rad[:, 2] *= lungo / z; return m


def colpo_base(lungo=-.45, dur=.86, braccia=6.):
    """Due passi all'indietro, con le braccia molli di uno che ciondola."""
    m = indietro(5.58, 6.98, dur, lungo); b = Moto.prendi(S, 'Depressed_ID', braccia, braccia + dur).suolo().fronte(); b.r = b.r[:m.F]; b.rad = b.rad[:m.F]; return m.braccia(b)


def finisci_colpo(m, seme, bocca=16): m.cammino(4).scosta().piedi(soglia=.7, minimo=.07); return morto(m, seme, (bocca, 5), artiglio=np.clip(.5 + .6 * scivolo(m.t, .2, .7), 0, 2))


@clip('colpito_testa')
def _():
    m = colpo_base(-.38); t = m.t; u, v = urto(t, .03, .20), urto(t, .06, .30, .05); m.busto(-20 * v, 7 * v, 0, testa=False); m.testa([1, 0, 0], -46 * u + 16 * urto(t, .10, .22, .30)); m.testa([0, 0, 1], 24 * u); m.testa([0, 1, 0], -22 * u)
    for l, d in (('L', 1), ('R', -1)): m.piega(f'{l} UpperArm', [1, 0, 0], -26 * v); m.piega(f'{l} UpperArm', [0, 0, 1], d * 22 * v)
    return finisci_colpo(m, 61)


@clip('colpito_davanti')
def _():
    m = colpo_base(-.52, braccia=11); t = m.t; u, v = urto(t, .04, .26), urto(t, .07, .28, .05); m.busto(26 * u, -6 * v, 9 * u, testa=False); m.testa([1, 0, 0], 26 * urto(t, .03, .12) - 24 * v); m.rad[:, 1] -= .05 * v
    for l, d in (('L', 1), ('R', -1)): m.piega(f'{l} UpperArm', [1, 0, 0], -48 * v); m.piega(f'{l} UpperArm', [0, 0, 1], d * 10 * v)
    return finisci_colpo(m, 62)


@clip('colpito_dietro')
def _():
    m = Moto.prendi(S, 'cmu_22_12', .30, 1.30).suolo().raddrizza().davanti(resta=.3); m.ricampiona(.90); z = m.rad[-1, 2] - m.rad[0, 2]; k = .62 / z
    for l in 'LR': m.cav[l][:, 2] = m.rad[:, 2] * k + (m.cav[l][:, 2] - m.rad[:, 2]) * max(k, .62)
    m.rad[:, 2] *= k; t = m.t; u, v = urto(t, .035, .18), urto(t, .06, .30, .04); m.busto(-26 * u + 10, 0, 6 * v, testa=False); m.testa([1, 0, 0], -36 * u + 8 * v)
    for l, d in (('L', 1), ('R', -1)): m.piega(f'{l} UpperArm', [0, 0, 1], d * 34 * v)
    return finisci_colpo(m, 63)


def spalla(braccia):
    m = colpo_base(-.40, braccia=braccia); t = m.t; u, v = urto(t, .04, .24), urto(t, .06, .30, .03); m.piega('Pelvis', [0, 1, 0], 14 * v, None, ('L Thigh', 'R Thigh')); m.busto(-8 * u, -10 * u, 44 * u, testa=False); m.testa([0, 1, 0], -40 * urto(t, .03, .16) + 6 * v); m.testa([0, 0, 1], 16 * v)
    m.piega('L UpperArm', [1, 0, 0], 40 * v); m.piega('L UpperArm', [0, 0, 1], 30 * v); m.piega('R UpperArm', [1, 0, 0], -36 * v); return m


@clip('colpito_spalla_sx')
def _(): return finisci_colpo(spalla(3), 64)


@clip('colpito_spalla_dx')
def _(): return finisci_colpo(spalla(9).specchia(), 65)


@clip('colpito_gamba')  # cede la sinistra; per la destra si gioca allo specchio
def _():
    m = Moto.prendi(S, 'LimpRight_FR', 2.0, 3.1).raddrizza().suolo().specchia(); m.fronte(0, 5); m.ricampiona(.9); t = m.t; v, w = urto(t, .09, .26), urto(t, .06, .22); m.rad[:, 1] -= .20 * v; m.rad[:, 0] += .07 * v; m.busto(20 * v + 6, 14 * v, 10 * v); m.testa([1, 0, 0], -10 * v)
    for l, d in (('L', 1), ('R', -1)): m.piega(f'{l} UpperArm', [0, 0, 1], d * (34 if l == 'R' else 20) * w); m.piega(f'{l} UpperArm', [1, 0, 0], -30 * w)
    return finisci_colpo(m.percorso(.15, .35), 66)


# ---- urlo, fiuto -------------------------------------------------------------------------------------------------------------------------------------------
@clip('urlo')
def _():
    m = Moto.prendi(S, 'cmu_32_14', 13.9, 16.35).suolo().davanti(resta=.4); m.tempi([(0, 0), (.45, .75), (1.25, 1.55), (1.75, 2.15), (2.2, 2.45)]); t = m.t; g = m.campana(.50, .35, .30, .75); n = rumore(m.F, 60, m.dur, 71, (9, 13, 17), False)
    m.busto(-14 * g + 1.6 * g * n, 0, 0, testa=False); m.testa([1, 0, 0], -26 * g + 2.5 * g * n); m.testa([0, 0, 1], 8 * g + 2 * g * n)
    for l in 'LR': m.piega(f'{l} UpperArm', [1, 0, 0], 26 * g)
    m.cammino().scosta().piedi(soglia=.4); m = morto(m, 71, (0, 0), artiglio=np.clip(1 + .8 * g, 0, 2)); return m.mandibola(7 + 25 * g + 2.5 * g * n)


@clip('fiuta')  # la testa cerca, a scatti
def _():
    m = fermo('cmu_137_15', 8, 22, 2.6, 3.6); t = m.t; a = 2 * np.pi * t / m.dur; m.busto(12, 3 * np.sin(a)); m.testa([1, 0, 0], -30 - 5 * np.sin(2 * a)); m.testa([0, 1, 0], 34 * np.sin(a) + 5 * np.sin(3 * a)); m.testa([1, 0, 0], -5 * np.maximum(np.sin(9 * a), 0) ** 3)
    m.scosta().piedi(soglia=.25); return morto(m, 72, (7, 3), (0, 10, 0))


# ---- finestre: lo zombie sta a 0,42 m dal muro (spesso 0,30), le assi sono inchiodate sulla faccia interna: 0,73 m davanti a lui -----------------------------------------------
FUORI, MURO = .42, .30
ASSE = FUORI + MURO + .01


@clip('strappa')  # afferra un'asse con due mani, la scuote tirando col peso, l'asse cede
def _():
    T = 1.7; m = Moto.riposo(S, T, True); t = m.t; n = lambda k, b=(1, 2, 3): rumore(m.F, 60, T, 810 + k, b)
    via = 1.20; tira = chiavi(t, [(0, .1), (.14, 0), (.40, .62), (.54, .35), (.74, .80), (.86, .52), (1.10, .95), (via, 1.0), (1.30, 1.45), (1.46, .75), (1.62, .2), (T, .1)])
    m.rad[:, 0] += .025 * n(1); m.rad[:, 1] = .845 - .035 * tira + .01 * n(2); m.rad[:, 2] = .12 - .18 * tira
    m.corpo(13 - 8 * tira, 3 * n(3), 5 * n(4)); m.busto(30 - 22 * tira, 4 * n(5), 7 * n(6), testa=False); m.testa([1, 0, 0], -22 + 14 * tira); m.testa([0, 0, 1], 8 * n(7))
    for l, x, z in (('L', .13, .16), ('R', -.12, -.20)): m.cav[l] = np.tile([x, S.P0[S.i[f'{l} Foot']][1], z], (m.F, 1)); m.arto(l, 'gamba', m.cav[l]); m.piede(l, 0, 9 if l == 'L' else -16)
    lascia = scivolo(t, via, via + .10) * (1 - scivolo(t, 1.44, T - .04))
    for l, x, y, d in (('L', .24, 1.42, 1), ('R', -.20, 1.34, -1)):
        p = np.stack([x + d * .10 * lascia, y + .16 * lascia, ASSE - .115 - .33 * lascia - .10 * m.campana(via, .25, .15)], 1); m.arto(l, 'braccio', p, polo=(d * .75, -.75, -.35)); m.mano(l, np.stack([-d * (.25 + 0 * t), .62 - .5 * lascia, .78 - .2 * lascia], 1), np.stack([0 * t - .1 * d, -.78 + 0 * t, .62 - .3 * lascia], 1))
    m.polsi().piedi(soglia=.6, forza=dict(L=[(0, T)], R=[(0, T)])); m.eventi = [dict(t=.14, n='afferra'), dict(t=via, n='strappo')]; m = morto(m, 81, (17, 7), artiglio=np.clip(1.55 - .9 * lascia, 0, 2)); m.vel = 0.; return m


def scavalca(h):
    """Una gamba oltre il davanzale (alto h), a cavalcioni con le mani sul bordo, poi l'altra: dentro cade in avanti e si rialza. Le quote seguono il davanzale."""
    T = 1.9; m = Moto.riposo(S, T); t = m.t; k = max(h - .85, -.17); n = lambda q, b=(1, 2, 3): rumore(m.F, 60, T, 820 + q, b, False); c = lambda *p: chiavi(t, p)
    m.rad = np.stack([c((0, 0), (.15, .05), (.35, .09), (.55, .05), (.75, 0), (.92, -.05), (1.1, -.08), (1.3, -.07), (1.5, -.03), (T, 0)), c((0, .86), (.15, .83), (.35, .93 + k * .4), (.55, 1.03 + k), (.75, 1.025 + k), (.92, .985 + k), (1.1, .97 + k), (1.3, .90 + k * .5), (1.5, .79), (1.66, .78), (T, .85)), c((0, -.02), (.15, .05), (.35, .16), (.55, .35), (.75, .56), (.92, .71), (1.1, .84), (1.3, .99), (1.5, 1.12), (1.66, 1.19), (T, 1.27))], 1)
    giro = c((0, 0), (.2, 6), (.42, 26), (.62, 44), (.86, 46), (1.05, 34), (1.25, 12), (1.45, -6), (T, 0)); av = c((0, 24), (.15, 42), (.4, 54), (.7, 56), (1.0, 64), (1.25, 66), (1.5, 58), (1.66, 50), (T, 30)); lato = c((0, 0), (.3, -8), (.6, -14), (.9, -4), (1.15, 14), (1.35, 6), (T, 0))
    m.corpo(av * .42, lato, giro); m.busto(av * .58, -lato * .6, -giro * .55, testa=False); m.testa([1, 0, 0], -av * .72); m.testa([0, 1, 0], -giro * .35)
    P = {'R': c((0, (-.12, .10, -.06)), (.12, (-.13, .11, -.06)), (.30, (-.34, .66 + k * .5, .10)), (.44, (-.43, h + .17, .42)), (.58, (-.42, h + .16, .80)), (.72, (-.33, .60 + k * .5, .97)), (.90, (-.25, .17, .94)), (1.15, (-.24, .165, .95)), (1.32, (-.24, .10, .95)), (T, (-.24, .10, .95))),
         'L': c((0, (.13, .10, -.02)), (.34, (.13, .10, -.02)), (.46, (.14, .19, .01)), (.62, (.17, .42, -.10)), (.82, (.22, .54 + k * .5, -.02)), (1.0, (.28, .82 + k, .16)), (1.14, (.36, h + .18, .42)), (1.27, (.33, h + .17, .80)), (1.38, (.23, .62 + k * .5, 1.18)), (1.49, (.16, .28, 1.40)), (1.58, (.13, .10, 1.47)), (T, (.13, .10, 1.47)))}
    punta = dict(R=c((0, 0), (.12, 10), (.2, 25), (.8, 34), (1.15, 34), (1.33, 0), (T, 0)), L=c((0, 0), (.34, 8), (.46, 42), (1.45, 12), (1.58, 0), (T, 0))); piantato = dict(R=c((0, 1), (.12, 1), (.24, 0), (.76, 0), (.92, 1), (T, 1)), L=c((0, 1), (.42, 1), (.54, 0), (1.42, 0), (1.56, 1), (T, 1))); gp = dict(R=c((0, -14), (.4, -8), (.7, -4), (T, -18)), L=c((0, 10), (.5, 22), (.85, 40), (1.15, 46), (1.4, 14), (T, 8)))
    gin = dict(R=c((0, (-.3, .1, 1)), (.3, (-.8, .5, .7)), (.55, (-.5, .6, .8)), (.85, (-.3, .3, 1)), (T, (-.3, .1, 1))), L=c((0, (.3, .1, 1)), (.6, (.7, .1, .9)), (1.0, (1, .15, .5)), (1.2, (.9, .5, .6)), (1.42, (.3, .5, 1)), (T, (.3, .1, 1))))
    for l in 'LR': m.arto(l, 'gamba', P[l], polo=gin[l]); f = S.i[f'{l} Foot']; m.r[:, f] = qmul(S.r[f], qasse(np.array([0, 0, 1.]), np.radians(-26.))); m.piede(l, punta[l], gp[l], piantato[l]); m.cav[l] = P[l]
    M = {'R': c((0, (-.26, h + .34, .44)), (.11, (-.10, h + .05, .645)), (.43, (-.06, h + .05, .66)), (.60, (-.04, h + .28, .82)), (.78, (-.09, h + .24, 1.05)), (.95, (-.17, .90 + k * .5, 1.28)), (1.08, (-.22, .74, 1.42)), (1.22, (-.24, .66, 1.52)), (1.45, (-.24, .66, 1.62)), (T, (-.20, 1.12, 1.72))),
         'L': c((0, (.26, h + .40, .42)), (.13, (.27, h + .05, .64)), (.84, (.25, h + .05, .65)), (1.02, (.22, h + .16, .98)), (1.16, (.24, h + .10, 1.26)), (1.34, (.33, .84, 1.50)), (1.46, (.31, .78, 1.56)), (1.6, (.27, .74, 1.62)), (T, (.20, 1.04, 1.70)))}
    for l, d in (('L', 1), ('R', -1)):
        su = c((0, 0), (.10, 1), (.80 if l == 'L' else .42, 1), (1.20 if l == 'L' else .80, 0), (T, 0))[:, None]; m.piega(f'{l} Clavicle', [0, 1, 0], -d * 9); m.arto(l, 'braccio', M[l], polo=(d * .8, -.45, -.5)); W, X = m.mondo(); f = norm(X[:, S.i[f'{l} Hand']] - X[:, S.i[f'{l} Forearm']]); m.mano(l, f * (1 - su) + su * [-d * .15, -.02, 1], np.array([-d, -.6, 0]) * (1 - su) + su * [0, -1, .12])
    m.polsi().liscio([f'{l} {x}' for l in 'LR' for x in ('Hand', 'Forearm')], 2.5).cammino(9); m._dita_piedi(); m.eventi = [dict(t=.11, n='mani'), dict(t=.95, n='piede_dx'), dict(t=1.58, n='piede_sx')]; return morto(m, 82, (15, 7), artiglio=np.clip(.55 + .5 * scivolo(t, 1.2, 1.6), 0, 2))


for h in (60, 70, 80, 85, 95): clip(f'scavalca_{h}')(lambda h=h: scavalca(h / 100))


# ---- a terra ---------------------------------------------------------------------------------------------------------------------------------------------
def prono(m, passo, tira):
    """Ventre a terra e petto alzato sulle braccia; una gamba ripiegata di lato. `passo`: fase (radianti) del ciclo delle braccia, `tira`: quanto il petto si solleva."""
    s = np.sin(passo); m.rad[:, 0] = .025 * s; m.rad[:, 1] = .146 + .012 * np.abs(s); m.corpo(83, 0, 0); m.piega('Pelvis', [0, 0, 1], 9 * s); m.piega('Pelvis', [0, 1, 0], 7 * np.sin(passo - .5))
    m.busto(-(31 + 9 * tira), 0, 0, testa=False, parti=(.30, .36, .34)); m.busto(0, 6 * np.sin(passo + .4), 13 * s, testa=False); m.testa([1, 0, 0], -38 - 5 * tira); m.testa([0, 1, 0], -9 * s)
    for l, d, a, b, g, giro in (('L', 1, 3, 9, 8, 18), ('R', -1, 1, 58, 30, 82)):
        q = np.sin(passo - 1.1 + (0 if d > 0 else 2.6)); m.piega(f'{l} Thigh', [1, 0, 0], a + 2 * q); m.piega(f'{l} Thigh', [0, 1, 0], -d * (g + 4 * q)); i, j, k = (S.i[f'{l} {x}'] for x in ('Thigh', 'Calf', 'Foot'))
        m.r[:, i] = qmul(m.r[:, i], qasse(np.array([1., 0, 0]), -d * np.radians(giro))); m.r[:, j] = qmul(S.r[j], qasse(np.array([0, 0, 1.]), -np.radians(b + 8 * q))); m.r[:, k] = qmul(S.r[k], qasse(np.array([0, 0, 1.]), np.radians(-52 + 4 * q))); X = m.mondo()[1][:, k]; m.arto(l, 'gamba', np.stack([X[:, 0], np.full(m.F, .085 if d > 0 else .075), X[:, 2]], 1), tieni=False)
    return m


@clip('striscia')  # senza piu' gambe: si tira coi gomiti
def _():
    T, V = 1.7, .68; m = Moto.riposo(S, T, True); t = m.t; f = 2 * np.pi * t / T; m.vel = V; prono(m, f, .5 + .5 * np.cos(2 * f - .6)); m.rad[:, 2] = V * .62 * np.sin(2 * f - .9) * T / (4 * np.pi)
    for l, d, z in (('L', 1, 0.), ('R', -1, .5)):
        u = (t / T + z + .02) % 1; piant = .60; q = np.clip((u - piant) / (1 - piant), 0, 1); s0 = scivolo(q, 0, 1); z0, z1 = .92, .92 - V * T * piant; pz = np.where(u < piant, z0 - V * T * u, z1 + (z0 - z1) * s0); py = .072 + .115 * np.sin(np.pi * q) ** 1.2; px = d * (.27 + .07 * np.sin(np.pi * q)); alza = np.sin(np.pi * q)
        m.arto(l, 'braccio', np.stack([px, py, pz], 1), polo=(d * .95, .55, -.35)); m.mano(l, np.stack([-d * (.18 + .3 * (1 - alza)), -.10 - .25 * alza, 1 + 0 * t], 1), np.stack([0 * t, -1 + 0 * t, -.12 + .5 * alza], 1)); m.eventi.append(dict(t=round(float(((1 - z - .02) % 1) * T), 3), n=f'mano_{"sx" if l == "L" else "dx"}'))
    m.polsi(70).sopra_terra(); return morto(m, 83, (17, 8), (0, 9, 0), artiglio=.62).mani_a_terra().polsi(80)


@clip('striscia_attacco')  # si alza su un braccio e con l'altro ti cerca le gambe
def _():
    m = Moto.riposo(S, DURATA); t = m.t; c = lambda *p: chiavi(t, p); su = m.campana(.38, .30, .45, .10); g = c((0, 0), (.24, -1), (.50, .9), (.80, .5), (DURATA, 0)); prono(m, .35 * g, .5 + 1.9 * su); m.busto(0, -7 * su, 17 * g, testa=False); m.testa([0, 1, 0], -17 * g); m.testa([1, 0, 0], 8 * su); m.rad[:, 2] = .10 * su
    M = dict(L=np.tile([.29, .072, .60], (m.F, 1)), R=c((0, (-.28, .072, .72)), (.12, (-.36, .22, .60)), (.26, (-.52, .52, .40)), (.36, (-.36, .58, .72)), (COLPO, (-.06, .42, 1.06)), (.60, (.02, .20, 1.06)), (.72, (-.02, .072, 1.0)), (.92, (-.14, .072, .92)), (DURATA, (-.26, .072, .78)))); a = m.campana(.26, .16, .38, .20)
    for l, d, w in (('L', 1, 0 * a), ('R', -1, a)):
        m.arto(l, 'braccio', M[l], polo=(d * .95, .55, -.35)); W, X = m.mondo(); f = norm(X[:, S.i[f'{l} Hand']] - X[:, S.i[f'{l} Forearm']]); w = w[:, None]; m.mano(l, f * w + (1 - w) * [-d * .3, -.10, 1], np.array([-d * .5, -.8, .2]) * w + (1 - w) * [0, -1, -.12])
    m.eventi.append(dict(t=COLPO, n='colpo')); m.polsi(70).sopra_terra(); return morto(m, 84, (22, 5), (0, 8, 0), artiglio=.62, R=np.clip(.62 - .5 * m.campana(.30, .2, .2, .12) + 1.1 * m.campana(.56, .12, .3, .05), 0, 2)).mani_a_terra().polsi(80)


@clip('crolla')  # le gambe cedono: ginocchia, mani, faccia avanti. E' una vera alzata da terra al contrario
def _():
    m = Moto.prendi(S, 'cmu_140_01', 1.15, 3.75).suolo(); m.r, m.rad, m.cav = m.r[::-1].copy(), m.rad[::-1].copy(), {l: x[::-1].copy() for l, x in m.cav.items()}; m.raddrizza_a(); m.tempi([(0, 0), (.45, .95), (.80, 1.95), (1.15, m.dur)]); t = m.t; w = scivolo(t, .55, 1.12)
    f = costruisci('striscia'); m.verso(f.r[0], list(S.i), w); m.rad += (np.array([f.rad[0, 0], f.rad[0, 1], m.rad[-1, 2]]) - m.rad[-1]) * w[:, None]; m.rad -= m.rad[0] * [1, 0, 1]; m.sopra_terra().cammino(); m.eventi = [dict(t=.42, n='tonfo'), dict(t=.80, n='tonfo')]; return morto(m, 85, (18, 7), artiglio=.62).mani_a_terra().polsi(80)


@clip('inciampo')  # perde l'equilibrio in avanti e si riprende
def _(): m = Moto.prendi(S, 'cmu_104_13', .45, 1.47).raddrizza(.4).suolo().davanti(resta=.4); m.cammino().scosta().piedi(soglia=.7, minimo=.07).a_terra(); return morto(m, 86, (12, 7), (-6, 0, 0))


# ---- costruzione, fogli, uscita --------------------------------------------------------------------------------------------------------------
def costruisci(n):
    m = CLIP[n](); m.nome = n; return m.rifinisci().pari()


def controlla(m):
    """Difetti misurabili: piedi che scivolano o affondano, scatti tra fotogrammi, giuntura del ciclo."""
    W, P = m.mondo(); A = np.concatenate([P, P[:1]]) if m.ciclo else P; d = np.degrees(2 * np.arccos(np.clip(np.abs(np.sum(m.r[1:] * m.r[:-1], -1)), 0, 1))) * m.fps; g = np.degrees(2 * np.arccos(np.clip(np.abs(np.sum(m.r[0] * m.r[-1], -1)), 0, 1))) * m.fps if m.ciclo else np.zeros(S.n)
    k = np.unravel_index(d.argmax(), d.shape); a = np.diff(A, axis=0) * m.fps; acc = np.linalg.norm(np.diff(a, axis=0), axis=-1) * m.fps; q = np.unravel_index(acc.argmax(), acc.shape); H = m._suole()[1]
    t = f'{m.nome:16s} {m.dur:5.2f}s vel {m.vel:4.2f} | giunto piu\' veloce {S.nomi[k[1]][6:]} {d[k]:.0f} gradi/s a {k[0] / m.fps:.2f} | giuntura {S.nomi[g.argmax()][6:]} {g.max():.0f} gradi/s | acc max {S.nomi[q[1]][6:]} {acc[q]:.0f} m/s2 a {q[0] / m.fps:.2f} | suola piu\' bassa {H.min() * 1000:.0f} mm'
    lim = {'Foot': 62, 'Head': 75, 'Hand': 80, 'Neck': 70}; fuori = [f'{S.nomi[k][6:]} {a:.0f}' for k in range(S.n) for q in [qmul(qinv(S.r[k]), m.r[:, k])] for a in [np.degrees(2 * np.arccos(np.clip(np.abs(q[:, 3]), 0, 1))).max()] for n in [S.nomi[k].split()[-1]] if n in lim and a > lim[n]]; t += f' | OLTRE I LIMITI {fuori}' if fuori else ''
    if hasattr(m, 'cont'): r = m.scivolata(); t += ' | scivola ' + ' '.join(f'{l} {r[l][0] * 100:.1f}/{r[l][1] * 100:.0f} cm/s (a terra {r[l][3] * 100:.0f}%)' for l in 'LR')
    return t


def scrivi(moti, file):
    """Formato «clip1» (CONTRATTO.md §7): 30 fotogrammi al secondo, rotazioni in Int16. In piu', dove c'e' (movimenti che non si ripetono), `avanza`: strada fatta in avanti, metri."""
    V = []
    for m in moti:
        q = continuo(m.r[::2]); d = dict(n=m.nome, f=len(q), ciclo=m.ciclo, vel=round(float(m.vel), 3), rot=b64(np.round(q * 32767).astype('<i2')), rad=b64(m.rad[::2].astype('<f4')))
        if m.avanza is not None: d['avanza'] = b64(m.avanza[::2].astype('<f4'))
        d['eventi'] = sorted(({'t': round(float(e['t']), 3), 'n': e['n']} for e in m.eventi), key=lambda e: e['t']); V.append(d)
    os.makedirs(os.path.dirname(file), exist_ok=True); json.dump(dict(formato='clip1', fps=30, ossa=S.nomi, clip=V), open(file, 'w'), separators=(',', ':')); print(f'{file}: {len(V)} clip, {sum(d["f"] for d in V) / 30:.0f} s, {os.path.getsize(file) / 1e6:.2f} MB')


if __name__ == '__main__':
    from foglio import foglio
    tutte = '--scrivi' in sys.argv; chi = [a for a in sys.argv[1:] if not a.startswith('-')] or list(CLIP); os.makedirs(LAV + 'clip', exist_ok=True); fatte = []
    for n in chi:
        m = costruisci(n); print(controlla(m), flush=True); fatte.append(m)
        if '--senza-fogli' not in sys.argv: foglio(m, f'{LAV}clip/{n}.jpg', testo=f'{n}  {m.dur:.2f} s  {m.vel:.2f} m/s')
    if tutte: scrivi(fatte, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/clip/zombie.json'))
