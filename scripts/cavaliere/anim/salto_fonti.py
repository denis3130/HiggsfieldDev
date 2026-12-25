# guarda le riprese dei salti: python anim/salto_fonti.py voce a b n
import sys
from mosse import *
for v in sys.argv[1:]:
    v,a,b,n=v.split(','); a=float(a); b=None if b=='-' else float(b); M=Mossa.da(v,a,b); R,P=M.mondo(); an=np.minimum(P['LeftFoot'][:,1],P['RightFoot'][:,1]); print(v,'dur',round(M.dur,2),'bacino max',round(M.p[:,1].max(),2),'a',round(M.p[:,1].argmax()/60,2),'caviglia piu bassa: max',round(an.max(),2),'a',round(an.argmax()/60,2),'avanza',np.round(M.p[-1]-M.p[0],2).tolist())
    foglio(M,f'prove/ani_salto_f_{v.replace(":","_")}.png',n=int(n),viste=(90,),w=130,h=200,alto=2.4,cy=1.0,spada=False)
