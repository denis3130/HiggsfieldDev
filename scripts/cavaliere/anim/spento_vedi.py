# spento_vedi.py Nome[:t,t,t] ... : foglio (davanti, tre quarti, lato, dietro) + numeri
import sys, time
from mosse_spento import *
V=(0,35,90,180); a=[x for x in sys.argv[1:]]; big='-g' in a; a=[x for x in a if x!='-g']
def corpo_suolo(M):
    st=getattr(M,'strada',None); R,P=M.mondo(); r=dict(Hips=.13,Spine=.15,Head=.10,LeftLeg=.065,RightLeg=.065,LeftForeArm=.05,RightForeArm=.05,LeftHand=.035,RightHand=.035,LeftArm=.08,RightArm=.08); o={}
    for n,q in r.items():
        h=P[n][:,1]-q; i=h.argmin()
        if h[i]<0: o[n]=(round(100*float(h[i]),1),round(i/60,2))
    return o
for x in a:
    n,*r=x.split(':'); t0=time.time(); M=FARE[n](); d=difetti(M); t=[float(k) for k in r[0].split(',')] if r and r[0] else np.linspace(0,M.dur,12); v=V if len(r)<2 else tuple(int(k) for k in r[1].split(','))
    print('==',n,'dur',M.dur,{k:v_ for k,v_ in d.items()}); print('   suolo',corpo_suolo(M),'ev',{k:v_ for k,v_ in M.ev.items() if k!='avanza'},'comodo',round(getattr(M,'comodo',0),1),'omero',np.round(np.ptp(omero(M))),round(float(np.abs(omero(M)).max())))
    if 'strike' in M.ev: print('   picchi',profilo(M)['picchi'])
    if M.loop: print('   vel ciclo',velocita_ciclo(M))
    foglio(M,f'prove/ani_spento_{n}.png',t=t,viste=v,w=300 if big else 165,h=360 if big else 215,cy=1.0 if not big else 1.0,alto=2.6); print('   ',round(time.time()-t0,1),'s')
