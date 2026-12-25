# posa la pelle con i pesi nuovi (72 ossa) o vecchi (64)
from ruvido import *; from rig import _pelle,m2q,q2m; from pesi4 import MEZZE,TUTTE4; from vedi import *; KT4={n:i for i,n in enumerate(TUTTE4)}
Pd.update({k:np.array(v) for k,v in np.load(D0+'riposo_gioco.npy',allow_pickle=True).item().items() if 'Hand' in k and k in Pd})
def mezzo(a,b): q=m2q(np.stack([a,b])); s=q[0]+q[1]*(1 if q[0]@q[1]>=0 else -1); return q2m((s/np.linalg.norm(s))[None])[0]
def matrici4(R,X):
    M=np.zeros((len(TUTTE4),4,4)); M[:64]=matrici(R,X)
    for nome,p,c in MEZZE:
        k=KT4[nome]; H=mezzo(R[K[p]],M[K[c],:3,:3]); M[k,:3,:3]=H; M[k,:3,3]=X[K[c]]-H@Pd[c]; M[k,3,3]=1
    return M
GU=np.load(D0+'gioco_unito.npz'); I0=GU['L0'][:int(GU['nt'][0])]; IT=GU['L0']; PP=GU['P'].astype(float); H2=np.load(D0+'gioco_pesi2.npz'); NN=H2['N'].astype(float)
def posa(k,t,pes,da='gioco2'):
    z=np.load(D0+f'mosse/{da}/{k}.npz'); R=pieno(Ro.from_quat(z['Q'][t]).as_matrix()[None],z['dita'][t][None].astype(float))[0]; H=z['bacino'][t].astype(float); X=diretta(R[None],H[None],Pd)[0]; p=np.empty(PP.shape,np.float32); n=np.empty_like(p); o=pes['o'].astype(np.int32); M=matrici4(R,X); _pelle(PP,NN,o,pes['ww'].astype(float),M,p,n); return p,n,X,R
def scatto(a): # (mossa,t,giri,pesi,da,cy,largo,px,modo)
    k,t,giri,pes,da,cy,la,px,modo=a; p,n,X,R=posa(k,t,pes,da); v=Vedi(p,IT,None if modo=='argilla' else n,GU['U'],None); f=R[K['Spine2']][:,2]; g0=np.degrees(np.arctan2(f[0],f[2])); c=X[K['Spine2']]; return [v.foto(g0+g,0,(c[0],c[1]+cy,c[2]),la,px,modo,1) for g in giri]
