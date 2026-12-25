# mosse armate: tutto parte dalla guardia (o dalla posa finale del colpo prima) e torna in guardia
from guardia import *
A={}
def mossa(f): A[f.__name__]=f; return f
def correggi(c,sch=8.,kp=.6,ky=.6,pend=-6,yaw=0.,w=1.,marg=.006,braccia=True,lis=1.5,dx=SPADA,sx=None,mx=32,far=(100,150),lim=62,wg=None): # busto piu' dritto, sguardo avanti, dita, braccia fuori dal corpo
    c=schiena(c,sch,w) if sch else c; c=mano(c,dx=dx,sx=sx) if dx is not None or sx is not None else c; c=sguardo(c,kp,ky,pend,yaw,w if wg is None else wg(np.arange(len(c['R']))),lis,lim,far) if kp or ky else c; return apri(c,marg,mx=mx) if braccia else c
def colpo(k,punti,app,P,n=7,piede=None,lis=.0,anc=None,sb=2.5,fine=None,nf=6,dopo=None,passi=None,lm=.9935,clr=.006,piatti=None,alza=0.,prima=None,vert=1.,uscita=8,fpiede=None,yawfisso=9,perno=11.,**kw): # pezzo di sorgente ripulito che parte dalla posa P
    c,ap=pezzo(k,punti,app,lis=lis,prima=prima); t=c.pop('t'); c=correggi(c,**kw)
    if P is not None:
        if piede: a,b=piedi_di(P,piede),piedi_di(posa(c,0),piede); dx=a-b
        else: dx=P['H'][0][[0,2]]-c['H'][0][[0,2]]
        c['H']=c['H']+np.array([dx[0],0,dx[1]]); c=aggancia(c,P,n)
    if fine is not None: fine=a_terra(posa(c),fine,fpiede) if fpiede else fine; c=aggancia(c,fine,nf,fine=True)
    if dopo: c=dopo(c)
    an={s:dict((anc or {}).get(s,{})) for s in LATI}
    for s in LATI:
        if P is not None and ap[s] and ap[s][0][0]==0: an[s].setdefault(0,tuple(piedi_di(P,s)))
        if fine is not None and ap[s] and ap[s][-1][1]==len(c['R'])-1: an[s].setdefault(-1,tuple(piedi_di(fine,s)))
    d=pianta(c,app=ap,anc=an,terra=0.,sb=sb,passi=passi,lm=lm,clr=clr,piatti=piatti,alza=alza,vert=vert,uscita=uscita,yawfisso=yawfisso,perno=perno); d['t']=t; return d
def doma(c,soglia=9.,giri=8,ossa=None): # toglie solo gli scatti (scarto dal moto dei fotogrammi vicini oltre la soglia, in gradi)
    ap=c.get('app'); c=arr(c); L=loc(c['R']); T=len(L); i=np.arange(T); mb=np.zeros(NB); mb[[KC[o] for o in (ossa or SU)]]=1
    for _ in range(giri):
        Lt=np.swapaxes(L,-1,-2); W={k:rv(Lt@L[np.clip(i+k,0,T-1)]) for k in(-2,-1,1,2)}; e=np.degrees(np.linalg.norm((-W[-2]+4*W[-1]+4*W[1]-W[2])/6,axis=2)); e[0]=e[-1]=0; e[1]*=.6; e[-2]*=.6; w=np.clip(e/soglia-1,0,1)*mb
        if w.max()<=0: break
        w=maximum_filter1d(w,3,axis=0); w[0]=w[-1]=0; L=L@rm(w[...,None]*.25*(W[-1]+W[1]))
    c['R']=glo(L)
    if ap: c['app']=ap
    return c
def sicure(c,marg=.004,mx=40): # ultimo passaggio: braccia fuori dal corpo anche nei tratti di raccordo; prima e ultima posa intatte
    ap=c.get('app'); d=apri(arr(c),marg,mx=mx,sig=1.3,testa=False); T=len(d['R']); w=np.minimum(1,np.minimum(np.arange(T),np.arange(T)[::-1])/2.); L=loc(d['R']); L0=loc(c['R']); d['R']=glo(L0@rm(w[:,None,None]*rv(np.swapaxes(L0,-1,-2)@L)))
    if ap: d['app']=ap
    return d
