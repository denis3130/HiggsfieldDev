# con l'armatura vera: python passi_arm.py Nome [vista az el]
from mosse_passi import *
from parti_io import altri, leggi as _lp
PZ=altri('_nessuno') if '-v' in sys.argv else sum([_lp('_sagoma_'+x) for x in 'testa busto braccia gambe spalle stoffe armi'.split()],[]); n=sys.argv[1]; vs=eval(sys.argv[2]) if len(sys.argv)>2 and sys.argv[2][0]=='(' else ((180,12),(35,8)); M=ELENCO[n]() if '-f' not in sys.argv else leggi('passi',n)
T8=dict(Idle=[0,1.5,2.6,4.2,5.4,6.46],Guardia=[0,1.8,2.6,4.12,5.4,6.4]); t=T8.get(n) or np.linspace(0,M.dur,7)[:-1]
foglio(M,f'prove/ani_passi_arm_{n}.png',t=t,viste=vs,w=220,h=300,pezzi=PZ,spada=False,alto=2.3)
