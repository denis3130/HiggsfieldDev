# python anim/schivate_vedi.py Roll n viste w h alto [t0 t1]  -> prove/ani_schivate_<nome>.png  + numeri
import sys
from mosse_schivate import *
def suolo():
    import lamiera as LA; g=SC.g2b; p=[]
    for i in range(-6,7): p.append(LA.tubo(g(np.stack([np.linspace(-3,3,12),np.full(12,-.006),np.full(12,i*.5)],1)),.006,4,mat='cuoio',nome=f'su{i}').osso('Suolo')); p.append(LA.tubo(g(np.stack([np.full(12,i*.5),np.full(12,-.006),np.linspace(-3,3,12)],1)),.006,4,mat='cuoio',nome=f'sv{i}').osso('Suolo'))
    return p
if __name__=='__main__':
 n=sys.argv[1]; k=int(sys.argv[2]); v=tuple((180,12) if q=='g' else (int(q),4) if q in('90','-90','270') else int(q) for q in sys.argv[3].split(',')); M=mosse()[n]; rapporto(M,n); print({k_:v_ for k_,v_ in M.ev.items() if k_!='avanza'}, passi(M)) 
 w,h,al=[float(x) for x in sys.argv[4:7]]; t0,t1=(float(sys.argv[7]),float(sys.argv[8])) if len(sys.argv)>8 else (0,M.dur); foglio(M,f'prove/ani_schivate_{n}.png',t=np.linspace(t0,t1,k),viste=v,w=int(w),h=int(h),alto=al,cy=al/2-.12,pezzi=suolo())
