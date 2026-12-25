# pesi nuovi del corpo (maniche, spalle, busto, gambe), disegnati a zone e sfumati lungo la stoffa: niente ossa sbagliate, niente tagli bruschi.
# In piu': giunture di mezzo (spalla, gomito, anca, ginocchio), girate a meta' strada, che tengono il volume quando l'arto si piega.
# legge gioco_unito.npz e gioco_pesi2.npz (mani, testa, ombre), scrive gioco_pesi4.npz
import sys,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); import numpy as np, robust_laplacian; from scheletro import *; from scipy.sparse import diags; from scipy.sparse.linalg import splu; from scipy.spatial import cKDTree
B='/tmp/claude-0/s/894799763055/scratchpad/eroe/'
MEZZE=[(s+n+'Mezzo',s+p,s+n) for n,p in(('Arm','Shoulder'),('ForeArm','Arm'),('UpLeg',''),('Leg','UpLeg')) for s in('Left','Right')]; MEZZE=[(a,'Hips' if a.endswith('UpLegMezzo') else b,c) for a,b,c in MEZZE]   # nome, osso prima, osso dopo
EX=['LeftArmTwist','RightArmTwist','LeftForeArmTwist','RightForeArmTwist','CapF','CapS','CapD','CapR','CapT','Cappuccio','CordS','CordD']; TUTTE4=OSSA+EX+[m[0] for m in MEZZE]; KT={n:i for i,n in enumerate(TUTTE4)}
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def tenda(x,d=.18): # da 0..1 a tre pesi (prima, mezzo, dopo), con i vertici smussati
    k=np.linspace(-d,d,9); f=lambda y:(np.maximum(0,1-2*y),1-np.abs(2*y-1),np.maximum(0,2*y-1)); R=[np.zeros_like(x) for _ in range(3)]
    dd=np.minimum(np.minimum(x,1-x)*.999,d)/d   # vicino agli estremi non si sfuma: 0 resta 0 e 1 resta 1
    for q in k:
        for a,b in zip(R,f(np.clip(x+q*dd,0,1))): a+=b/len(k)
    return R
