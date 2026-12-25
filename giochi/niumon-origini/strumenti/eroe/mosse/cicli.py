# cicli: periodo migliore, chiusura senza scatto, velocita' dal piede in appoggio
from braccia import *
PESI=np.array([2,1,1,2,.7,1,.5,1.2,1.2,.6,.5,1.2,1.2,.6,2,2,1.5,.7,2,2,1.5,.7])
def dist_pose(c,i,j,xz=False): # distanza tra pose (gradi pesati) e tra velocita'
    L=loc(c['R']); a=np.degrees(np.linalg.norm(rv(np.swapaxes(L[i],-1,-2)@L[j]),axis=-1)); return np.sqrt((PESI*a*a).sum()/PESI.sum())+100*abs(c['H'][i,1]-c['H'][j,1])
def periodo(c,lmin,lmax): # coppia (a,b) con posa e velocita' piu' simili
    T=len(c['R']); L=loc(c['R']); best=[]
    V=np.zeros((T,NB,3)); V[:-1]=rv(np.swapaxes(L[:-1],-1,-2)@L[1:]); V[-1]=V[-2]
    for n in range(lmin,min(lmax,T-1)+1):
        for a in range(0,T-n): b=a+n; dv=np.degrees(np.linalg.norm(V[a]-V[min(b,T-2)],axis=1)); best.append((dist_pose(c,a,b)+1.5*np.sqrt((PESI*dv*dv).sum()/PESI.sum()),a,b))
    return sorted(best)[:5]
def chiudi(c,a,b,xz=True): # usa a..b con b == a del giro dopo: residuo sparso in modo uniforme; ritorna b-a fotogrammi
    n=b-a; L=loc(c['R'])[a:b+1]; k=np.arange(n+1)/n; d=rv(np.swapaxes(L[-1],-1,-2)@L[0]); L=L@rm(k[:,None,None]*d[None]); H=c['H'][a:b+1].copy(); dh=H[0]-H[-1]; 
    if not xz: dh=np.array([0,dh[1],0])
    H=H+k[:,None]*dh; C=c['C'][a:b+1]; C=C+k[:,None,None]*(C[0]-C[-1]); return dict(R=glo(L)[:-1],H=H[:-1],C=C[:-1])
def ricampiona(c,m,sig=0.,fase=0.): # ciclo periodico su m fotogrammi, con fase iniziale
    T=len(c['R']); z=3; idx=np.arange(-z*2,T+z*2)%T; d=dict(R=c['R'][idx],H=c['H'][idx],C=c['C'][idx]); t=np.arange(m)*T/m+fase*T; t=t%T; o=campiona(d,t+2*z); return liscia(o,sig,per=True) if sig>0 else o
def vel_appoggio(c,fps,h=.018): # velocita' del terreno: mediana dell'arretramento dell'avampiede basso (ciclo sul posto)
    X=fk(c['R'],c['H']); r=[]
    for s in LATI:
        t,a=punti(s,c['R'],X); y=a[:,1]; dz=-np.gradient(np.concatenate([a[-3:,2],a[:,2],a[:3,2]]))[3:-3]*fps; m=y<y.min()+h; r.append((np.median(dz[m]),m.sum(),round(y.min(),3),dz[m].round(2)))
    return r
if __name__=='__main__':
    for q in sys.argv[1:]:
        k,l0,l1=q.split(':'); c=prendi(k); T=len(c['R']); f2f=np.mean([dist_pose(c,i,i+1) for i in range(T-1)]); print(k,T,'tra fotogrammi vicini',f2f.round(1),'0-ultimo',dist_pose(c,0,T-1).round(1)); p=periodo(c,int(l0),int(l1)); print('  ',[(round(x[0],1),x[1],x[2]) for x in p]); a,b=p[0][1:]; d=chiudi(c,a,b)
        for s,v in zip(LATI,vel_appoggio(d,30)): print('   vel',s,round(v[0],2),'fot',v[1],'y min',v[2],v[3].tolist())
