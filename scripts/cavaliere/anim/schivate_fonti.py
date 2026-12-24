# guarda le riprese: python anim/schivate_fonti.py voce a b n
import sys
from mosse import *
v=sys.argv[1]; a=float(sys.argv[2]); b=None if sys.argv[3]=='-' else float(sys.argv[3]); n=int(sys.argv[4])
f=fonte(v); print(v, f.fps, len(next(iter(f.R.values())))/f.fps)
M=Mossa.da(v,a,b); R,P=M.mondo(); print('p',[(round(i/60,2),np.round(M.p[i],2).tolist()) for i in range(0,M.T,max(1,M.T//16))])
foglio(M,f'prove/ani_schivate_f_{v.replace(":","_")}.png',n=n,viste=(90,180) if len(sys.argv)<6 else tuple(int(x) for x in sys.argv[5].split(',')),w=130,h=130,alto=2.2,cy=.85,spada=False)
