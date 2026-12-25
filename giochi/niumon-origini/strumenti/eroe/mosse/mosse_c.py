# esplorazione, salti, cadute, gesti (tutto parte e torna nella posa di riposo F0, le mosse di lotta in G0)
from mosse_b import *; from mosse import loco
PALLA=[.46,.48,.50,.53,.56]; INDICE=[.50,.03,.62,.66,.68]; LARGA=[.0,.0,.0,.0,.02]; MORB=[.18,.14,.18,.22,.26]
def dita(c,dx=None,sx=None): # chiavi (fotogramma, 5 pieghe)
    ap=c.get('app'); c=arr(c); T=len(c['R']); x=np.arange(T)
    for k,l in((0,sx),(1,dx)):
        if l: f=np.array([a for a,_ in l],float); v=np.array([b for _,b in l],float); c['C'][:,k]=PchipInterpolator(f,v,axis=0)(np.clip(x,f[0],f[-1])) if len(l)>1 else v[0]
    if ap: c['app']=ap
    return c
MCC={}
def mossa(f): MCC[f.__name__]=f; return f
def testa_yaw(c,g,su=0.,petto=.28,rit=4): # guarda di lato: testa prima, petto dopo
    c=torci(c,gau(np.concatenate([np.full(rit,g[0]),g])[:len(g)],2.)*petto); R=c['R']; h=np.asarray(g,float)*(1-petto); D=Ry(rad(h)); f=Ry(rad(h*.42)); R[:,KC['Neck']]=f@R[:,KC['Neck']]; R[:,KC['Head']]=D@R[:,KC['Head']]; return c
@mossa
def fermo2():
    n=100; i=np.r_[np.arange(n),0]; c={k:FE[k][i].copy() for k in 'RHC'}; g=curva([(0,0),(10,0),(24,36),(44,38),(64,-34),(82,-32),(96,0),(n,0)],n); c=testa_yaw(c,g); s=gau(g,5.)/38; c['H'][:,0]-=.012*s*ss(0,12,np.arange(n+1))*ss(n,n-12,np.arange(n+1)); c=apri(c,.004); a=pianta(c,app={s_:[(0,n)] for s_ in LATI},anc={s_:{0:tuple(piedi_di(F0,s_))} for s_ in LATI},terra=0.); finisci('fermo2',a,o1=F0['H'][0][[0,2]],ev=dict(libera=0))
@mossa
def stira():
    a=colpo('t_stira',[(0,58),(8,70),(16,82),(24,92),(38,120)],dict(Left=[(0,149)],Right=[(0,149)]),F0,7,dx=None,sch=0,kp=0,ky=0,dopo=lambda c:dita(c,dx=[(0,RILA),(10,PUGNO),(22,PUGNO),(28,APERTA),(38,MORB)],sx=[(0,RILA),(10,PUGNO),(22,PUGNO),(28,APERTA),(38,MORB)])); b,Q=recupera(posa(a),'Left',20,None,velocita(a),base=F0); finisci('stira',attacca(a,b),Q=Q,ev=dict(libera=44))
@mossa
def frena():
    a=colpo('Sprint_and_Sudden_Stop',[(0,13),(3,17.6),(6,21.5),(9,25.2),(13,30.5),(18,37),(24,45),(30,52)],dict(Left=[(18,23),(33,60)],Right=[(8,13.4),(24.5,60)]),None,0,fine=F0,fpiede='Left',nf=13,dx=None,sch=0,kp=.5,ky=.6,dopo=lambda c:dita(c,dx=[(0,MEZZO),(8,MORB),(20,RILA),(30,RILA)],sx=[(0,MEZZO),(8,MORB),(20,RILA),(30,RILA)])); f=fase(posa(a,0)); print('  fase',f); finisci('frena',a,o1=F0['H'][0][[0,2]],ev=dict(fase_corri=f[0],scia=[3,9],libera=14),sig=3.)
