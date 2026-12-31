"""Le prese da calcolare con presa.py. Coordinate dell'arma nel sistema del gioco (x destra, y su, -z avanti), origine nel palmo.
Le prese della sinistra si calcolano come se fosse la destra su un'arma specchiata (`specchio`)."""
import numpy as np
# dove passa il carrello quando arretra: la mano deve stare sotto
CARRELLO_PISTOLA = ([-.0135, .0410, .0245], [.0135, .0880, .0700])
PRESE = {
    # destra sulla pistola: ragnatela alta sotto la coda, tre dita sull'impugnatura, indice sul grilletto, pollice disteso sul fusto
    'pistola_d': dict(arma='pistola', ingombri=[CARRELLO_PISTOLA], polso_fermo=1, polso=[.0099, -.0295, .0949], dita=[.539, .223, -.812], dorso=[.842, -.099, .531], coppa=.12, chiudi={'medio': .02, 'anulare': 0, 'mignolo': -.03},
                      punti={'indice': dict(p=[-.0015, .0225, -.0585], x0=([.05, .35, .6, .4], [.09, .56, 0, .55], [.05, .4, .5, .4], [.1, .2, 1.1, .5]), verso=[-.95, .02, -.25]), 'pollice': dict(p=[-.0165, .0285, -.022], x0=([0, 0, 0, .1, .1], [.3, .3, 0, .2, .1], [-.3, .5, 0, .2, .1], [0, -.6, -.4, 0, 0], [-.5, .2, .3, 0, 0], [.2, -.9, .3, .2, 0]), verso=[.06, -.05, -1], dorso=[-1, .3, .1], tocca=(.2, .7, 1))}),
    # sinistra di sostegno (calcolata specchiata), presa da tiratore: palmo sul lato libero dell'impugnatura, dita sopra quelle della destra, pollice disteso in avanti lungo il fusto, sotto quello della destra
    'pistola_s': dict(insieme=1, prima=dict(chiudi={'indice': .03, 'medio': .01, 'anulare': 0, 'mignolo': -.03}, punti={'pollice': dict(p=[.0178, .0185, -.046], x0=([0, 0, 0, .1, .1], [.3, .3, 0, .2, .1], [-.3, .5, 0, .2, .1], [0, -.5, -.4, 0, 0], [.4, .2, .5, .2, .2], [-.5, .2, .5, .3, .2], [.3, -.4, .6, .3, .2], [-.6, -.3, -.4, .1, 0]), verso=[-.05, .10, -1], dorso=[1, .35, .1], tocca=(0, .3, 1.))}),
                      arma='pistola', specchio=1, sopra='pistola_d', passi=45, polso=[.060, -.045, .078], dita=[-.20, .05, -.98], dorso=[.97, .10, -.20], coppa=.12, pollice=[0, -.5, -.4, .1, .1],
                      x0={'indice': [.02, .55, 1., .6], 'medio': [0, .6, 1., .6], 'anulare': [0, .65, 1., .6], 'mignolo': [-.02, .7, 1., .55]},
                      punti=[('pollice3', [0, .02, -.0105], [.0178, .0185, -.046], .8), ('indice2', [0, .012, 0], [-.004, -.012, -.056], .3)], versi=[('pollice3', 1, [-.05, .10, -1], .5), ('pollice3', 2, [1, .35, .1], .3)]),
    # sinistra col caricatore: fondello nel palmo, indice lungo il davanti, pollice e medio ai lati
    'caric_s': dict(arma='pistola', specchio=1, solo=['caricatore'], polso_fermo=1, polso=[.024, -.131, .036], dita=[-.16, .60, -.78], dorso=[.20, -.76, -.62], coppa=.14, chiudi={'medio': dict(ap=.02, x0=([0, .9, .85, .45], [0, 1.2, .6, .4])), 'anulare': dict(ap=0, x0=([0, 1.1, 1., .55], [0, 1.3, .7, .4])), 'mignolo': dict(ap=0, x0=([0, 1.2, 1.05, .6], [0, 1.4, .7, .4]))},
                    punti={'indice': dict(p=[.001, .006, -.0335], x0=([.02, .42, .22, .12], [0, .3, .4, .2], [0, .6, .1, .1]), verso=[0, .94, -.33], tocca=(0, .5, 1.)), 'pollice': dict(p=[.0112, -.006, -.012], x0=([-.10, .35, -.10, .10, .15], [0, 0, -.4, .1, .1], [.2, .2, -.5, .2, .1], [-.2, -.2, -.6, .1, .1]), verso=[-.10, .93, -.33], dorso=[1, .1, .2], tocca=(0, .5, 1.))}),
    # sinistra sopra il carrello per tirarlo: palmo di traverso, dita agganciate dall'altra parte
    'tira_s': dict(insieme=1, arma='pistola', specchio=1, solo=['carrello'], ingombri=[([-.012, -.05, -.10], [.012, .045, .03])], polso=[.092, .066, .012], dita=[-.93, .22, -.28], dorso=[.24, .95, .12], coppa=.10, pollice=[.15, .10, .10, .15, .15], passi=30,
                   x0={'indice': [.02, .75, .85, .45], 'medio': [0, .75, .90, .50], 'anulare': [0, .75, .90, .50], 'mignolo': [-.02, .70, .85, .50]},
                   tocca={d + n: w for d in ('indice', 'medio', 'anulare', 'mignolo') for n, w in zip('123', (.2, .6, 1.))} | {'palmo': 1.}, punti=[('medio3', [0, .0125, -.0088], [-.0132, .058, -.010], .5)]),
}
# --- armi lunghe -----------------------------------------------------------------------------------------------------
def _gira(v, g): c, s = np.cos(np.radians(g)), np.sin(np.radians(g)); return np.array([v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c])
WEB = [-.0600, .0050, -.0550]  # pelle tra pollice e indice, nel sistema dell'osso del palmo
def _destra(arma, dietro, gradi, dove_i, dove_p, **k):
    """la destra della pistola portata su un'altra impugnatura: `dietro` = dove appoggia l'incavo tra pollice e indice, `gradi` = quanto e' piu' inclinata; poi si sistema tutto insieme"""
    b = PRESE['pistola_d']; rel = _gira([-.0092, .0579, -.0818], -gradi)
    prima = dict(chiudi={'medio': .02, 'anulare': 0, 'mignolo': -.03}, punti={'indice': {**b['punti']['indice'], 'p': list(dove_i)}, 'pollice': {**b['punti']['pollice'], 'p': list(dove_p), 'verso': [.10, -.30, -.95]}})
    return {**dict(insieme=1, prima=prima, arma=arma, solo=['corpo', 'grilletto'], passi=40, polso_libero=2.5, coppie=[('medio', 'anulare'), ('anulare', 'mignolo')], polso=(np.array(dietro) - rel).tolist(), dita=_gira(b['dita'], -gradi).tolist(), dorso=_gira(b['dorso'], -gradi).tolist(), coppa=.12, pollice=[0, -.9, -.5, .05, .25],
                   x0={**CHIUSA, 'indice': [.10, .55, .35, .30]}, tocca={**FASCIA, 'indice1': 0, 'indice2': 0, 'indice3': .4},
                   punti=[('palmo', WEB, list(dietro), 2.2), ('indice3', [0, .012, -.0085], list(dove_i), 1.3), ('pollice3', [0, .016, -.0105], list(dove_p), .5)], versi=[('indice3', 1, [-.95, .02, -.25], .3), ('pollice3', 1, [.10, -.35, -.93], .3), ('pollice3', 2, [-1, .3, .1], .2)]), **k}
