import sys; sys.path.insert(0,'.')
import numpy as np, parti_io as IO, vedi as VE
from scipy.spatial import cKDTree
pz={p.nome:p for p in IO.leggi('spalle')}; el=[p for p in IO.leggi('elmo') if 'Head' in p.W and 'camaglio' not in p.nome or 'Visiera' in p.W]
for po in (None,'in_piedi','guardia','corsa','carica','affondo','testa_sx','testa_dx','testa_giu','testa_su','capriola','pesante_alto','pesante_basso','accovacciato'):
    m=None if po is None else VE.matrici_posa(po); D=lambda p:(p.V if m is None else VE.deforma(p.V,p.W,m)); k=cKDTree(np.concatenate([D(p) for p in el]))
    print(po,{n[4:]:round(float(k.query(D(pz[n]))[0].min())*1000) for n in ('spa_ventola','spa_cero3','spa_cero2','spa_vassoio')},'mm')