MEZZO=[.42,.50,.55,.58,.60]
def _braccia_corsa(fas,f=.35,su=0.,dent=0.): # braccia raccolte della corsa: media + oscillazione ridotta, in fase con le gambe
    c,r,d=apriF('corri'); L=loc(c['R']); T=len(L); o={}
    for s in LATI:
        for k in('Shoulder','Arm','ForeArm','Hand'):
            b=KC[s+k]; M=Ro.from_matrix(L[:,b]).mean().as_matrix(); v=rv(M.T@L[:,b]); v=np.concatenate([v[-3:],v,v[:3]]); x=(np.asarray(fas)%1)*T; V=np.stack([np.interp(x,np.arange(-3,T+3),v[:,i]) for i in range(3)],1); o[s+k]=M@rm(V*f)
    return o
@mossa
def furtivo():
    c=prendi('Cautious_Crouch_Walk_Forward'); c=chiudi(c,0,34); m=30; c=ricampiona(c,m,.8); T=m; c=schiena(c,13); fas=np.arange(T)/T-9/34; o=_braccia_corsa(fas,.45); L=loc(c['R'])
    for k,v in o.items(): L[:,KC[k]]=v
    c['R']=glo(L); c=mano(c,MEZZO,MEZZO); q=m/34; loco('furtivo',c,None,dict(Left=[(round(9*q),round(25*q))],Right=[(round(-7*q),round(8*q))]),kp=.85,ky=.85,pend=-3)
@mossa
def furtivo_fermo():
    c,r,d=apriF('furtivo'); L=loc(c['R']); T=90; t=2*np.pi*np.arange(T)/T; M=np.stack([Ro.from_matrix(L[:,b]).mean().as_matrix() for b in range(NB)]); y=c['H'][:,1].mean()-.02; o=dict(R=np.repeat(glo(M[None]),T,0),H=np.stack([0*t,np.full(T,y),0*t],1),C=np.repeat(c['C'].mean(0)[None],T,0)); R=o['R']
    for n,k in(('Spine',.3),('Spine1',.65),('Spine2',1.)): R[:,KC[n]]=Rx(rad(-1.3*k*np.sin(t)))@R[:,KC[n]]
    for n in SU:
        g=-1.3*np.sin(t-(.35 if 'Arm' in n or 'Hand' in n else 0))+(1.1*np.sin(t-.9) if 'ForeArm' in n or 'Hand' in n else 0); R[:,KC[n]]=Rx(rad(g*(.3 if n in('Neck','Head') else 1)))@R[:,KC[n]]
    o['H'][:,1]+=.005*np.sin(t-.25); o['H'][:,0]+=.006*np.sin(t+.8); o=testa_yaw(o,9*np.sin(t-.6),petto=.2,rit=0); o=sguardo(o,.8,0,-3,liscio=0); X=fk(o['R'],o['H'])
    for s,yy,p in(('Left',12,0),('Right',-24,30)): # piede dietro sulla punta
        F=Ry(rad(yy))@Rx(rad(p)); R=o['R']; R[:,KC[s+'Foot']]=F; R[:,KC[s+'ToeBase']]=Ry(rad(yy))
    an=dict(Left={0:(.135,.20,rad(12))},Right={0:(-.125,-.20,rad(-24))}); o=apri(o,.006,per=True); e=ciclo3(o,[0,0,0],lambda e:pianta(e,app={s:[(0,3*T-1)] for s in LATI},anc=an,terra=0.,vert=0.)); ap={s:[(0,T-1)] for s in LATI}; h=e['H'][:,[0,2]].mean(0); salva('furtivo_fermo',e,None,True,0.,{},ap)
_g35=lambda c:gira(c,35)
def _gomito(s,_z={}): # asse di piega del gomito nello spazio locale, misurato sulla corsa
    if s not in _z: cc,_,_=apriF('corri'); _z[s]=u(rv(loc(cc['R'])[:,KC[s+'ForeArm']]).mean(0))
    return _z[s]
