# spento_corazza.py Nome:t,t,.. [vista]: come nel gioco, davanti, con l'armatura vera
import sys
from mosse_spento import *
from parti_io import altri
P=altri('_nessuno')
for x in sys.argv[1:]:
    n,t,*v=x.split(':'); M=FARE[n](); v=[tuple(map(int,k.split('/'))) for k in v[0].split(',')] if v else [(0,10),(40,10)]
    foglio(M,f'prove/ani_spento_cor_{n}.png',t=[float(k) for k in t.split(',')],viste=v,w=250,h=300,cy=1.05,alto=2.5,pezzi=P,spada=False)
