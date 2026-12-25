# zona di ogni punto del corpo: 0 pelle 1 felpa 2 pantaloni 3 maglietta 4 scarpe 5 benda 6 bracciale
import sys,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from glb import *; from vedi import *; from scipy.sparse import coo_matrix,diags; from scipy.spatial import cKDTree
def grafo(P,I,pp=50000):
    W=np.unique(np.round(P*pp).astype(np.int64),axis=0,return_inverse=True)[1].reshape(-1); J=W[I]; ns=W.max()+1; e=np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]); e=e[e[:,0]!=e[:,1]]; e=np.unique(np.sort(e,1),axis=0); return W,ns,e
def lisciatore(e,ns,ok=None):   # matrice che fa la media coi vicini (solo spigoli ok)
    if ok is not None: e=e[ok]
    n=len(e); A=coo_matrix((np.ones(2*n,np.float32),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(ns,ns)).tocsr(); d=np.maximum(np.asarray(A.sum(1)).ravel(),1); return diags((1/d).astype(np.float32))@A
if __name__=='__main__':
    t=time.time(); b=np.load('corpo_ok.npz'); P,N,U,I,st=b['P'],b['N'],b['U'],b['I'],b['striscia']; im=Image.open('prove3d/tripo/col.png').convert('RGB').resize((2048,2048),Image.BOX); T=np.asarray(im).astype(np.float32)/255; c=T[np.clip((U[:,1]%1*2048).astype(int),0,2047),np.clip((U[:,0]%1*2048).astype(int),0,2047)]
    W,ns,e=grafo(P,I); cv=np.zeros((ns,3),np.float32); k=np.zeros(ns,np.float32); np.add.at(cv,W,c); np.add.at(k,W,1); cv/=k[:,None]; pv=np.zeros((ns,3),np.float32); pv[W]=P; S=lisciatore(e,ns); print('punti saldati',ns,round(time.time()-t,1))
    x,y,z=pv.T; r,g,bl=cv.T; lum=cv.mean(1); sat=cv.max(1)-cv.min(1); bianco=(lum>.50)&(sat<.16); pelle=(r-bl>.075)&(r>.17); scuro=(lum<.33)&~pelle
    Q=np.zeros((ns,7),np.float32); mano=np.abs(x)>.20; basso=y<.135
    Q[:,4]=basso*(bianco|(y<.05)|(~scuro)); Q[:,2]=(y<.93)*(~mano|(y<.60))*scuro*(y>.05)*(1-Q[:,4]); Q[:,1]=scuro*((y>.80)|mano)*(y>.60)
    Q[:,3]=bianco*(~mano)*(y>.6); fas=(x<-.2)&(lum>.17)&(np.abs(r-bl)<.075)&(y<1.03); Q[fas]=0; Q[:,5]=(bianco|fas)*mano*(x<0); Q[:,0]=pelle*mano; Q[(x>.2)&(y<.915)&scuro]=[1,0,0,0,0,0,0]; pol=(x>.20)&(lum<.25)&(y<.985)&(y>.918)
    # vita: sopra l'orlo bianco felpa, sotto pantaloni
    vita=(np.abs(x)<.2)&(y>.74)&(y<.95); an=((np.arctan2(x,z)+np.pi)/(2*np.pi)*120).astype(int)%120; ym=np.full(120,np.nan)
    for i in range(120):
        m=vita&(an==i)&bianco
        if m.sum()>20: ym[i]=np.percentile(y[m],50)
    g_=np.isfinite(ym); ym=np.interp(np.arange(120),np.where(g_)[0],ym[g_],period=120); sotto=vita&scuro&(y<ym[an]); sopra=vita&scuro&(y>=ym[an]); Q[sotto]=[0,0,1,0,0,0,0]; Q[sopra]=[0,1,0,0,0,0,0]
    # il bracciale: scuro vicino alla pelle del polso sinistro
    ps=pv[(Q[:,0]>0)&(x>.2)]; q=np.where(pol)[0]; d=cKDTree(ps[::7]).query(pv[q])[0]; Q[q[d<.012],6]=3; np.savez('zone_prove.npz',a=1)
    ti=np.load('maglia_costo.npz'); J=W[I[~st]]; v=np.unique(J[ti['ti'][np.isfinite(ti['cost'])]]); Q[v]=0; Q[v,3]=50
    sk=np.unique(W[I[st]]); Q[sk]=0; Q[sk,0]=5
    for _ in range(14): Q=.5*Q+.5*(S@Q)
    Z=Q.argmax(1).astype(np.uint8); Z[v]=3; Z[sk]=0; Z[Q.max(1)<1e-6]=1
    np.savez('zone_corpo.npz',Z=Z[W],W=W); print('conti',np.bincount(Z,minlength=7),round(time.time()-t,1))
    pal=np.array([[1,.6,.45],[.2,.3,.9],[.25,.25,.25],[.95,.95,.95],[.9,.8,.2],[.3,.9,.6],[.9,.1,.6]],np.float32); C=pal[Z[W[I[:,0]]]]; vv=Vedi(P,I,N,None,None,C)
    foglio([[vv.foto(0,0,(0,.75,0),1.55,(560,760),'zona'),vv.foto(180,0,(0,.75,0),1.55,(560,760),'zona'),vv.foto(20,0,(-.36,.87,0),.42,(560,760),'zona'),vv.foto(-20,0,(.36,.87,0),.42,(560,760),'zona'),vv.foto(20,10,(0,.09,.03),.62,(560,760),'zona')]],'zone_corpo.jpg'); print(round(time.time()-t,1))