def lama_v(c): R=pieno(c['R'],c['C']); X=diretta(R,c['H'],Pd); p=np.array([spada(R[t],X[t])[1] for t in range(len(R))]); return np.linalg.norm(np.gradient(p,axis=0),axis=1)*30,p
def lama_su(c,marg=.015,l=.93,mx=42): # la punta non affonda nel terreno: il polso alza la lama quanto basta
    app=c.get('app'); c=arr(c); v,p=lama_v(c); R=pieno(c['R'],c['C']); X=diretta(R,c['H'],Pd); S=np.array([spada(R[t],X[t],l=l) for t in range(len(R))]); h0=S[:,0,1]; b=u(S[:,1]-S[:,0]); L_=l+.10; s1=b[:,1]; s2=np.clip((marg-h0)/L_,-.98,.5); g=np.maximum(0,np.arcsin(np.clip(s2,-1,1))-np.arcsin(np.clip(s1,-1,1))); 
    if g.max()>0: g=np.minimum(np.maximum(g,gau(maximum_filter1d(g,3),1.5)),rad(mx)); a=np.cross(b,np.array([0,1.,0])); a=u(a); k=KC['RightHand']; c['R'][:,k]=rm(a*g[:,None])@c['R'][:,k]
    if app: c['app']=app
    return c,np.degrees(g)
def finisci(nome,c,o0=None,o1=None,ev=None,sig=4.,Q=None,yaw=None): # radice, eventi, salvataggio (nel file la radice parte da zero); ritorna la radice nel mondo del pezzo
    T=len(c['R']); H=c['H']; o0=(H[0,[0,2]] if np.linalg.norm(H[0,[0,2]])<.3 else np.zeros(2)) if o0 is None else o0
    if Q is not None: o1=Q['H'][0][[0,2]]-Q['r']
    r=radice(c,sig,o0,o1,yaw); b=r[0].copy(); d=arr(c); d['H'][:,0]-=b[0]; d['H'][:,2]-=b[1]; s=r.copy(); s[:,:2]-=b[:2]; salva(nome,d,s,False,0.,ev or {},c['app']); return r
def guardia_a(x,z): q=muovi(G0,x,z); q['r']=np.array([x,z],float); return q
def recupera(P,piede,n,passi,v0=None,dz=0.,dx=0.,base=None,**kw): # rientro in guardia (o nella posa base); piede = quello che resta fermo (o None con dx,dz = spostamento della radice rispetto al bacino)
    if piede: a,b=piedi_di(P,piede),piedi_di(G0 if base is None else base,piede); x,z=(a-b)[:2]+np.array([dx,dz])
    else: x,z=P['H'][0][[0,2]]+np.array([dx,dz])
    Q=muovi(G0 if base is None else base,x,z); Q['r']=np.array([x,z],float); return rientro(P,Q,n,passi,v0,**kw),Q
def eventi_colpo(c,colpi,libera,**k): v,_=lama_v(c); return dict(colpi=[[a,b,int(a+np.argmax(v[a:b+1]))] for a,b in colpi],libera=libera,**k)
def pari(P,x,z,yaw=None): p=P['H'][0]; return (p[0]+x,p[2]+z,None if yaw is None else rad(yaw))
def punta(c,verso,w,mx=62): # il polso porta la lama nella direzione data (affondi)
    ap=c.get('app'); c=arr(c); R=pieno(c['R'],c['C']); X=diretta(R,c['H'],Pd); v=np.array([u(np.subtract(*spada(R[t],X[t])[::-1])) for t in range(len(R))]); q=rv(tras(v,np.broadcast_to(np.array(verso,float),v.shape))); n=np.linalg.norm(q,axis=1,keepdims=True); q=q*np.minimum(1,rad(mx)/np.maximum(n,1e-9)); w=np.broadcast_to(np.asarray(w,float),(len(q),)); k=KC['RightHand']; print('  punta: polso max',np.degrees((n[:,0]*w)).max().round(0)); c['R'][:,k]=rm(gau(q,.8)*w[:,None])@c['R'][:,k]
    if ap: c['app']=ap
    return c
