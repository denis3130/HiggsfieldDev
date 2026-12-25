# composizione: pezzi con tempi nuovi, agganci esatti tra pose, rientri con passi, radice, finitura
from fine import *; _t={}
def arr(c): return {k:v.copy() for k,v in c.items() if isinstance(v,np.ndarray)}
def terreno(k): # quota di terra della sorgente, misurata su tutta la clip
    if k not in _t: _t[k]=contatti(prendi(k))
    return _t[k]
def pezzo(k,punti,app=None,terra=None,lis=0.,prima=None): # taglio + tempi; app in fotogrammi della sorgente -> uscita
    au,ter=terreno(k); ter=ter if terra is None else terra; c=prendi(k); c['H'][:,1]-=ter; c=prima(c) if prima else c; p=np.array(punti,float); n=int(round(p[-1,0])); f=PchipInterpolator(p[:,0],p[:,1]); t=f(np.arange(n+1)); c=campiona(c,t); c=liscia(c,lis) if lis else c; g=np.linspace(0,n,n*20+1); ft=f(g); inv=lambda s:np.interp(s,ft,g) ; A={}
    for s in LATI:
        r=[]
        for a,b in ((app or {}).get(s) if (app or {}).get(s) is not None else au[s]):
            if b<p[0,1]-.01 or a>p[-1,1]+.01: continue
            x,y=(0 if a<=p[0,1] else int(np.ceil(inv(a)-.3))),(n if b>=p[-1,1] else int(np.floor(inv(b)+.3)))
            if y>=x: r.append((x,y))
        A[s]=r
    c['t']=t; return c,A
def posa(c,i=-1): i=i%len(c['R']); return dict(R=c['R'][i:i+1].copy(),H=c['H'][i:i+1].copy(),C=c['C'][i:i+1].copy())
def piedi_di(P,s): X=fk(P['R'],P['H']); return np.array([X[0,KC[s+'ToeBase'],0],X[0,KC[s+'ToeBase'],2],yawp(P['R'][0,KC[s+'Foot']])[0]])
def alto(P,s): X=fk(P['R'],P['H']); F,T_=KC[s+'Foot'],KC[s+'ToeBase']; return float(suola(s,P['R'][:,F],X[:,F],P['R'][:,T_],X[:,T_])[...,1].min())
def aggancia(c,P,n=8,fine=False,hxz=True,ossa=None): # c parte (o finisce) esattamente nella posa P; lo scarto sfuma in n fotogrammi
    c=arr(c); T=len(c['R']); L=loc(c['R']); LP=loc(P['R'])[0]; i=T-1 if fine else 0; x=np.abs(np.arange(T)-i); w=1-ss(0,n,x); d=rv(np.swapaxes(L[i],-1,-2)@LP); 
    if ossa is not None: m=np.zeros(NB); m[[KC[o] for o in ossa]]=1; d*=m[:,None]
    L=L@rm(w[:,None,None]*d[None]); c['R']=glo(L); dh=P['H'][0]-c['H'][i]; dh=dh*np.array([1,1,1] if hxz else [0,1,0]); c['H']=c['H']+w[:,None]*dh; c['C']=c['C']+w[:,None,None]*(P['C'][0]-c['C'][i]); return c
def mano(c,dx=None,sx=None,w=1.): # pieghe delle dita imposte (5 valori) con peso nel tempo
    c=arr(c); T=len(c['R']); w=np.broadcast_to(np.asarray(w,float),(T,))[:,None]
    for k,v in((0,sx),(1,dx)):
        if v is not None: v=np.broadcast_to(np.asarray(v,float),(T,5)); c['C'][:,k]=c['C'][:,k]*(1-w)+v*w
    return c
