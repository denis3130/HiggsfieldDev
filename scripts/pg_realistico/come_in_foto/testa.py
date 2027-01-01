# Testa: pelle suddivisa (volto+testa+collo ICT) con spazio canonico, uv, maschere e semina di punti. Tutto in mm (x sinistra del personaggio, y su, z avanti).
from volto import *
from scipy.interpolate import CubicSpline, PchipInterpolator as PC
from mathutils.bvhtree import BVHTree
from matplotlib.path import Path
UVV=np.load(QUI+'/uvv.npy')
FS=FV[(FV[:, :3]<11248).all(1)]                                        # pelle: volto + testa + collo
FTS=FT_[(FV[:, :3]<11248).all(1)]                                       # uv degli stessi quad (volto u 0-1, nuca u 1-2)
FB=FV[((FV>=11248)&(FV<14062)).any(1)]                                 # cavo della bocca e orbite
def tondo(P): 
    """bulbi: centro e raggio dalla sclera deformata"""
    out=[]
    c0=np.array([31.,36.1,79.8])
    for s,n in ((1,'scleraL'),(-1,'scleraR')):
        a,b=R[n]; d=N0[a:b]-c0*[s,1,1]; th=np.degrees(np.arccos(d[:,2]/np.linalg.norm(d,axis=1))); p=P[a:b][(th>32)&(th<75)]; A=np.c_[2*p,np.ones(len(p))]; q=np.linalg.lstsq(A,(p**2).sum(1),rcond=None)[0]; out.append((q[:3],math.sqrt(q[3]+q[:3]@q[:3])))
    return out
def labbra_uv():
    P=UVV[LM[48:60]]; P=np.r_[P,P[:1]]; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; c=CubicSpline(s,P,bc_type='periodic')(np.linspace(0,s[-1],400)); return c
LAB=labbra_uv(); _lp=Path(LAB)
def dist_labbra(uv):
    """distanza con segno dal bordo del vermiglio (mm circa, + dentro)"""
    ok=np.isfinite(uv[:,0]); d=np.full(len(uv),-99.); d[ok]=cKDTree(LAB).query(uv[ok])[0]*205; ins=np.zeros(len(uv),bool); ins[ok]=_lp.contains_points(uv[ok]); return np.where(ins,np.abs(d),-np.abs(d))
class Testa:
    def __init__(s,P,liv=3):
        s.P=P; u,i=np.unique(FS,return_inverse=True); i=i.reshape(FS.shape); s.u=u; F=np.where(FS<0,-1,i)
        s.co,s.fc,s.nn,s.uvc=suddividi(P[u],F,liv,uv=VT[np.where(FTS<0,0,FTS)]); s.can=suddividi(N0[u],F,liv)[0]
        uv=np.nan_to_num(UVV[u],nan=-1.) if len(UVV)>u.max() else None; s.uv=suddividi(np.c_[uv*100,np.zeros(len(u))],F,liv)[0][:,:2]/100; s.uv[s.uv[:,0]<0]=np.nan
        s.occhi=tondo(P)
        k=(s.can[:,2]>45)&(np.abs(s.can[:,0])<78)&(s.can[:,1]>-85); ff=s.fc[k[s.fc].all(1)]; s.uf,j=np.unique(ff,return_inverse=True); s.ff=j.reshape(-1,4); s.tr=np.r_[s.ff[:,[0,1,2]],s.ff[:,[0,2,3]]]; s.bv=BVHTree.FromPolygons(s.can[s.uf].tolist(),s.tr.tolist()); maschere(s)
    def sup(s,x,y):
        """dal piano frontale canonico al punto vero sulla pelle"""
        h=s.bv.ray_cast(Vector((x,y,400)),Vector((0,0,-1)))
        if h[0] is None: return None,None
        t=s.uf[s.tr[h[2]]]; a,b,c=s.can[t]; p=np.array(h[0]); n=np.cross(b-a,c-a); A=n@n; w=np.array([n@np.cross(c-b,p-b),n@np.cross(a-c,p-c),n@np.cross(b-a,p-a)])/A; return w@s.co[t],norm(w@s.nn[t])
    def semina(s,w,n,rg):
        a,b,c,d=[s.co[s.fc[:,i]] for i in range(4)]; ar=np.linalg.norm(np.cross(c-a,d-b),axis=1)*w[s.fc].mean(1); i=rg.choice(len(s.fc),n,p=ar/ar.sum()); u,v=rg.random((2,n,1)); W=np.c_[(1-u)*(1-v),u*(1-v),u*v,(1-u)*v]; f=s.fc[i]; e=lambda X: np.einsum('nk,nkj->nj',W,X[f]); return e(s.co),norm(e(s.nn)),e(s.can),f
HL=PC([0,14,28,42,56,68,78,88,100,118,135,155,180],[95,94.5,92,86,74,57,38,30,42,30,5,-22,-30])     # attaccatura dei capelli: altezza y (canonica) in funzione dell'angolo (0 = fronte, 90 = orecchio, 180 = nuca)
def maschere(T):
    """T.lip labbra 0..1, T.dl distanza dal bordo del vermiglio (mm, + dentro), T.eye distanza normalizzata dall'occhio (<1 = palpebre), T.ear orecchio, T.cap cuoio capelluto"""
    c=T.can; x,y,z=c.T; ax=np.abs(x); T.dl=dist_labbra(T.uv); T.lip=np.where(np.isfinite(T.uv[:,0]),ss(-.6,.9,T.dl+.35*N3(c,1.6,4)),0); T.ear=ss(.72,.82,ax/92.)*(z<30)*(y>-20); T.eye=np.sqrt(((ax-31.5)/21)**2+((y-36)/14)**2)*np.where(z>60,1,9)
    ph=np.degrees(np.arctan2(ax,z-15)); T.sc=y-HL(np.clip(ph,0,180))+3.0*F3(c,9,9); T.cap=ss(-3,7,T.sc)*(1-T.ear); return T
