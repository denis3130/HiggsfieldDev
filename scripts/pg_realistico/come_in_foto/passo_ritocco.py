# Ritocco dei jeans gia' caduti: passo_ritocco.py entrata.pkl uscita.pkl [json]
# 1) la gamba dietro si era schiacciata di lato (57 mm vista di fronte su un orlo di 575 mm di giro): la sezione torna un'ellisse, a giro di stoffa quasi uguale
# 2) sul cavallo la stoffa in piu' faceva una piega a uncino: la superficie si distende in un raggio di 7-8 cm, sfumando
import sys; AR_=sys.argv[:]; sys.argv=['x']
from passo_sim import *
from scipy.sparse import coo_matrix
GI=dict(FIG)['giro']
def vista(ang=6.): a=np.radians(ang); return np.array([np.cos(a),0,-np.sin(a)]),np.array([np.sin(a),0,np.cos(a)])
def una_gamba(rip,F,gamba='R',sotto=-900.):
    """i vertici di una gamba sola sotto il cavallo: pezzi collegati, non il segno di x (da ferma le due gambe si toccano)"""
    from scipy.sparse.csgraph import connected_components as cc
    f=F[(rip[F][:,:,1]<sotto).all(1)]; n=len(rip); e=np.concatenate([f[:,[0,1]],f[:,[1,2]]]); _,l=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)),directed=False); q,c=np.unique(l[np.unique(f)],return_counts=True); g=q[np.argsort(-c)[:2]]; g=sorted(g,key=lambda v:rip[l==v,0].mean()); print('gambe: vertici',[int((l==v).sum()) for v in g]); return l==(g[0] if PA.SX[gamba]<0 else g[1])
def apri_orlo(X,rip,F,mezza=58.,da=-1215.,gamba='R',passo=14.,na=72,cx=None,fondo=None,giri=14):
    """la gamba dietro si era schiacciata di lato: a ogni quota la sezione diventa un'ellisse. I punti scorrono lungo il giro conservando le distanze (meta' davanti-sinistra e meta' davanti-destra separate), cosi' la stoffa non si stira. X nel corpo (mm)"""
    from scipy.ndimage import gaussian_filter as G2, map_coordinates as mc2
    r,d=vista(); k=np.flatnonzero(una_gamba(rip,F,gamba)&(rip[:,1]<da)); P=PA.al_mondo(X[k],GI); x,z=P@r,P@d; h=da-rip[k,1]; ns=int(np.ceil(h.max()/passo)); i=(h/passo).astype(int).clip(0,ns-1); hc=(np.arange(ns)+.5)*passo; ls=lambda v:np.convolve(np.pad(v,3,mode='edge'),np.ones(7)/7,'valid'); q=lambda f,v:ls(np.array([f(v[i==a]) for a in range(ns)])); mi=lambda v:(np.percentile(v,1)+np.percentile(v,99))/2; me=lambda v:(np.percentile(v,99)-np.percentile(v,1))/2
    X0,Z0,Bz,Ax=q(mi,x),q(mi,z),q(me,z),q(me,x); I=lambda A:np.interp(h,hc,A); dx,dz=x-I(X0),z-I(Z0); th=np.arctan2(dx,dz); ro=np.hypot(dx,dz); g=-np.pi+(np.arange(na)+.5)*2*np.pi/na; j=((th+np.pi)/(2*np.pi)*na).astype(int).clip(0,na-1)
    so=np.zeros((ns,na)); nn=so.copy(); np.add.at(so,(i,j),ro); np.add.at(nn,(i,j),1); m='nearest','wrap'; R_=G2(so,(.9,.9),mode=m)/np.maximum(G2(nn,(.9,.9),mode=m),1e-6); w=ss(.06,.80,hc/h.max()); a_=Ax*(1-w)+mezza*w; b_=Bz if fondo is None else Bz*(1-w)+fondo*w; T=1/np.sqrt((np.sin(g)[None]/a_[:,None])**2+(np.cos(g)[None]/b_[:,None])**2)
    fi=np.linspace(0,np.pi,181); th2=th.copy(); M=np.zeros((ns,na))                                     # M: angolo nuovo per quota e angolo vecchio
    for a in range(ns):
        for s_ in (-1,1):
            lu=lambda C:(lambda c:np.r_[0,np.cumsum(np.hypot(np.diff(c*np.sin(fi)),np.diff(c*np.cos(fi))))])(np.interp(s_*fi,np.r_[g-2*np.pi,g,g+2*np.pi],np.r_[C[a],C[a],C[a]])); A,B_=lu(R_),lu(T); n_=np.interp(A/A[-1],B_/B_[-1],fi); u=(np.sign(g)==s_); M[a,u]=s_*np.interp(np.abs(g[u]),fi,n_)
    giro_=lambda A,t:mc2(np.concatenate([A[:,-3:],A,A[:,:3]],1),[h/passo-.5,((t+np.pi)%(2*np.pi))/(2*np.pi)*na-.5+3],order=1,mode='nearest'); D_=G2(M-g[None],(1.,.8),mode=m); th2=th+giro_(D_,th); f=giro_(T,th2)/giro_(R_,th); r2=ro*f; W=np.interp(h,hc,w); cn=I(X0) if cx is None else I(X0)*(1-W)+cx*W; x2=cn+r2*np.sin(th2); z2=I(Z0)+r2*np.cos(th2); x2,z2=x*(1-W)+x2*W,z*(1-W)+z2*W
    print('orlo aperto: mezza larghezza per quota prima',Ax.round()[::3],'dopo',a_.round()[::3],'mezza profondita',Bz.round()[::3],'centro',X0.round()[::3],'spostamento',np.percentile(np.hypot(x2-x,z2-z),[50,95,100]).round(1))
    P=P+(x2-x)[:,None]*r+(z2-z)[:,None]*d; X=X.copy(); X[k]=PA.al_corpo(P,GI)
    if giri:                                                                # una lisciata leggera: le pieghette strizzate diventerebbero spuntoni
        n=len(X); e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]]); A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)).tocsr(); A.data[:]=1; gr=np.maximum(np.asarray(A.sum(1)).ravel(),1)[:,None]; wt=np.zeros((n,1)); wt[k,0]=.5*W
        for _ in range(giri): X=X+wt*((A@X)/gr-X)
    return X