PUGNO=[.72,.92,.95,.95,.95]; RILA=[.28,.22,.28,.33,.38]; SPADA=[.74,.90,.94,.96,.97]; APERTA=[.05,.02,.02,.04,.08]
def rientro(P,Q,n,passi,v0=None,tau=3.,giu=.03,curva=None,anti=None): # dalla posa P alla posa Q (gia' nel mondo) in n fotogrammi, con passi. passi={'Left':[(a,b,alto,gradi)]}
    e=ss(0,1,(np.arange(n+1)/n)**.85) if curva is None else curva(np.arange(n+1)/n); LP,LQ=loc(P['R'])[0],loc(Q['R'])[0]; d=rv(np.swapaxes(LP,-1,-2)@LQ); V=e[:,None,None]*d[None]
    if v0 is not None: x=np.arange(n+1); V=V+(tau*(1-np.exp(-x/tau))*(1-ss(0,.7*n,x)))[:,None,None]*v0['L'][None]
    H=P['H'][0]+e[:,None]*(Q['H'][0]-P['H'][0]); 
    if v0 is not None: H=H+(tau*(1-np.exp(-x/tau))*(1-ss(0,.7*n,x)))[:,None]*v0['H'][None]
    H[:,1]-=giu*np.sin(np.pi*np.arange(n+1)/n)**2; c=dict(R=glo(LP[None]@rm(V)),H=H,C=P['C'][0]+e[:,None,None]*(Q['C'][0]-P['C'][0])); app={}; anc={}
    for s in LATI:
        pp=sorted((passi or {}).get(s,[])); r=[]; a=0; su=alto(P,s)>.012; A,B=piedi_di(P,s),piedi_di(Q,s); m=len(pp); anc[s]={}
        for i,q in enumerate(pp):
            if i or not su: anc[s][len(r)]=tuple(A+(B-A)*i/m); r.append((a,q[0]))
            a=q[1]
        anc[s][len(r)]=tuple(B if m else A); r.append((a,n)); app[s]=r
    return pianta(c,app=app,anc=anc,terra=0.,passi=passi,sb=2.,perno=9.)
def velocita(c): L=loc(c['R']); return dict(L=rv(np.swapaxes(L[-2],-1,-2)@L[-1]),H=c['H'][-1]-c['H'][-2]) # per fotogramma, all'uscita
def attacca(*cc): # concatena pezzi puliti che condividono la posa di giunzione
    o=arr(cc[0]); app={s:[tuple(x) for x in cc[0]['app'][s]] for s in LATI}
    for d in cc[1:]:
        n=len(o['R'])-1; o={k:np.concatenate([o[k],d[k][1:]]) for k in('R','H','C')}
        for s in LATI:
            for a,b in d['app'][s]:
                a,b=a+n,b+n
                if app[s] and app[s][-1][1]>=a: app[s][-1]=(app[s][-1][0],max(b,app[s][-1][1]))
                else: app[s].append((a,b))
    o['app']=app; return o
def a_terra(P,Q,s): # sposta Q in modo che il piede s coincida con quello di P
    a,b=piedi_di(P,s),piedi_di(Q,s); q=arr(Q); q['H']=q['H']+np.array([a[0]-b[0],0,a[1]-b[1]]); return q
def muovi(P,x,z): q=arr(P); q['H']=q['H']+np.array([x,0,z]); return q
def radice(c,sig=5.,off=(0,0),off2=None,yaw=None): # cammino liscio del bacino, 0 all'inizio; off = posto del bacino rispetto alla radice nella posa iniziale/finale
    H=c['H'][:,[0,2]]; T=len(H); o=np.array(off,float); o2=o if off2 is None else np.array(off2,float); k=ss(0,T-1,np.arange(T))[:,None]; r=disp(H,sig) if T>3 else H.copy(); r=r-(o*(1-k)+o2*k); yaw=np.zeros(T) if yaw is None else yaw; return np.concatenate([r,yaw[:,None]],1)
def extra(c,dx,dz,a,b): # cammino in piu' tra i fotogrammi a e b (nel volo)
    ap=c.get('app'); c=arr(c); k=ss(a,b,np.arange(len(c['R']))); c['H'][:,0]+=dx*k; c['H'][:,2]+=dz*k
    if ap: c['app']=ap
    return c
def curva(pp,n): p=np.array(pp,float); return PchipInterpolator(p[:,0],p[:,1])(np.arange(n+1)) # curva monotona a tratti per i fotogrammi 0..n
