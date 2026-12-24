from mosse_pesanti import *
from parti_io import altri
pz=altri('_nessuno')
def f(n,t,v,al,cy,o,w=300,h=300): M=TUTTE[n](); M.armatura(); foglio(M,f'prove/ani_pesanti_z_{o}.png',t=t,viste=v,w=w,h=h,alto=al,cy=cy,pezzi=pz,spada=False,scia=False)
q=sys.argv[1]
if q=='a': f('BlockHit',[0,.05],(20,-60,(180,12),90),1.2,1.4,'bh'); f('Kick',[.23,.30,.38],((180,12),-90,30),2.4,1.05,'k',260,300)
if q=='b': f('H',[.44],(180,-90,35),1.3,1.4,'h',380,380); f('Riposte',[.32,.45,1.02,1.36],(-60,35),1.6,1.05,'r',300,330)
