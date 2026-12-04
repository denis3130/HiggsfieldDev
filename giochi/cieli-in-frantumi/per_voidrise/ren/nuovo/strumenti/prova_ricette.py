import numpy as np, adatta, vista, confronta_testa, sys
ric = {
 'base': {},
 'v': {'head/head-invertedtriangular': 1.0, 'chin/chin-width-decr': 0.6, 'chin/chin-prominent-incr': 0.8, 'chin/chin-prognathism-incr': 0.6,
       'mouth/mouth-upperlip-volume-decr': 1.0, 'mouth/mouth-lowerlip-volume-decr': 1.0, 'mouth/mouth-scale-depth-decr': 0.6,
       'nose/nose-point-width-decr': 1.0, 'nose/nose-flaring-decr': 1.0, 'nose/nose-nostrils-width-decr': 1.0},
}
ric['v2'] = dict(ric['v']); ric['v2'].update({'head/head-back-scale-depth-decr': 1.0, 'neck/measure-neck-circ-incr': 0.0, 'neck/measure-neck-circ-decr': 1.0, 'neck/neck-scale-horiz-decr': 0.6,
    'neck/neck-scale-depth-decr': 0.5})
k = sys.argv[1]
P, F, fb, Wt, names, T, J, gp = adatta.adatta(extra=ric[k], verbose=True)
T3 = vista.tris(F[fb]); col = np.array([0.98, 0.74, 0.53])
confronta_testa.sopra([(P, T3, col)], 'confronto_%s.png' % k)