def alza_(c,q,a,b): c=copia({k:v for k,v in c.items() if isinstance(v,np.ndarray)}); c['H'][:,1]+=q*ss(a,b,np.arange(len(c['H']))); return c # bacino piu' alto da a in poi
def combo():
    # 1: diagonale dall'alto verso la sua sinistra, passo avanti
    n=14; a=colpo('Weapon_Combo_1',[(0,0),(3,6.5),(5.5,13),(7,17.2),(9.6,24),(11.4,28),(n,32)],dict(Left=[(0,1),(18,40)],Right=[(0,10)]),G0,6,dopo=lambda c:extra(c,-.2,0,1,7)); b,Q=recupera(posa(a),'Left',17,dict(Left=[],Right=[(0,9,.02,8)]),velocita(a)); c,_=lama_su(attacca(a,b)); r=finisci('combo1',c,Q=Q,ev=eventi_colpo(c,[(7,11)],n,passo=[7])); PA=posa(c,n); o1=PA['H'][0][[0,2]]-r[n,:2]
    # 2: rovescio orizzontale da sinistra a destra, il piede sinistro arriva avanti
    n=11; a=colpo('Weapon_Combo_1',[(0,32),(2.5,35.5),(4.5,39.5),(6.3,43.2),(8,46),(n,47.5)],dict(Left=[(32,39),(46,48)],Right=[(40,48)]),PA,3,anc=dict(Left={-1:pari(PA,.18,.84,8)}),piatti=dict(Left={1:1.}),passi=dict(Left=[(3,8,.05,6)]),dopo=lambda c:alza_(c,.10,3,10)); b,Q=recupera(posa(a),'Left',18,dict(Left=[],Right=[(2,11,.05,14)]),velocita(a)); c,_=lama_su(attacca(a,b)); r=finisci('combo2',c,o1,Q=Q,ev=eventi_colpo(c,[(4,8)],n,passo=[8])); PB=posa(c,n); o2=PB['H'][0][[0,2]]-r[n,:2]
    # 3: spaccata dall'alto con affondo del piede destro
    n=13; a=colpo('Triple_Combo_Attack',[(0,38.6),(3,41.6),(5,43.8),(8,49.2),(10,52.5),(n,55.5)],dict(Left=[(36,56)],Right=[(46,62)]),PB,6,piede='Left',piatti=dict(Left={0:.6}),passi=dict(Right=[(0,6,.05,12)])); b,Q=recupera(posa(a),None,21,dict(Right=[(1,10,.05,14,-.09)],Left=[(9,18,.05,12,.05)]),velocita(a),dz=.02); c,_=lama_su(attacca(a,b)); r=finisci('combo3',c,o2,Q=Q,ev=eventi_colpo(c,[(5,9)],n,passo=[7])); PC_=posa(c,n); o3=PC_['H'][0][[0,2]]-r[n,:2]
    # 4: giro in salto e fendente a terra, in ginocchio, poi si rialza
    a=colpo('Weapon_Combo_1',[(0,46),(4,50.5),(7.5,55.5),(11,62),(14,68.5),(16.2,73),(18,76),(21,79),(28,86),(35,92.5),(47,105)],dict(Left=[(53,55),(75,93),(103,105)],Right=[(40,48),(73,105)]),PC_,7,piede='Right'); b,Q=recupera(posa(a),'Right',9,dict(Left=[],Right=[]),velocita(a)); c,g=lama_su(attacca(a,b)); r=finisci('combo4',c,o3,Q=Q,sig=2.6,ev=eventi_colpo(c,[(14,18)],27,impatto=18,stacco=8,atterra=16)); print('  polso combo4',g.max().round(0))
def affondo():
    n=16; a=colpo('Thrust_Slash',[(0,0),(3,6),(6,13),(8,18),(9.8,22),(12,24.5),(n,27.5)],dict(Left=[(0,28)],Right=[(0,6),(23,62)]),G0,6,dopo=lambda c:punta(c,dire(4,2),ss(5.,9.,np.arange(len(c['R']))))); b,Q=recupera(posa(a),None,22,dict(Right=[(1,11,.05,14,-.12)],Left=[(10,19,.05,12,.05)]),velocita(a),dz=-.08); c,_=lama_su(attacca(a,b)); finisci('affondo',c,Q=Q,ev=eventi_colpo(c,[(8,12)],n,passo=[10]))
