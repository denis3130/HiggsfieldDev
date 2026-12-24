from leggeri_base import *
G_ = guardia().istante(0); print('guardia (prova segni)', chiavi_di(G_, 0)); print('attesi', G)
for g, n, t in (('passi', 'Run', 0), ('passi', 'Sprint', 0), ('passi', 'Sprint', .1), ('schivate', 'Roll', .5), ('schivate', 'Roll', .55)): print(n, t, chiavi_di(leggi(g, n), t))
