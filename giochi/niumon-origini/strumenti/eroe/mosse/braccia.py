# braccia fuori dalla felpa: distanza con segno misurata sulla pelle vera in posa (avambraccio, gomito, mano contro busto, cosce, testa)
from piedi import *; from rig import _pelle
ASSE={s:terna(Pd,s)[:,1]*(1 if s=='Left' else -1) for s in LATI}; FAL=rad(np.array([[22,30,35]]+[[78,95,52]]*4))
def pieno(R,C): # [T,22]->[T,52] con le dita chiuse secondo i ricci
    T=len(R); O=np.empty((T,52,3,3)); O[:,IC]=R
    for k,s in enumerate(LATI):
        for j,d in enumerate(DITA):
            a=0
            for i in(1,2,3): a=a+FAL[j,i-1]*C[:,k,j]; O[:,K[f'{s}Hand{d}{i}']]=R[:,KC[s+'Hand']]@rm(ASSE[s]*a[:,None])
    return O
def _insiemi(): # punti veri di gomito, avambraccio, mano; busto e cosce come superfici a raggio r(altezza, angolo) misurate sulla pelle
    d=dati(); P=d['P'].astype(float); Z=d['Z']; o,w=d['o'],d['w'].astype(float); so=lambda nomi:(w*np.isin(o,[KT[n] for n in nomi])).sum(1); G={'sub':{}}
    def sfoltisci(m,passo): i=np.flatnonzero(m); return i[np.unique((P[i]/passo).round(),axis=0,return_index=True)[1]]
    for s in LATI:
        A,F=Pd[s+'Arm'],Pd[s+'ForeArm']; t=((P-A)@(F-A))/((F-A)@(F-A)); g=1 if s=='Left' else -1; m=(so([s+'ForeArm',s+'ForeArmTwist',s+'Hand']+[f'{s}Hand{d_}{i}' for d_ in DITA for i in(1,2,3)])>.45)|((so([s+'Arm',s+'ArmTwist',s+'ForeArm'])>.85)&(t>.9)); m&=(P[:,0]*g>.15); i=sfoltisci(m,.02); G['sub'][s]=(P[i],d['N'][i].astype(float),o[i],w[i])
    def raggi(q,c,y0,y1,ny,na): # q: punti (assiali y), c: centro(y) -> tabella ny x na, inviluppo esterno
        cx,cz=c(q[:,1]); r=np.hypot(q[:,0]-cx,q[:,2]-cz); an=np.arctan2(q[:,2]-cz,q[:,0]-cx); iy=((q[:,1]-y0)/(y1-y0)*(ny-1)).round().astype(int); ia=((an+np.pi)/(2*np.pi)*na).astype(int)%na; ok=(iy>=0)&(iy<ny); T=np.full((ny,na),np.nan)
        for y,a_,v in zip(iy[ok],ia[ok],r[ok]): T[y,a_]=v if np.isnan(T[y,a_]) else max(T[y,a_],v)
        for y in range(ny):
            g=np.flatnonzero(~np.isnan(T[y])); 
            if len(g)>3: T[y]=np.interp(np.arange(na),np.concatenate([g-na,g,g+na]),np.tile(T[y,g],3))
        for a_ in range(na): g=np.flatnonzero(~np.isnan(T[:,a_])); T[:,a_]=np.interp(np.arange(ny),g,T[g,a_])
        return gf1(gf1(T,.6,axis=0,mode='nearest'),.7,axis=1,mode='wrap')
    G['ax']=lambda y:(np.full(np.shape(y),.003),np.interp(y,[.93,1.06,1.19,1.32,1.40],[.0085,-.0016,-.016,-.0313,-.04])); m=(so(['Hips','Spine','Spine1','Spine2'])>.55)&(Z==1)&(np.abs(P[:,0])<.20); G['by']=(.80,1.38); G['busto']=raggi(P[m],G['ax'],*G['by'],30,48); G['coscia']={}
    for s in LATI:
        g=1 if s=='Left' else -1; xx=[.0916,.074] if s=='Left' else [-.0849,-.0744]; G['coscia'][s]=dict(ax=(lambda xx:lambda y:(np.interp(y,[.5,.86],xx),np.full(np.shape(y),.008)))(xx)); m=(so([s+'UpLeg',s+'Leg'])>.55)&(Z==2)&(P[:,1]>.46)&(P[:,1]<.86); G['coscia'][s]['t']=raggi(P[m],G['coscia'][s]['ax'],.48,.84,19,36)
    return G