def braccia_da(c,w=1.,abd=0.,avanti=0.,piega=0.,base=None): # mescola le braccia con quelle a riposo, aperte di abd gradi, avanti, gomito piu' piegato (valori per lato [sx,dx] o numeri)
    ap=c.get('app'); c=arr(c); L=loc(c['R']); T=len(L); LB=loc((base or F0)['R'])[0]; f=lambda v,k:float(np.asarray(v,float).reshape(-1)[k if np.size(v)>1 else 0]); w=np.broadcast_to(np.asarray(w,float),(T,))
    for k,(s,g) in enumerate((('Left',1),('Right',-1))):
        M={o:LB[KC[s+o]] for o in('Shoulder','Arm','ForeArm','Hand')}; M['Arm']=rm(np.array([0,0,g*rad(f(abd,k))]))@Rx(rad(-f(avanti,k)))@M['Arm']; M['ForeArm']=M['ForeArm']@rm(_gomito(s)*rad(f(piega,k)))
        for o,m in M.items(): b=KC[s+o]; L[:,b]=L[:,b]@rm(rv(np.swapaxes(L[:,b],-1,-2)@m)*w[:,None])
    c['R']=glo(L)
    if ap: c['app']=ap
    return c
def gamba(c,s,coscia,ginocchio): # gradi in piu': coscia avanti (+), ginocchio piu' piegato (+)
    c=arr(c); L=loc(c['R']); L[:,KC[s+'UpLeg']]=Rx(rad(-coscia))@L[:,KC[s+'UpLeg']]; L[:,KC[s+'Leg']]=L[:,KC[s+'Leg']]@Rx(rad(ginocchio)); c['R']=glo(L); return c
def _aria(): # posa in volo disegnata: un ginocchio alto, l'altra gamba indietro, un braccio avanti e uno dietro
    sp=dict(bacino=(-.01,.93,0.),bacino_g=(-12,8,0),petto_g=(-4,15,-3),testa_g=(1,8,0),piedi=dict(Left=(0,0,6),Right=(0,0,-8)),spalla=dict(Left=(6,8),Right=(4,-4)),
        braccia=dict(Left=dict(m=(.315,1.175,.250),polo=(.85,-.45,-.20),palmo=(-.45,-.88,.10),dita=(.05,.05,1.)),Right=dict(m=(-.445,1.045,-.130),polo=(-.45,.10,-.90),lama=dire(-32,-20))),dita=dict(Left=MORB,Right=MORB))
    P=disegna(sp,True); R=P['R']
    for s,(t,g,f,y) in dict(Right=(-58,30,38,-8),Left=(14,68,86,7)).items():
        for k,a in(('UpLeg',t),('Leg',g),('Foot',f),('ToeBase',f+(0 if s=='Right' else 14))): R[0,KC[s+k]]=Ry(rad(y))@Rx(rad(a))
    P=apri(P,.01); P['H'][0,[0,2]]=F0['H'][0,[0,2]]; P['H'][0,1]-=min(alto(P,s) for s in LATI); return P
@mossa
def aria():
    A=_aria(); T=30; t=2*np.pi*np.arange(T)/T; o={k:np.repeat(A[k],T,0) for k in 'RHC'}; L=loc(o['R'])
    def osc(b,ax,g,ph): L[:,KC[b]]=L[:,KC[b]]@rm(np.array(ax,float)[None]*rad(g*np.sin(t-ph))[:,None])
    R=o['R']
    for s,z in(('Left',1),('Right',-1)):
        q=rm(np.array([0,0,z*1.])[None]*rad(5*np.sin(t-(.3 if z>0 else .9)))[:,None])
        for k in('Arm','ForeArm','Hand'): R[:,KC[s+k]]=q@R[:,KC[s+k]]
        q=Rx(rad(4.5*np.sin(t+(0 if z>0 else np.pi*.8))))
        for k in('UpLeg','Leg','Foot','ToeBase'): R[:,KC[s+k]]=q@R[:,KC[s+k]]
        q=Rx(rad(4*np.sin(t+(.6 if z>0 else np.pi*.8+.6))))
        for k in('Leg','Foot','ToeBase'): R[:,KC[s+k]]=q@R[:,KC[s+k]]
    q=Rx(rad(1.5*np.sin(t-.5)))
    for k in('Spine1','Spine2')+tuple(SU): R[:,KC[k]]=q@R[:,KC[k]]
    y=min(suola(s,R[:,KC[s+'Foot']],X_[:,KC[s+'Foot']],R[:,KC[s+'ToeBase']],X_[:,KC[s+'ToeBase']])[...,1].min() for X_ in [fk(R,o['H'])] for s in LATI); o['H'][:,1]-=y; salva('aria',o,None,True,0.,dict(nota='altezza misurata dal piede piu\' basso'),dict(Left=[],Right=[]))