def _lattina(arma, polso, pollice, **k):
    """la sinistra (specchiata) attorno a un caricatore lungo: palmo su un fianco, dita attorno al davanti, pollice attorno al dietro; il fondello sporge sotto il mignolo"""
    prima = dict(chiudi={'indice': .03, 'medio': .01, 'anulare': 0, 'mignolo': -.03}, punti={'pollice': dict(p=list(pollice), x0=([.1, .3, 0, .3, .3], [0, 0, 0, .1, .1], [.5, .6, .2, .4, .6], [-.3, .5, 0, .2, .3], [.4, 0, -.3, .4, .5]), tocca=(0, .5, 1.))})
    return {**dict(insieme=1, prima=prima, arma=arma, specchio=1, solo=['caricatore'], passi=40, polso_libero=2, polso=list(polso), dita=[-.06, .26, -.96], dorso=[.97, -.20, -.12], coppa=.14, pollice=[.1, .3, 0, .3, .3], x0={'indice': [.02, .75, .85, .5], 'medio': [0, .8, .9, .5], 'anulare': [0, .8, .95, .5], 'mignolo': [-.02, .85, .95, .5]}, tocca=FASCIA, punti=[('pollice3', [0, .016, -.0105], list(pollice), .7)]), **k}
FASCIA = {d + n: w for d in ('indice', 'medio', 'anulare', 'mignolo') for n, w in zip('123', (.3, .8, 1.))} | {'palmo': 1., 'pollice2': .4, 'pollice3': .8}
CHIUSA = {'indice': [.02, .85, 1., .6], 'medio': [0, .9, 1.05, .6], 'anulare': [0, .95, 1.05, .6], 'mignolo': [-.02, 1., 1., .55]}
PRESE.update({
    'fucile_d': _destra('fucile', (.001, .0310, .0175), 9, (-.0015, .0335, -.0600), (-.0165, .0230, -.010)),
    # sinistra sotto il paramano: palmo da sotto e da sinistra, quattro dita sul fianco destro, pollice disteso in avanti sul sinistro
    'fucile_s': dict(insieme=1, arma='fucile', specchio=1, solo=['corpo'], passi=34, polso=[.050, .040, -.215], dita=[-.62, .10, -.78], dorso=[.42, -.88, -.22], coppa=.10, pollice=[0, -.5, -.3, .1, .1],
                     x0={'indice': [.02, .75, .80, .45], 'medio': [0, .80, .85, .45], 'anulare': [0, .85, .85, .45], 'mignolo': [-.02, .85, .80, .45]}, tocca=FASCIA, punti=[('pollice3', [0, .02, -.0105], [.0190, .100, -.330], .4)], versi=[('pollice3', 1, [-.05, .15, -1], .4)]),
    # sinistra che porta il caricatore del fucile: come un'impugnatura, piu' in basso, pollice disteso sul fianco
    'fucile_caric_s': _lattina('fucile', (.046, -.084, -.046), (-.0125, -.034, -.112)),
    'mitra_d': _destra('mitra', (.001, .0290, .0340), 7, (-.0015, .0420, -.0600), (-.0175, .0250, .006)),
    # sinistra sull'impugnatura verticale davanti
    'mitra_s': dict(insieme=1, prima=dict(chiudi={'indice': .03, 'medio': .01, 'anulare': 0, 'mignolo': -.03}, punti={'pollice': dict(p=[-.0130, .046, -.285], x0=([0, 0, 0, .1, .1], [.3, .3, 0, .2, .1], [-.3, .5, 0, .2, .1], [0, -.6, -.4, 0, 0], [.2, -.9, .3, .2, 0]), tocca=(0, .5, 1.))}), arma='mitra', specchio=1, solo=['corpo', 'caricatore'], passi=40, polso=(np.array([.001, .052, -.2655]) - _gira([-.0092, .0579, -.0818], 14)).tolist(), dita=_gira([.539, .223, -.812], 14).tolist(), dorso=_gira([.842, -.099, .531], 14).tolist(), coppa=.12, pollice=[0, -.6, -.4, .1, .2], x0=CHIUSA, tocca=FASCIA, punti=[('palmo', WEB, [.001, .052, -.2655], 1.5), ('pollice3', [0, .016, -.0105], [-.0130, .046, -.285], .4)], versi=[('pollice3', 1, [.10, -.10, -1], .2)]),
    'mitra_caric_s': _lattina('mitra', (.047, -.090, -.080), (-.0140, -.036, -.155)),
    # destra che tira la leva: indice e medio agganciati davanti
    'mitra_tira_d': dict(insieme=1, arma='mitra', solo=['corpo', 'carrello'], passi=40, polso_libero=2, polso=[.066, .116, -.052], dita=[-.16, -.02, -.98], dorso=[.60, .80, -.10], coppa=.12, pollice=[0, -.9, -.5, .15, .35], x0={'indice': [.02, 1.0, 1.0, .5], 'medio': [0, 1.05, 1.1, .6], 'anulare': [0, 1.15, 1.1, .6], 'mignolo': [-.02, 1.2, 1.1, .6]}, tocca={'indice2': 1., 'pollice3': .3},
                         punti=[('indice2', [0, .012, -.0098], [.034, .113, -.1565], 1.4)], versi=[('pollice3', 1, [-.30, -.10, -.95], 1.2), ('pollice2', 1, [-.30, .05, -.95], .8), ('pollice3', 2, [-.5, .8, .2], .3)]),
    # destra sul collo del calcio: pollice che passa sopra, indice sul grilletto
    # (polso e quattro dita trovati con _destra; il pollice a parte: polpastrello sulla spalla sinistra del calcio, unghia in fuori)
    'pompa_d': dict(arma='pompa', solo=['corpo', 'grilletto'], polso_fermo=1, polso=[.0120, .0085, .1182], dita=[.5004, .0665, -.8632], dorso=[.8018, .3405, .4911], coppa=.092, fisse={'indice': [.116, .522, -.05, -.10], 'medio': [.015, 1.015, .278, .820], 'anulare': [-.246, .973, -.019, .304], 'mignolo': [.293, 1.023, -.045, -.099]},
                    punti={'pollice': dict(p=[-.0115, .0365, -.006], x0=([0, 0, 0, .1, .1], [.3, .3, 0, .2, .1], [-.3, .5, 0, .2, .1], [0, -.5, -.4, 0, 0], [.4, .2, .5, .2, .2], [-.5, .2, .5, .3, .2], [.3, -.4, .6, .3, .2]), verso=[-.15, -.20, -.96], dorso=[-.70, .70, 0], tocca=(0, .7, 1.), peso_dorso=.8)}),
    # sinistra che avvolge l'astina della pompa
    'pompa_s': dict(insieme=1, arma='pompa', specchio=1, solo=['carrello'], ingombri=[([-.012, .048, -.52], [.012, .068, -.30])], passi=34, polso=[.052, -.022, -.360], dita=[-.62, .12, -.78], dorso=[.52, -.82, -.24], coppa=.12, pollice=[0, -.4, -.3, .1, .1],
                    x0={'indice': [.02, .85, .90, .50], 'medio': [0, .90, .95, .50], 'anulare': [0, .95, .95, .50], 'mignolo': [-.02, .95, .90, .50]}, tocca=FASCIA, punti=[('pollice3', [0, .016, -.0105], [.0200, .0360, -.430], 1.0)], versi=[('pollice3', 1, [.02, .06, -1], .7), ('pollice3', 2, [1, .35, 0], .3)]),
    # sinistra con una cartuccia tra pollice, indice e medio (la cartuccia sta nell'origine, fondello verso di se')
    'pompa_cart_s': dict(insieme=1, arma='pompa', specchio=1, solo=['cartuccia'], passi=38, polso=[.040, -.075, .055], dita=[-.35, .45, -.82], dorso=[.55, -.62, -.55], coppa=.16, pollice=[.1, .1, -.5, .2, .3], x0={'indice': [.03, .55, .80, .45], 'medio': [0, .70, .90, .50], 'anulare': [0, 1., 1., .55], 'mignolo': [0, 1.1, 1., .55]},
                         tocca={'indice3': 1., 'medio3': 1., 'pollice3': 1.}, punti=[('indice3', [0, .013, -.0085], [-.009, .004, -.048], .9), ('medio3', [0, .013, -.0088], [-.009, -.005, -.026], .9), ('pollice3', [0, .016, -.0105], [.0105, .002, -.020], .9)], versi=[('pollice3', 1, [-.1, .3, -1], .4)]),
    # sinistra col coltello: pugno sul manico, lama in avanti
    'coltello_s': dict(insieme=1, arma='coltello', specchio=1, solo=['lama'], passi=40, polso=[.030, .045, .085], dita=[-.12, -.62, -.77], dorso=[.98, -.15, -.05], coppa=.14, pollice=[.1, .1, 0, .15, .15], x0=CHIUSA, tocca=FASCIA, punti=[('pollice3', [0, .016, -.0105], [-.010, .022, -.018], .4), ('indice2', [0, .012, -.0098], [0, -.022, -.014], .4)]),
})

def libera(mano, c): raise NotImplementedError