INS=_insiemi(); _FA=[Pd[o][1] for o in('Hips','Spine','Spine1','Spine2')]
def _sk(k,M): P,N,o,w=INS['sub'][k]; p=np.empty((len(P),3),np.float32); n=np.empty_like(p); _pelle(P,N,o,w,M,p,n); return p.astype(float)
def _tab(T,y0,y1,q,ax): # distanza radiale dalla superficie, direzione di uscita locale
    ny,na=T.shape; cx,cz=ax(q[...,1]); dx,dz=q[...,0]-cx,q[...,2]-cz; r=np.hypot(dx,dz)+1e-9; f=np.clip((q[...,1]-y0)/(y1-y0),0,1)*(ny-1); i=np.minimum(f.astype(int),ny-2); fy=f-i; a=(np.arctan2(dz,dx)+np.pi)/(2*np.pi)*na-.5; j=np.floor(a).astype(int); fa=a-j; j0,j1=j%na,(j+1)%na; R_=(T[i,j0]*(1-fa)+T[i,j1]*fa)*(1-fy)+(T[i+1,j0]*(1-fa)+T[i+1,j1]*fa)*fy; return r-R_,np.stack([dx/r,0*r,dz/r],-1)
def distanze(c,fr=None,testa=True,passo=1): # per fotogramma e lato: distanza minima con segno (negativa = dentro), punto, direzione di uscita, tipo (0 busto, 1 coscia, 2 testa)
    R=pieno(c['R'],c['C']); X=diretta(R,c['H'],Pd); T=len(R); D=np.full((T,2),9.); Q=np.zeros((T,2,3)); N=np.zeros((T,2,3)); TI=np.zeros((T,2),int); bs=[K[o] for o in('Hips','Spine','Spine1','Spine2')]; lim=[-9,(_FA[0]+_FA[1])/2+.03,(_FA[1]+_FA[2])/2,(_FA[2]+_FA[3])/2,9]
    for t in range(0,T,passo):
        M=matrici(R[t],X[t])
        for k,s in enumerate(LATI):
            p=_sk(s,M); best=[]
            q=[(p-X[t,b])@R[t,b]+Pd[o] for b,o in zip(bs,('Hips','Spine','Spine1','Spine2'))]; w=np.stack([np.clip((q[i][:,1]-lim[i])/.06+.5,0,1)*np.clip((lim[i+1]-q[i][:,1])/.06+.5,0,1)+1e-6 for i in range(4)],1); ws=w.sum(1,keepdims=True); w=w/ws; ql=sum(w[:,i:i+1]*q[i] for i in range(4)); d,f=_tab(INS['busto'],*INS['by'],ql,INS['ax']); val=(ql[:,1]>.80)&(ql[:,1]<1.33); d=np.where(val,d,9.); ib=w.argmax(1); fw=np.einsum('nij,nj->ni',R[t][np.array(bs)][ib],f); best.append((d,fw,0))
            for z in LATI: b=K[z+'UpLeg']; ql=(p-X[t,b])@R[t,b]+Pd[z+'UpLeg']; e=INS['coscia'][z]; d,f=_tab(e['t'],.48,.84,ql,e['ax']); val=(ql[:,1]>.50)&(ql[:,1]<.80); best.append((np.where(val,d,9.),f@R[t,b].T,1))
            if testa: b=K['Head']; ql=(p-X[t,b])@R[t,b]-np.array([0,.105,.012]); e=ql/np.array([.100,.145,.115]); n=np.linalg.norm(e,axis=1)+1e-9; best.append(((n-1)*np.linalg.norm(ql,axis=1)/n,u(ql)@R[t,b].T,2))
            dd=np.stack([x[0] for x in best]); z=dd.argmin(0); d=dd.min(0); j=np.argsort(d)[:14]; w_=np.exp(-(d[j]-d[j[0]])/.006); D[t,k]=d[j[0]]; Q[t,k]=(p[j]*w_[:,None]).sum(0)/w_.sum(); FF=np.stack([best[z[i]][1][i] for i in j]); N[t,k]=u((FF*w_[:,None]).sum(0)); TI[t,k]=best[z[j[0]]][2]
    return D,Q,N,TI
