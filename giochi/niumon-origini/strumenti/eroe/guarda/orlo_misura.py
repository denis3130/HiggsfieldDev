# quanto si stacca l'orlo della maglietta dai calzoni in ogni mossa: python orlo_misura.py nome=pesi.npz ... [mosse=a,b]
from pelle4 import *; from multiprocessing import Pool; from scipy.spatial import cKDTree; import glob,os
Zg=GU['Z']; na=int(GU['na']); P0=PP[:na]; Z0=Zg[:na]; mg=np.where((Z0==3)&(P0[:,1]<.905))[0]; ca=np.where((Z0==2)&(P0[:,1]>.70))[0]
u_=np.unique(P0[mg].round(4),axis=0,return_index=True)[1]; mg=mg[u_]; dd,ii=cKDTree(P0[ca]).query(P0[mg]); k=dd<.022; A=mg[k]; Bb=ca[ii[k]]; d0=dd[k]; x,y,z=P0[A].T
SET={'dietro':(z<-.03)&(np.abs(x)<.12),'davanti':(z>.03)&(np.abs(x)<.12),'fianchi':np.abs(x)>=.12}; PES={}
def pelle(ix,pes,M): o=pes['o'][ix].astype(int); w=pes['ww'][ix].astype(float); w/=w.sum(1,keepdims=True); p=np.c_[P0[ix],np.ones(len(ix))]; return np.einsum('ij,ijkl,il->ik',w,M[o][:,:,:3],p)
def uno(m):
    z_=np.load(D0+f'mosse/../mosse_n/gioco2/{m}.npz'); n=len(z_['Q']); R=[]
    for t in range(0,n,max(1,n//14)):
        r=pieno(Ro.from_quat(z_['Q'][t]).as_matrix()[None],z_['dita'][t][None].astype(float))[0]; X=diretta(r[None],z_['bacino'][t].astype(float)[None],Pd)[0]; M=matrici4(r,X); R.append([[np.percentile(np.linalg.norm(pelle(A[s],p,M)-pelle(Bb[s],p,M),axis=1)-d0[s],95) for s in SET.values()] for p in PES.values()])
    return m,np.array(R).max(0)*100
if __name__=='__main__':
    ar=[a.split('=') for a in sys.argv[1:]]; lista=[b.split(',') for a,b in ar if a=='mosse']; lista=lista[0] if lista else sorted(os.path.basename(f)[:-4] for f in glob.glob(D0+'mosse_n/gioco2/*.npz'))
    for a,b in ar:
        if a!='mosse': q=np.load(D0+b); PES[a]=dict(o=q['o'],ww=q['ww'])
    print('coppie',{k:int(v.sum()) for k,v in SET.items()},'  distacco in cm (95 su 100):',' | '.join(PES),'  dietro davanti fianchi')
    with Pool(4) as p: R=p.map(uno,lista,2)
    for m,r in sorted(R,key=lambda a:-a[1].max(1)[-1]): print('%-18s'%m,'  |  '.join(' '.join('%4.1f'%v for v in q) for q in r))
    T=np.array([r for _,r in R]); print('%-18s'%'MASSIMO','  |  '.join(' '.join('%4.1f'%v for v in q) for q in T.max(0))); print('%-18s'%'media','  |  '.join(' '.join('%4.1f'%v for v in q) for q in T.mean(0)))