def distendi(X,F,centro,raggio,giri=70,passo=.5):
    """X nel corpo (mm); centro nel mondo"""
    n=len(X); e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]]); A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)).tocsr(); A.data[:]=1; g=np.maximum(np.asarray(A.sum(1)).ravel(),1)[:,None]; P=PA.al_mondo(X,GI); dd=np.linalg.norm(P-np.asarray(centro,float),axis=1); w=ss(raggio,raggio*.45,dd)[:,None]*passo; Y=X.copy()
    for _ in range(giri): Y=Y+w*((A@Y)/g-Y)
    print('cavallo disteso: vertici',int((w>.02).sum()),'spostamento mm',np.percentile(np.linalg.norm(Y-X,axis=1)[w[:,0]>.05],[50,95,100]).round(1)); return Y
def sullo_schermo(J,ang=6.):
    """pixel della figura 1400x2100 alta 2050 mm"""
    r,d=vista(ang); D=math.hypot(5400,360); ca,sa=5400/D,360/D; v=J[:,1]+330; z=5400-J@d; p=z*ca-v*sa; return 700+(J@r)/p*D/2050*2100,1050-(v*ca+z*sa)/p*D/2050*2100
if __name__=='__main__':
    c=dict(FIG); k=json.loads(AR_[3]) if len(AR_)>3 and AR_[3] else {}; R=pickle.load(open(AR_[1],'rb')); 
    X,F1,C1,rip=R['X'],R['F1'],R['C1'],R['rip']; ST=None
    X=apri_orlo(X,rip,F1,k.get('mezza',58.),cx=k.get('centro'))
    if k.get('ferma',0.)>0:                                                # la stoffa ritrova le sue misure e si riassesta, senza il tempo di schiacciarsi di nuovo
        MAG['spalla'],MAG['spalla_d']=tuple(c['spalla']),tuple(c['spalla_d']); MAG['bracci']=dict(L=(-7.,0.),R=(-11.,4.)); MAG['giro']=c['giro']; MAG['alto']=-86.; Vm,Fm,Fi,Um=maglione(); stringi_polsi(Vm,Fm,Um); V,F,C,D,resto=prepara(c['giro'],None,k.get('corto',dict(L=-.03,R=.085))); X,F1,C1,rip,ST=simula(V,F,C,D,livelli=2,da=X,ferma=k.get('ferma',.12),spess=.0030,B=k.get('B',5e-5),itp=k.get('itp',2),mu=k.get('mu',.45)); R.update(F1=F1,C1=C1,rip=rip)
    J=PA.al_mondo(X,GI); x,y=sullo_schermo(J); r,d=vista(); m=(np.hypot(x-k.get('cx',703),y-k.get('cy',1172))<14); z=J@d; ce=np.median(J[m&(z>np.percentile(z[m],70))],0); print('centro del cavallo',ce.round(),'quanti',int(m.sum())); R['cavallo']=ce; X=distendi(X,F1,ce-np.array(d)*k.get('indietro',12.),k.get('raggio',82.),k.get('giri',80)); R.update(X=X); pickle.dump(R,open(AR_[2],'wb')); print('fatto')