@mossa
def salto_su():
    A=_aria(); n=12; H=muovi(A,0,0); H['H'][0,1]+=.40; k_=np.arange(n+1); a=colpo('Regular_Jump',[(0,2),(2,7),(3.6,11.2),(5,15.4),(7.5,18.8),(n,24)],dict(Left=[(0,15.5)],Right=[(0,15.5)]),F0,3,fine=H,nf=7,prima=lambda c:braccia_da(_g35(c),.42,20,25,25),dx=None,sch=6,kp=.7,ky=.8,pend=0,sb=1.5,uscita=5,dopo=lambda c:mano(c,MORB,MORB)); finisci('salto_su',a,ev=dict(stacco=5,nota='quota = altezza dei piedi'),o1=F0['H'][0][[0,2]])
@mossa
def atterra():
    a=colpo('Regular_Jump',[(0,33),(2,36.2),(5,40),(9,43.8),(14,48),(19,53)],dict(Left=[(33,56)],Right=[(33.5,56)]),None,0,fine=F0,nf=12,prima=_g35,dx=None,sch=6,kp=.7,ky=.8,sb=1.5,dopo=lambda c:mano(c,RILA,RILA)); finisci('atterra',a,ev=dict(impatto=0,libera=6),o1=F0['H'][0][[0,2]])
@mossa
def salto_corsa(): # il volo della corsa allungato: parte dall'appoggio sinistro, atterra sul destro e continua a correre nella stessa fase
    cc,r,d=apriF('corri'); T0=len(cc['R']); v=float(d['vel']); H=cc['H'].copy(); H[:,2]-=v*np.arange(T0)/30; i=np.arange(-3,T0+8); e=dict(R=cc['R'][i%T0],H=H[i%T0],C=cc['C'][i%T0]); n=27; k_=np.arange(n+1); t=curva([(0,0),(2,2.2),(4,4.4),(5,5.4),(8,6.9),(13,8.0),(18,9.3),(21,11),(24,14),(n,17)],n); c=campiona(e,t+3)
    f=ss(3,9,k_)*ss(21,15,k_); L=loc(c['R']); c['R']=glo(L)
    for s,z in(('Left',-1),('Right',1)): c=_gamba_t(c,s,f*(16 if z>0 else -14),f*(8 if z>0 else -14))
    c=schiena(c,7,f); c['H'][:,2]=v*k_/30; y0=c['H'][:,1].copy(); fl=np.clip((k_-4.5)/(21-4.5),0,1); c['H'][:,1]=y0+.52*4*fl*(1-fl)
    a=pianta(c,app=dict(Left=[(0,4)],Right=[(21,24)]),terra=0.,vert=0.,uscita=4,sb=1.); print('  fasi',fase(posa(a,0)),fase(posa(a))); finisci('salto_corsa',a,ev=dict(stacco=5,apice=13,atterra=21,libera=21,fase_corri_da=0,fase_corri=17),o1=np.zeros(2),o0=np.zeros(2),sig=3.)
def _gamba_t(c,s,coscia,ginocchio): c=arr(c); L=loc(c['R']); L[:,KC[s+'UpLeg']]=Rx(rad(-coscia))@L[:,KC[s+'UpLeg']]; L[:,KC[s+'Leg']]=L[:,KC[s+'Leg']]@Rx(rad(ginocchio)); c['R']=glo(L); return c
if __name__=='__main__': gira_mosse(MCC,sys.argv[1:])
