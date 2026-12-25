# pose disegnate (bacino, busto, testa, piedi, mani, lama) + vita presa da un movimento vero
from pose import *
from scipy.spatial.transform import Slerp
def Rz(a): a=np.asarray(a,float); return rm(np.stack([0*a,0*a,a],-1))
def ver(yaw,pend=0.,roll=0.): return Ry(rad(yaw))@Rx(rad(pend))@Rz(rad(roll)) # pend>0 = piegato in avanti; roll>0 = spalla sinistra piu' alta
def mista(A,B,k): return Slerp([0,1],Ro.from_matrix(np.stack([A,B])))(k).as_matrix()
def tern(a,b): a=u(a); c=u(np.cross(a,b)); return np.stack([a,np.cross(c,a),c],-1) # base destra: a esatto, b il piu' vicino possibile
def dire(yaw,alza): y,e=rad(yaw),rad(alza); return np.array([np.sin(y)*np.cos(e),np.sin(e),np.cos(y)*np.cos(e)]) # yaw>0 verso la sua sinistra
def braccio(R,H,s,m,polo,lama=None,palmo=None,dita=None,piega=0.): # R [22,3,3]; m = polso nel mondo; polo = verso del gomito; lama = verso della lama (destra); palmo+dita = versi del palmo e delle dita
    g=1 if s=='Left' else -1; A,F,M=[KC[s+k] for k in('Arm','ForeArm','Hand')]; X=fk(R[None],np.array([H]))[0]; S0=X[A]; m=np.array(m,float); l1=np.linalg.norm(QC[F]-QC[A]); l2=np.linalg.norm(QC[M]-QC[F]); d=m-S0; L=np.linalg.norm(d); d/=L; Lm=min(L,(l1+l2)*.992)
    a=(l1*l1-l2*l2+Lm*Lm)/(2*Lm); r=np.sqrt(max(l1*l1-a*a,1e-9)); p=np.array(polo,float); p=u(p-d*(p@d)); e=S0+d*a+p*r; w=S0+d*Lm; a0=u(QC[F]-QC[A]); f0=u(QC[M]-QC[F]); su=np.array([0,-g,0.]); h1=u(np.cross(e-S0,w-e))
    R[A]=tern(e-S0,h1)@tern(a0,su).T; R[F]=tern(w-e,h1)@tern(f0,su).T; f=u(w-e)
    if lama is not None: v0=u(Pd[s+'HandIndex1']-Pd[s+'HandPinky1']); m0=u(Pd[s+'HandMiddle1']-Pd[s+'Hand']); b=u(np.array(lama,float)); R[M]=tern(b,f)@tern(v0,m0).T
    elif palmo is not None: t=terna(Pd,s); R[M]=tern(np.array(dita,float),np.array(palmo,float))@tern(t[:,0],t[:,2]*-g).T
    else: R[M]=R[F]
    R[s+'x' if False else M]=R[M]; q=R[F].T@R[M]; return dict(gomito=e.round(2).tolist(),polso=w.round(2).tolist(),manca_cm=round(100*max(0,L-Lm),1),angolo_gomito=round(float(180-np.degrees(np.arccos(np.clip(u(e-S0)@f,-1,1))))),polso_gira=round(float(np.degrees(torsione(q,f0)))),polso_piega=round(float(np.degrees(np.arccos(np.clip((R[M]@u(Pd[s+'HandMiddle1']-Pd[s+'Hand']))@f,-1,1))))))
def disegna(sp,quiet=False):
    R=np.repeat(np.eye(3)[None],NB,0); B=ver(*sp['bacino_g']); P=ver(*sp['petto_g']); T=ver(*sp['testa_g']); R[KC['Hips']]=B; kk=sp.get('colonna',(.30,.64)); R[KC['Spine']]=mista(B,P,kk[0]); R[KC['Spine1']]=mista(B,P,kk[1]); R[KC['Spine2']]=P; R[KC['Neck']]=mista(P,T,.5); R[KC['Head']]=T
    H=np.array(sp['bacino'],float); inf={}
    for s in LATI:
        sh=sp.get('spalla',{}).get(s,(0,0)); g=1 if s=='Left' else -1; R[KC[s+'Shoulder']]=P@Ry(rad(-g*sh[1]))@Rz(rad(g*sh[0])) # alza, avanti
        y=sp['piedi'][s]; gi=sp.get('ginocchio',{}).get(s,y[2]*.8); 
        for k in('UpLeg','Leg'): R[KC[s+k]]=ver(gi,0)
        for k in('Foot','ToeBase'): R[KC[s+k]]=ver(y[2])
    for s in LATI: b=dict(sp['braccia'][s]); inf[s]=braccio(R,H,s,**b)
    C=np.stack([np.array(sp['dita'][s],float) for s in LATI]); c=dict(R=R[None],H=H[None],C=C[None]); 
    if not quiet: print({k:v for k,v in inf.items()})
    return c
