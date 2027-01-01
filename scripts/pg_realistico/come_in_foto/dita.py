# Le dita della mano scolpita (che e' una forma ferma) si possono piegare: la lunghezza di ogni dito si misura sulla pelle partendo dalla punta, le nocche si trovano dove la linea di mezzo si piega.
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.ndimage import gaussian_filter1d as G1
from vestito import salda
def ss(a,b,x): t=np.clip((np.asarray(x,float)-a)/(b-a),0,1); return t*t*(3-2*t)
def _n(v): return v/max(np.linalg.norm(v),1e-9)
def ruota(P,c,a,g,w):
    """gira i punti attorno all'asse a (per c) di g gradi, ognuno secondo il suo peso"""
    a=_n(np.asarray(a,float)); t=np.radians(g)*np.asarray(w)[:,None]; d=P-c; return c+d*np.cos(t)+np.cross(a,d)*np.sin(t)+a*(d@a)[:,None]*(1-np.cos(t))
def trova(X,F,da=40.):
    """X: mano con l'asse del braccio lungo z (+ verso le dita), dorso verso +y. -> per ogni dito: distanza sulla pelle dalla punta e linea di mezzo"""
    i,inv=salda(X,.02); V=X[i]; f=inv[F]; e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); e=e[e[:,0]!=e[:,1]]; l=np.linalg.norm(V[e[:,0]]-V[e[:,1]],axis=1); n=len(V); M=coo_matrix((np.r_[l,l],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); M=coo_matrix(M); M.sum_duplicates(); M=coo_matrix((np.concatenate([l,l]),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)); k=np.unique(np.stack([M.row,M.col],1),axis=0,return_index=True)[1]; M=coo_matrix((M.data[k],(M.row[k],M.col[k])),shape=(n,n)).tocsr()
    base=np.flatnonzero(np.abs(V[:,2]-5)<3); d=dijkstra(M,indices=base,min_only=True); d=np.where(np.isfinite(d),d,0.); punte=[]; r=np.argsort(-d); via=np.zeros(n,bool)
    for q in r:
        if len(punte)==5: break
        if via[q] or d[q]<50: continue
        g=dijkstra(M,indices=int(q),limit=34.); viv=np.isfinite(g); 
        if d[q]>=d[viv].max()-1e-6: punte.append(int(q))
        via|=viv
    D=[dijkstra(M,indices=p,limit=130.) for p in punte]; D=[np.where(np.isfinite(g),g,1e3) for g in D]; po=min(range(len(punte)),key=lambda k:V[punte[k],2]); alt=[k for k in range(len(punte)) if k!=po]; alt.sort(key=lambda k:-V[punte[k],2]); nomi={'pollice':po}
    lat=sorted(alt,key=lambda k:V[punte[k],0]); lat=lat if V[punte[lat[0]],2]>V[punte[lat[-1]],2] else lat[::-1]; nomi.update(zip(('indice','medio','anulare','mignolo'),lat)); O={}
    for nome,k in nomi.items():
        g=D[k]; b=np.arange(3.,100,3.); c=np.array([V[np.abs(g-x)<2.2].mean(0) if (np.abs(g-x)<2.2).sum()>6 else np.full(3,np.nan) for x in b]); O[nome]=dict(g=g[inv],linea=G1(c,1.,axis=0,mode='nearest'),passi=b,punta=V[punte[k]])
    return O
def piega(X,F,quanto,info=None):
    """quanto: dito -> lista di (distanza dalla punta mm, gradi, asse o None). Gradi positivi = piu' chiuso. asse=None: quello in cui il dito e' gia' piegato"""
    O=info or trova(X,F); X=X.copy()
    for dito,g_ in quanto.items():
        o=O[dito]; c,b=o['linea'],o['passi']; at=lambda x:np.array([np.interp(x,b,c[:,j]) for j in range(3)]); altri=np.min([O[q]['g'] for q in O if q!=dito],0); piano=_n(np.cross(at(6)-at(26),at(44)-at(64)))             # asse di flessione: perpendicolare al piano in cui il dito si piega
        for x,gradi,asse in sorted(g_,key=lambda q:-q[0]):
            p0=at(x); a=piano*-1 if asse is None else np.asarray(asse,float); w=ss(x+8,x-8,o['g'])*ss(-4,10,altri-o['g']); X=ruota(X,p0,a,gradi,w); n=c.copy(); wl=ss(x+8,x-8,b); c=ruota(c,p0,a,gradi,wl)
    return X
def pollice_accanto(X,F,O,gradi,verso=45.,da=80.):
    """il pollice si avvicina all'indice girando alla base"""
    c,b=O['pollice']['linea'],O['pollice']['passi']; at=lambda x,o:np.array([np.interp(x,o['passi'],o['linea'][:,j]) for j in range(3)]); p0=at(da,O['pollice']); ax=np.cross(O['pollice']['punta']-p0,at(verso,O['indice'])-p0); g=O['pollice']['g']; al=np.min([O[z]['g'] for z in O if z!='pollice'],0); return ruota(X,p0,ax,gradi,ss(da+16,da-14,g)*ss(-4,14,al-g))
RIPOSO=dict(indice=[(78,10,None),(44,10,None),(23,-12,None)],medio=[(54,-10,None),(25,-16,None)],anulare=[(50,-6,None),(23,-10,None)],pollice=30.)
def posa(X,F,quanto):
    """mano a riposo: dita piegate via via di piu' dall'indice al mignolo, pollice accanto all'indice"""
    O=trova(X,F); X=piega(X,F,{k:v for k,v in quanto.items() if k!='pollice'},O); return pollice_accanto(X,F,O,quanto['pollice']) if quanto.get('pollice') else X