def colpo_caricato():
    a=colpo('Charged_Slash',[(0,0),(7,12),(13,21),(19,26.5),(22,30),(24,32.6),(27,37),(31,42),(38,50),(46,61)],dict(Left=[(0,66)],Right=[(0,66)]),G0,7,ky=.8,far=(170,179),lim=70); b,Q=recupera(posa(a),'Left',9,None,velocita(a)); c,_=lama_su(attacca(a,b)); finisci('colpo_caricato',c,Q=Q,ev=eventi_colpo(c,[(23,28)],34,carica=[13,19],rilascio=20))
def montante():
    a=colpo('Charged_Upward_Slash',[(0,0),(6,11),(10,18),(13,25),(16.5,33),(19,38),(22,42),(26,48),(34,59),(44,72),(51,84)],dict(Left=[(0,95)],Right=[(0,18),(37,52),(74,95)]),G0,6,kp=.85,ky=.85,lim=80,far=(120,170),piatti=dict(Left={0:.7}),wg=lambda t:.45+.55*ss(17,12,t)+.55*ss(24,36,t)); b,Q=recupera(posa(a),'Left',9,None,velocita(a)); c,_=lama_su(doma(doma(attacca(a,b),4.5,16,['Neck','Head']),11.,8,['LeftArm','LeftForeArm','LeftHand'])); finisci('montante',c,Q=Q,ev=eventi_colpo(c,[(13,19)],25,carica=[8,10],passo=[19]))
def giudizio():
    a=colpo('Sword_Judgment',[(0,0),(6,9),(11,16.5),(14,20),(19,26),(22,30),(25,34.5),(29,38),(40,52),(52,66),(66,84)],dict(Left=[(0,17),(36,66),(77,130)],Right=[(0,18),(35,82)]),G0,8,kp=.85,ky=.85,lim=78,far=(110,160),wg=lambda t:.35+.6*ss(12,0,t)+.65*ss(31,42,t)); b,Q=recupera(posa(a),'Left',16,dict(Right=[(1,11,.05,12)],Left=[]),velocita(a)); c,g=lama_su(doma(attacca(a,b),5.,12,['Neck','Head'])); finisci('giudizio',c,Q=Q,ev=eventi_colpo(c,[(18,26)],46,stacco=13,atterra=25,impatto=26)); print('  polso giudizio',g.max().round(0))
def parata():
    a=colpo('Sword_Parry_Backward',[(0,2),(2.5,7),(4.5,11),(8,15),(13,20),(20,30),(24,38)],dict(Left=[(0,40)],Right=[(0,40)]),G0,4,fine=G0,nf=9,kp=.7,ky=.8); c,_=lama_su(a); finisci('parata',c,Q=guardia_a(0,0),ev=dict(parata=[1,8],contatto=4,libera=12))
def para(): d=para_(); salva('para',d,None,True,0.,{},d['app'])
def estrae():
    a=colpo('t_estrae',[(0,44),(5,60),(8,69),(11,74.5),(14,79),(18,86),(23,102),(27,110),(32,120),(38,132)],dict(Left=[(0,117),(124,149)],Right=[(0,64),(72,101),(108,149)]),F0,5,fine=G0,nf=14,dx=None,sch=0,ky=.7); T=len(a['R']); w=ss(5,8,np.arange(T)); a=dict(mano(a,dx=SPADA,sx=RILA,w=w),app=a['app']); c,_=lama_su(a); finisci('estrae',c,o1=None,ev=dict(impugna=8,sguaina=10,libera=26))
MA=dict(combo=combo,affondo=affondo,colpo_caricato=colpo_caricato,montante=montante,giudizio=giudizio,parata=parata,para=para,estrae=estrae)
if __name__=='__main__':
    nn=sys.argv[1:] or list(MA)
    for n in nn:
        try:
            MA[n]()
            for k in(['combo1','combo2','combo3','combo4'] if n=='combo' else [n]): c,r,d=apriF(k); print(scrivi(controlla(k)),'|',str(d['eventi']),'| radice fine',r[-1].round(2).tolist(),flush=True)
        except Exception as e: import traceback; print(n,'ERRORE',traceback.format_exc()[-900:])
