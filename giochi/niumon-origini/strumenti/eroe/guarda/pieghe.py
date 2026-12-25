# pieghe secche nei calzoni vicino all'orlo: lati che in piedi sono dolci (<35 gradi) e in posa superano 80. python pieghe.py nome=pesi.npz ...
from pelle4 import *; from multiprocessing import Pool; import glob,os
na=int(GU['na']); Z0=GU['Z'][:na]; P0=PP[:na]; u_,iv=np.unique(P0.round(5),axis=0,return_inverse=True); iv=iv.ravel(); rp=np.zeros(len(u_),int); rp[iv[::-1]]=np.arange(na)[::-1]; F=iv[I0[(I0<na).all(1)]]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,2]!=F[:,0])]; c=u_[F].mean(1); zc=Z0[rp][F]; F=F[(c[:,1]>.68)&(c[:,1]<.90)&(np.abs(c[:,0])<.25)&((zc==2)|(zc==3)).all(1)]
E=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1); fi=np.tile(np.arange(len(F)),3); o=np.lexsort((E[:,1],E[:,0])); E=E[o]; fi=fi[o]; s=(E[1:]==E[:-1]).all(1); L=np.c_[fi[:-1][s],fi[1:][s]]; ED=E[:-1][s]; us,ii=np.unique(F,return_inverse=True); FF=ii.reshape(F.shape); ix=rp[us]
def nor(p): a=p[FF]; n=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
def ang(p): n=nor(p); return np.degrees(np.arccos(np.clip((n[L[:,0]]*n[L[:,1]]).sum(1),-1,1)))
R0=ang(P0[ix]); le=np.linalg.norm(u_[ED[:,0]]-u_[ED[:,1]],axis=1); buoni=R0<35; PES={}
def pelle(pes,M): o=pes['o'][ix].astype(int); w=pes['ww'][ix].astype(float); w/=w.sum(1,keepdims=True); p=np.c_[P0[ix],np.ones(len(ix))]; return np.einsum('ij,ijkl,il->ik',w,M[o][:,:,:3],p)
def uno(m):
    z_=np.load(D0+f'mosse_n/gioco2/{m}.npz'); n=len(z_['Q']); R=[]
    for t in range(0,n,max(1,n//12)):
        r=pieno(Ro.from_quat(z_['Q'][t]).as_matrix()[None],z_['dita'][t][None].astype(float))[0]; X=diretta(r[None],z_['bacino'][t].astype(float)[None],Pd)[0]; M=matrici4(r,X); R.append([le[buoni&(ang(pelle(p,M))>80)].sum()*100 for p in PES.values()])
    return m,np.array(R).mean(0)
if __name__=='__main__':
    for a in sys.argv[1:]: a,b=a.split('='); q=np.load(D0+b); PES[a]=dict(o=q['o'],ww=q['ww'])
    M=['corri','scatta','cammina','guardia','affondo','combo1','combo2','combo3','combo4','colpo_caricato','montante','giudizio','schiva_destra','schiva_sinistra','capriola','atterrato','rialzo','guardia_avanti']
    with Pool(4) as p: R=p.map(uno,M,1)
    print('cm di piega secca in media per fotogramma',list(PES)); 
    for m,r in R: print('%-16s'%m,' '.join('%6.1f'%v for v in r))
    print('%-16s'%'MEDIA',' '.join('%6.1f'%v for v in np.mean([r for _,r in R],0)))