def vita(P,c,amp=1.,ampH=1.,ossa=None,per=True): # sposta sulla posa P l'oscillazione di un ciclo vero c attorno alla sua media
    L=loc(c['R']); T=len(L); m=L[0].copy()
    for _ in range(4): m=m@rm(rv(np.swapaxes(m,-1,-2)[None]@L).mean(0))
    d=rv(np.swapaxes(m,-1,-2)[None]@L); a=np.zeros(NB); 
    for o in CO: a[KC[o]]=(ossa or {}).get(o,(ossa or {}).get(o.replace('Left','').replace('Right',''),amp))
    L2=loc(P['R'])[0][None]@rm(d*a[None,:,None]); H=P['H'][0]+(c['H']-c['H'].mean(0))*np.asarray(ampH); return dict(R=glo(L2),H=H,C=np.repeat(P['C'],T,0)),d
def fermi(c,anc,**kw): # i piedi restano piantati per tutto il ciclo
    T=len(c['R']); an={s:{0:(anc[s][0],anc[s][1],rad(anc[s][2]))} for s in LATI}; d=ciclo3(c,[0,0,0],lambda e:pianta(e,app={s:[(0,3*T-1)] for s in LATI},anc=an,terra=0.,yawfisso=999,vert=0.,**kw)); d['app']={s:[(0,T-1)] for s in LATI}; return d

def stringi(c,k=.4,per=True): # braccia che camminano: meno larghe, l'oscillazione avanti-indietro resta uguale
    c=arr(c); R=c['R']; P=R[:,KC['Spine2']]; Pt=np.swapaxes(P,1,2)
    for s,g in(('Left',1),('Right',-1)):
        A,F,M=[KC[s+x] for x in('Arm','ForeArm','Hand')]; a=np.einsum('tij,tj->ti',Pt,R[:,A]@u(QC[F]-QC[A])); al=np.degrees(np.arcsin(np.clip(a[:,0]*g,-1,1))); m=np.percentile(al,12); d=gau(-(1-k)*np.maximum(al-m,0),1.,per) # gradi verso il corpo
        ax=np.stack([a[:,2]*0,a[:,2],-a[:,1]],1); ax=u(ax)*g; D=rm(np.einsum('tij,tj->ti',P,ax)*rad(d)[:,None]) # asse perpendicolare al braccio, che lo porta di lato
        q=np.einsum('tij,tj->ti',Pt,np.einsum('tij,tj->ti',D,R[:,A]@u(QC[F]-QC[A]))); 
        if np.degrees(np.arcsin(np.clip(q[:,0]*g,-1,1))).mean()>al.mean(): D=np.swapaxes(D,1,2)
        for b in(A,F,M): R[:,b]=D@R[:,b]
        q=np.einsum('tij,tj->ti',Pt,R[:,A]@u(QC[F]-QC[A])); print('  stringi',s,'largo',al.min().round(0),al.max().round(0),'->',np.degrees(np.arcsin(q[:,0]*g)).min().round(0),np.degrees(np.arcsin(q[:,0]*g)).max().round(0))
    return c

def dentro(c,g,braccio=0.): # avambracci (e braccia) che cadono verso il corpo di g gradi attorno all'asse avanti del petto
    c=arr(c); R=c['R']; z=R[:,KC['Spine2'],:,2]
    for s,k in(('Left',-1),('Right',1)):
        for bb,gg in((('Arm','ForeArm','Hand'),braccio),(('ForeArm','Hand'),g)):
            if gg: D=rm(z*rad(gg*k)); 
            if gg:
                for b in bb: R[:,KC[s+b]]=D@R[:,KC[s+b]]
    return c
