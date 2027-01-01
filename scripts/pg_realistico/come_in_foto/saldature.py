# Le cuciture del maglione scansionato stanno in fondo a un solco (il margine e' ripiegato dentro): quando il braccio si muove il solco si apre e diventa una fessura nera.
# Qui il solco si riempie: attorno alla cucitura la stoffa diventa una superficie liscia sola, che passa da un pezzo all'altro senza gradini.
import numpy as np, scipy.sparse as sp
from scipy.sparse.linalg import spsolve
from scipy.sparse.csgraph import dijkstra
import vestito as VE
def pezzi(U):
    """0 corpo, 1 maniche, 2 polsini, 3 fascia e collo (dalle isole della mappa)"""
    cuf=(U[:,0]>.80)&(U[:,1]>.6); man=(U[:,0]>.48)&~cuf; return np.where(cuf,2,np.where(man,1,0))
def salda(V,F,U,zone,dove=None):
    """zone: [(funzione(posizioni,pezzi)->maschera dei punti di cucitura, raggio mm, quanto e' tesa (0 = solo piega, .05 = come una pellicola))]. Dentro il raggio la stoffa si rifa' liscia (superficie di minima piega, i due pezzi legati dalle coppie), fuori resta com'e'"""
    i,inv=VE.MAG['_uniti']; pr=VE.MAG['_cuci']; f=inv[F]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]; v=V[i].astype(float); sc=V-v[inv]; n=len(v); usa=np.zeros(n,bool); usa[f.ravel()]=True; pr=pr[usa[pr].all(1)]; z=pezzi(U[i]); iso=_isola(f,n); pr=pr[iso[pr[:,0]]!=iso[pr[:,1]]]
    e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]],pr]); e=np.unique(np.sort(e,1),axis=0); L=np.maximum(np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1),.25); G=sp.coo_matrix((np.r_[L,L],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); A=G.copy(); A.data=1/A.data; d=np.asarray(A.sum(1)).ravel(); La=(sp.diags(np.where(d>0,1/np.maximum(d,1e-9),0))@A-sp.diags((d>0).astype(float))).tocsr(); Q=(La.T@La).tocsr(); s=np.unique(pr); zs=np.full(n,-1); zs[pr[:,0]]=z[pr[:,1]]; zs[pr[:,1]]=z[pr[:,0]]; zs=zs[s]; zp=np.stack([np.minimum(z[s],zs),np.maximum(z[s],zs)],1)
    Me=(sp.diags(d)-A)/max(d[d>0].mean(),1e-9)
    for quali,r,*mu in zone:
        q=s[quali(v[s],zp)]
        if not len(q): print('saldatura: niente'); continue
        D=dijkstra(G,indices=q,min_only=True,limit=r*1.6); R=np.flatnonzero((D<r)&(d>0)); B=np.setdiff1d(np.flatnonzero(d>0),R); W=Q+Me*mu[0] if mu else Q; W=W.tocsr(); x=spsolve((W[R][:,R]+sp.eye(len(R))*1e-9).tocsc(),-W[R][:,B]@v[B]); m=np.linalg.norm(x-v[R],axis=1); print('saldatura: punti di cucitura',len(q),'vertici rifatti',len(R),'spostati mm',np.percentile(m,[50,90,100]).round(1)); v[R]=x
    return v[inv]+sc
def _isola(f,n):
    from scipy.sparse.csgraph import connected_components as cc; e=np.concatenate([f[:,[0,1]],f[:,[1,2]]]); return cc(sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)),directed=False)[1]