def apri(c,marg=.004,giri=10,sig=1.6,mx=32,per=False,w=1.,quiet=True,testa=True): # ruota il braccio intero attorno alla spalla quanto basta per uscire da busto, cosce, testa
    c=copia({k:v for k,v in c.items() if isinstance(v,np.ndarray)}); R0=c['R'].copy(); T=len(R0); V=np.zeros((T,2,3)); st=[]; w=np.broadcast_to(np.asarray(w,float),(T,)); best=None
    for g in range(giri+1):
        D,Q,N,TI=distanze(c,testa=testa); pen=np.maximum(0,marg-D)*w[:,None]; st.append((D.min(0)*1000).round(0).tolist()); val=(pen**2).sum()
        if best is None or val<best[0]: best=(val,c['R'].copy(),V.copy())
        if g==giri or pen.max()<.0015: break
        X=fk(c['R'],c['H'])
        for k,s in enumerate(LATI):
            S=X[:,KC[s+'Arm']]; q=Q[:,k]; f=N[:,k]
            if T>4: ww=gau(np.maximum(pen[:,k],1e-5),2.,per); f=u(gau(f*np.maximum(pen[:,k],1e-5)[:,None],2.,per)/ww[:,None])
            r=q-S; a=np.cross(r,f); l=np.linalg.norm(a,axis=1); co_=np.clip((f*N[:,k]).sum(1),.55,1); ang=np.minimum(pen[:,k]/co_/np.maximum(l,.10),rad(12)); dv=a/np.maximum(l,1e-6)[:,None]*ang[:,None]; dv=np.where((l>.03)[:,None],dv,0)
            amp=gau(dv,sig,per); pk=np.linalg.norm(dv,axis=1).max(); q_=np.linalg.norm(amp,axis=1).max(); amp*=min(1.7,pk/max(q_,1e-6)) if pk>0 else 0; v=rv(rm(amp)@rm(V[:,k])); n=np.linalg.norm(v,axis=1); v*=np.minimum(1,rad(mx)/np.maximum(n,1e-6))[:,None]; V[:,k]=v
        for k,s in enumerate(LATI):
            W=rm(V[:,k])
            for o in('Arm','ForeArm','Hand'): c['R'][:,KC[s+o]]=W@R0[:,KC[s+o]]
    c['R']=best[1]; V=best[2]
    if not quiet: print('  braccia: dist min mm per giro',st,'gradi max',np.degrees(np.linalg.norm(V,axis=2)).max(0).round(1),'medi',np.degrees(np.linalg.norm(V,axis=2)).mean(0).round(1))
    return c
if __name__=='__main__':
    import time; print('busto cm',(100*INS['busto'][::6,::6]).round(0).astype(int).tolist()); print('coscia S cm',(100*INS['coscia']['Left']['t'][::6,::6]).round(0).astype(int).tolist()); z=dict(R=np.broadcast_to(np.eye(3),(1,NB,3,3)).copy(),H=Pd['Hips'][None].copy(),C=np.zeros((1,2,5))); print('riposo',(1000*distanze(z)[0]).round(1))
    for k in sys.argv[1:]: t=time.time(); c=prendi(k); print(k); apri(c,quiet=False); print('  s',round(time.time()-t,2))