def pesi(PAR=None,stampa=True):
    p_=dict(lA=.036,lA2=.030,lG=.040,lK=.030,lE=.026,lC=.020,lT=.022,alto=.5,cs=(.10,.80),cd=(.02,.17),ot=.55,ox=.10,om=.75,o1=.01,o2=.20,oc=.055,oa=.08,oz=.05,of=.05); p_.update(PAR or {}); t0=time.time()
    g=np.load(B+'gioco_unito.npz'); h=np.load(B+'gioco_pesi2.npz'); Pd=np.load(B+'riposo_gioco.npy',allow_pickle=True).item(); P=g['P'].astype(float); Z=g['Z']; na=int(g['na']); I0=g['L0'][:int(g['nt'][0])]; w=h['w']; ns=w.max()+1
    # il corpo saldato
    u_,inv=np.unique(w[:na],return_inverse=True); n=len(u_); rap=np.zeros(n,int); rap[inv[::-1]]=np.arange(na)[::-1]; X=P[rap]; F=inv[I0]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,2]!=F[:,0])]; L,M=robust_laplacian.mesh_laplacian(X,F); zona=np.zeros((n,9),bool); zona[inv,Z[:na]]=True
    fat={}
    def sfuma(a,l): # diffusione lungo la superficie, due passate
        if l not in fat: fat[l]=splu((M+l*l/2*L).tocsc())
        a=np.asarray(a,float); a=a if a.ndim>1 else a[:,None]
        for _ in range(2): a=fat[l].solve(M@a)
        return np.clip(a,0,1) if a.shape[1]>1 else np.clip(a[:,0],0,1)
    netto=lambda a,c=.03:np.clip((a-c)/(1-2*c),0,1)
    x,y,z=X.T; W=np.zeros((n,len(TUTTE4))); cap=np.zeros(n,bool); cap[inv]=h['cap'][:na]
    # --- braccia: manica o busto
    ASC={'Left':(1,[(-.10,1.252,.160),(-.08,1.224,.155),(-.06,1.200,.157),(-.04,1.180,.162),(-.02,1.168,.167),(0,1.204,.165),(.02,1.232,.167),(.04,1.300,.178)]),'Right':(-1,[(-.10,1.256,.154),(-.08,1.220,.146),(-.06,1.188,.153),(-.04,1.172,.160),(-.02,1.164,.165),(0,1.204,.161),(.02,1.236,.162),(.04,1.284,.18)])}
    A={};E={};C={}
    for s,(sg,t) in ASC.items():
        t=np.array(t); xa=x*sg; yc=np.interp(z,t[:,0],t[:,1]); xc=np.interp(z,t[:,0],t[:,2]); J=np.array(Pd[s+'Arm']); xj=J[0]*sg
        ta=np.where(y<yc,xc+.316*(yc-y),np.where(y<J[1],xc+(xj-xc)*np.clip((y-yc)/np.maximum(J[1]-yc,1e-3),0,1),xj+p_['alto']*(y-J[1]))); e=(xa>ta)&(y<1.45)&~cap
        # la zona sotto l'ascella sfuma un po' piu' lunga di quella sopra
        a1,a2=sfuma(e,p_['lA']),sfuma(e,p_['lA2']); k=ss(J[1]-.06,J[1]+.03,y); A[s]=netto(a1*(1-k)+a2*k)
        # gomito
        Fj,Hj=np.array(Pd[s+'ForeArm']),np.array(Pd[s+'Hand']); d=u(u(Fj-J)+u(Hj-Fj)); E[s]=netto(sfuma(((X-Fj)@d>0)&(A[s]>.5),p_['lE']))*(A[s]>.02)
        # clavicola: dal collo alla spalla, sfuma verso il petto e la schiena
        Sj=np.array(Pd[s+'Shoulder']); v=J-Sj; q=((X-Sj)*[1,0,0])@[1,0,0]/v[0]; q=(x-Sj[0])/v[0]; yl=Sj[1]+v[1]*np.clip(q,0,1.2); c=ss(*p_['cs'],q)*(1-ss(*p_['cd'],yl-y)); c=np.where(cap,c*.5,c); C[s]=sfuma(c,p_['lC'])
    # --- schiena: due vertebre per volta, secondo l'altezza
    Y=[np.array(Pd[k])[1] for k in('Hips','Spine','Spine1','Spine2')]; ce=[(Y[0]+Y[1])/2,(Y[1]+Y[2])/2,(Y[2]+Y[3])/2,Y[3]+.045]; T=np.zeros((n,4)); f=np.interp(y,ce,[0,1,2,3]); i=np.minimum(f.astype(int),2); fr=f-i; T[np.arange(n),i]=1-fr; T[np.arange(n),i+1]=fr; T=sfuma(T,p_['lT']); T/=T.sum(1,keepdims=True)
    # --- gambe: destra e sinistra non si toccano mai
    G={};KN={}
    for s,sg in(('Left',1),('Right',-1)):
        J=np.array(Pd[s+'UpLeg']); xa=x*sg; die=ss(.03,-.03,z); ta=(.775+.10*np.clip(xa/.15,0,1))*(1-die)+(.795+.055*np.clip(xa/.15,0,1))*die; e=(y<ta)&(xa>0)&(A['Left']<.01)&(A['Right']<.01)&(np.abs(x)<.25); G[s]=netto(sfuma(e,p_['lG']),.02); Lj=np.array(Pd[s+'Leg']); KN[s]=netto(sfuma((y<Lj[1])&(xa>0)&(np.abs(x)<.25),p_['lK']))
    # l'orlo e' una fascia sola: maglietta, bordo della felpa e calzoni che si sfiorano seguono il bacino e le due gambe in parti uguali, come una cintura: senno' piegando la gamba si staccano o la fascia fa l'onda
    mz=zona[:,3]&(y<1.1); cz=zona[:,2]; fz=zona[:,1]&(y<.96); dm=cKDTree(X[mz]).query(X)[0]; kk=np.where(mz,1.,np.where(cz,1-ss(p_['o1'],p_['oc']+(p_['o2']-p_['oc'])*(1-(1-ss(.03,p_['oa'],np.abs(x)))*(1-ss(.02,p_['oz'],np.abs(z)))),dm),np.where(fz,1-ss(.004,p_['of'],dm),0.)))*(1-ss(.0,.02,np.maximum(A['Left'],A['Right']))); sx=.5*p_['om']+(1-p_['om'])*ss(-p_['ox'],p_['ox'],x)
    for s,q in(('Left',sx),('Right',1-sx)): G[s]=G[s]*(1-kk)+kk*q*p_['ot']
    so=G['Left']+G['Right']; k=np.maximum(so,1); G={s:v/k for s,v in G.items()}
    # --- insieme: (busto) x (1-braccia) x (1-gambe)
    aa=A['Left']+A['Right']; gg=np.minimum(G['Left']+G['Right'],1); base=np.clip(1-aa,0,1)
    M_={}   # quota di ogni arto, gia' divisa in prima, mezzo, dopo
    pre=base.copy(); resto=np.ones(n)
    Pp=np.zeros((n,len(TUTTE4)))
    # busto con clavicole
    cl=C['Left']; cr=C['Right']; q=np.maximum(cl+cr,1); cl,cr=cl/q,cr/q
    for j,k in enumerate(('Hips','Spine','Spine1','Spine2')): Pp[:,KT[k]]=T[:,j]*(1-cl-cr)
    Pp[:,KT['LeftShoulder']]=cl; Pp[:,KT['RightShoulder']]=cr
    # le gambe tirano l'orlo della felpa e i calzoni
    for s in('Left','Right'):
        a,b,c=tenda(G[s]); qa=1-(b+c); R=Pp.copy(); Pp*=qa[:,None]; Pp[:,KT[s+'UpLegMezzo']]+=b; k0,k1,k2=tenda(KN[s]); Pp[:,KT[s+'UpLeg']]+=c*k0; Pp[:,KT[s+'LegMezzo']]+=c*k1; Pp[:,KT[s+'Leg']]+=c*k2
    for s in('Left','Right'):
        a,b,c=tenda(A[s]); Pp*=(1-(b+c))[:,None]; Pp[:,KT[s+'ArmMezzo']]+=b; J,Fj,Hj=[np.array(Pd[s+k]) for k in('Arm','ForeArm','Hand')]
        d=Fj-J; tt=((X-J)@d)/(d@d); f1=ss(.12,.80,tt); d=Hj-Fj; t2=((X-Fj)@d)/(d@d); f2=ss(.05,.90,t2); k0,k1,k2=tenda(E[s])
        Pp[:,KT[s+'Arm']]+=c*k0*(1-f1); Pp[:,KT[s+'ArmTwist']]+=c*k0*f1; Pp[:,KT[s+'ForeArmMezzo']]+=c*k1; Pp[:,KT[s+'ForeArm']]+=c*k2*(1-f2); Pp[:,KT[s+'ForeArmTwist']]+=c*k2*f2
    W=Pp
    # --- quello che era gia' fatto bene resta: mani e polsi, scarpe e caviglie, colletto e collo
    Wv=np.zeros((len(P),64)); np.put_along_axis(Wv,h['o'].astype(int),h['ww'].astype(float),1); Wv=Wv[rap]
    mano=[K[o] for o in OSSA if 'Hand' in o]; m=Wv[:,mano].sum(1); piede=[K[o] for o in OSSA if 'Foot' in o or 'Toe' in o]; f=Wv[:,piede].sum(1); W*=(1-m-f)[:,None]; W[:,mano]+=Wv[:,mano]; W[:,piede]+=Wv[:,piede]
    sc=zona[:,4]&(y<.12); W[sc]=0; W[sc,:64]=Wv[sc]
    br=zona[:,6]; W[br]=0; W[br,:64]=Wv[br]
    col=(zona[:,3]&(y>1.25))|(zona[:,0]&(y>1.30)); W[col]=0; W[col,:64]=Wv[col]
    # cappuccio che dondola, collo che lo muove appena
    v=ss(-.075,-.150,z)*ss(1.42,1.27,y)*.85*cap; W*=(1-v)[:,None]; W[:,KT['Cappuccio']]=v; k=.15*ss(1.42,1.50,y)*cap; W[:,KT['Neck']]+=k*W[:,KT['Spine2']]; W[:,KT['Spine2']]*=1-k
    W=np.maximum(W,0); W/=W.sum(1,keepdims=True)
    # quattro ossa per punto senza scalini: si toglie a tutti il peso della quinta, cosi' chi esce era gia' a zero
    o=np.argsort(-W,1)[:,:5]; q=np.take_along_axis(W,o,1); perso=q[:,4]/q[:,0]; q=np.maximum(q[:,:4]-q[:,4:5],0); q/=q.sum(1,keepdims=True); o=np.where(q>0,o[:,:4],0)
    O=h['o'].astype(np.uint8).copy(); WW=h['ww'].astype(np.float32).copy(); O[:na]=o[inv]; WW[:na]=q[inv]
    if stampa: print('punti con quinta osso sopra il 5%%: %d di %d, massimo %.2f'%((perso>.05).sum(),n,perso.max()),round(time.time()-t0,1),'s')
    return dict(o=O,ww=WW),dict(X=X,inv=inv,rap=rap,A=A,E=E,C=C,G=G,KN=KN,T=T,W=W,cap=cap)
if __name__=='__main__':
    q,_=pesi(); h=np.load(B+'gioco_pesi2.npz'); np.savez(B+'gioco_pesi4.npz',**{**{k:h[k] for k in h.files},**q}); print('scritto gioco_pesi4.npz')
