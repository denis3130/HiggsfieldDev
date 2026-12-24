import sys,time; sys.path.insert(0,'../cav/modello'); sys.path.insert(0,'../cav/modello/parti')
t=time.time(); import gambe as G; print('import',round(time.time()-t,1))
import traceback
for n in sys.argv[1:]:
    t=time.time()
    try:
        r=getattr(G,n)(); r=r if isinstance(r,list) else (list(r[0])+[r[1]] if isinstance(r,tuple) else [r]); print(n,round(time.time()-t,1),sum(p.tri() for p in r),[(p.nome[4:],p.tri()) for p in r])
    except Exception: traceback.print_exc()
