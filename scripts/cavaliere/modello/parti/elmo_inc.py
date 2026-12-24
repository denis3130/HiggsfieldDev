import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import parti_io as IO; from vedi import incastri
mio=IO.leggi('elmo'); alt=IO.altri('elmo',solo=('busto','spalle','stoffe','viso')); alt=[p for p in alt if p.V[:,2].max()>1.40]
for pz,ps in ((mio,(None,{'Visiera':(-104,0,0)},{'Visiera':(-60,0,0)},{'Visiera':(-25,0,0)})),(mio+alt,(None,'guardia','testa_sx','testa_dx','testa_giu','testa_su','corsa'))):
    for r in incastri(pz,ps):
        if (r[1].startswith('elm_') or r[2].startswith('elm_')) and r[4]>3: print(r)
    print('--')
