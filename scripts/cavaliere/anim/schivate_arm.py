# con l'armatura: python anim/schivate_arm.py Roll viste w h alto t1,t2,...  [nome file]
import sys, time
from mosse_schivate import *
from parti_io import altri
from schivate_vedi import suolo
n=sys.argv[1]; v=tuple((180,12) if q=='g' else (180,20) if q=='G' else (int(q),4) if q in('90','-90','270') else int(q) for q in sys.argv[2].split(',')); w,h,al=[float(x) for x in sys.argv[3:6]]; t=[float(x) for x in sys.argv[6].split(',')]; M=TUTTE[n]()
t0=time.time(); foglio(M,f'prove/ani_schivate_arm_{sys.argv[7] if len(sys.argv)>7 else n}.png',t=t,viste=v,w=int(w),h=int(h),alto=al,cy=al/2-.12,pezzi=altri('_nessuno')+suolo(),spada=False); print(round(time.time()-t0,1))
