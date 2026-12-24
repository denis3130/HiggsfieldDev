# due istanti con i pezzi VERI: python passi_vero.py Nome t1,t2
from mosse_passi import *
from parti_io import altri
PZ=altri('_nessuno'); M=leggi('passi',sys.argv[1]); foglio(M,f'prove/ani_passi_vero_{sys.argv[1]}.png',t=[float(x) for x in sys.argv[2].split(',')],viste=((180,12),(35,8)),w=360,h=480,pezzi=PZ,spada=False,alto=2.3)
