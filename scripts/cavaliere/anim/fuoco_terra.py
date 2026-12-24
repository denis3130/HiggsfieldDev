# python anim/fuoco_terra.py Nome t1,t2,.. : pezzi piu' bassi (cm da terra) e distanza spada/pomo dall'elmo
from fuoco_mis import *; import mosse_fuoco as F,sys
M=F.FAI[sys.argv[1]]()
for t in [float(x) for x in sys.argv[2].split(',')]:
    i=min(M.T-1,int(round(t*M.fps))); o,y,_=spada_w(M); V=np.concatenate([v for n,v in mondo_v(M,i).items() if n.startswith(('elm_coppo','elm_visiera'))]); print(f'{t:.2f}',[(a,float(b)) for a,b in terra(M,t)],'| spada-elmo',round(100*float(seg(V,o[i]-y[i]*.19,o[i]+y[i]*TIP).min()),1),'punta y',round(100*float((o[i]+y[i]*TIP)[1]),1))
