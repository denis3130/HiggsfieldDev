"""Le prese da calcolare con presa.py. Coordinate dell'arma nel sistema del gioco (x destra, y su, -z avanti), origine nel palmo.
Le prese della sinistra si calcolano come se fosse la destra su un'arma specchiata (`specchio`)."""
import numpy as np
# dove passa il carrello quando arretra: la mano deve stare sotto
CARRELLO_PISTOLA = ([-.0135, .0410, .0245], [.0135, .0880, .0700])
PRESE = {
    # destra sulla pistola: ragnatela alta sotto la coda, tre dita sull'impugnatura, indice sul grilletto, pollice disteso sul fusto
    'pistola_d': dict(arma='pistola', ingombri=[CARRELLO_PISTOLA], polso_fermo=1, polso=[.0099, -.0295, .0949], dita=[.539, .223, -.812], dorso=[.842, -.099, .531], coppa=.12, chiudi={'medio': .02, 'anulare': 0, 'mignolo': -.03},
                      punti={'indice': dict(p=[-.0015, .0225, -.0585], x0=([.05, .35, .6, .4], [.09, .56, 0, .55], [.05, .4, .5, .4], [.1, .2, 1.1, .5]), verso=[-.95, .02, -.25]), 'pollice': dict(p=[-.0165, .0285, -.022], x0=([0, 0, 0, .1, .1], [.3, .3, 0, .2, .1], [-.3, .5, 0, .2, .1], [0, -.6, -.4, 0, 0], [-.5, .2, .3, 0, 0], [.2, -.9, .3, .2, 0]), verso=[.06, -.05, -1], dorso=[-1, .3, .1], tocca=(.2, .7, 1))}),
    # sinistra di sostegno (calcolata specchiata): palmo sul lato libero dell'impugnatura, dita sopra quelle della destra, pollice disteso in avanti
    'pistola_s': dict(insieme=1, arma='pistola', specchio=1, sopra='pistola_d', passi=32, polso=[.057, -.049, .058], dita=[-.30, .30, -.91], dorso=[.86, .42, -.10], coppa=.12, pollice=[0, -.6, -.4, .1, .1],
                      x0={'indice': [.0, .85, .95, .55], 'medio': [0, .85, .95, .55], 'anulare': [0, .85, .95, .55], 'mignolo': [0, .85, .9, .5]},
                      punti=[('pollice3', [0, .02, -.0105], [.0175, .021, -.048], .8), ('indice2', [0, .012, 0], [-.004, -.008, -.052], .5)], versi=[('pollice3', 1, [-.05, .12, -1], .5), ('pollice3', 2, [1, .35, .1], .3)]),
    # sinistra col caricatore: fondello nel palmo, indice lungo il davanti, pollice e medio ai lati
    'caric_s': dict(arma='pistola', specchio=1, solo=['caricatore'], polso_fermo=1, polso=[.024, -.131, .036], dita=[-.16, .60, -.78], dorso=[.20, -.76, -.62], coppa=.14, chiudi={'medio': dict(ap=.02, x0=([0, .9, .85, .45], [0, 1.2, .6, .4])), 'anulare': dict(ap=0, x0=([0, 1.1, 1., .55], [0, 1.3, .7, .4])), 'mignolo': dict(ap=0, x0=([0, 1.2, 1.05, .6], [0, 1.4, .7, .4]))},
                    punti={'indice': dict(p=[.001, .006, -.0335], x0=([.02, .42, .22, .12], [0, .3, .4, .2], [0, .6, .1, .1]), verso=[0, .94, -.33], tocca=(0, .5, 1.)), 'pollice': dict(p=[.0112, -.006, -.012], x0=([-.10, .35, -.10, .10, .15], [0, 0, -.4, .1, .1], [.2, .2, -.5, .2, .1], [-.2, -.2, -.6, .1, .1]), verso=[-.10, .93, -.33], dorso=[1, .1, .2], tocca=(0, .5, 1.))}),
    # sinistra sopra il carrello per tirarlo: palmo di traverso, dita agganciate dall'altra parte
    'tira_s': dict(insieme=1, arma='pistola', specchio=1, solo=['carrello'], ingombri=[([-.012, -.05, -.10], [.012, .045, .03])], polso=[.092, .066, .012], dita=[-.93, .22, -.28], dorso=[.24, .95, .12], coppa=.10, pollice=[.15, .10, .10, .15, .15], passi=30,
                   x0={'indice': [.02, .75, .85, .45], 'medio': [0, .75, .90, .50], 'anulare': [0, .75, .90, .50], 'mignolo': [-.02, .70, .85, .50]},
                   tocca={d + n: w for d in ('indice', 'medio', 'anulare', 'mignolo') for n, w in zip('123', (.2, .6, 1.))} | {'palmo': 1.}, punti=[('medio3', [0, .0125, -.0088], [-.0132, .058, -.010], .5)]),
}
def libera(mano, c): raise NotImplementedError
