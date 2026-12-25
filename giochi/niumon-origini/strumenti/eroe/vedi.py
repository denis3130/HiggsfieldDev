# foto veloci di una maglia (raggi, senza Blender). vista = (giro, alza, centro xyz, larghezza, px)
import numpy as np
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
class Vedi:
    def __init__(s,P,I,N=None,U=None,tex=None,C=None):
        s.P=P.astype(np.float32); s.I=I.astype(np.int32); s.N=N; s.U=U; s.T=tex; s.C=C; s.sc=rs.EmbreeScene(); TriangleMesh(s.sc,s.P[s.I])
        if N is None:
            a=s.P[s.I]; f=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); n=np.zeros_like(s.P)
            for k in range(3): np.add.at(n,s.I[:,k],f)
            s.N=n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
    def foto(s,giro=0,alza=0,c=(0,.875,0),w=1.9,px=(600,790),modo='colore',ss=2,sfondo=(.66,.69,.72)):
        W,H=px[0]*ss,px[1]*ss; g=np.radians(giro); e=np.radians(alza); d=np.array([np.sin(g)*np.cos(e),np.sin(e),np.cos(g)*np.cos(e)]); r=np.array([np.cos(g),0,-np.sin(g)]); u=np.cross(d,r)
        x=((np.arange(W)+.5)/W-.5)*w; y=(.5-(np.arange(H)+.5)/H)*w*H/W; X,Y=np.meshgrid(x,y); O=(np.array(c)+d*4+X[...,None]*r+Y[...,None]*u).reshape(-1,3).astype(np.float32); D=np.broadcast_to((-d).astype(np.float32),O.shape).copy()
        h=s.sc.run(O,D,output=1); t=h['primID']; ok=t>=0; out=np.ones((len(O),3),np.float32)*np.array(sfondo,np.float32); f=s.I[t[ok]]; b=np.stack([1-h['u'][ok]-h['v'][ok],h['u'][ok],h['v'][ok]],1)[...,None].astype(np.float32)
        n=(s.N[f]*b).sum(1); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9); a=s.P[f]; gn=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); gira=(gn@d)<0
        if modo=='colore' and s.T is not None:
            q=(s.U[f]*b).sum(1); th,tw=s.T.shape[:2]; c0=s.T[np.clip((q[:,1]%1)*th,0,th-1).astype(int),np.clip((q[:,0]%1)*tw,0,tw-1).astype(int),:3].astype(np.float32)/255
        elif s.C is not None and modo!='argilla': c0=(s.C[f]*b).sum(1) if len(s.C)==len(s.P) else s.C[t[ok]]
        else: c0=np.full((len(f),3),.72,np.float32)
        if modo in('argilla','luce') or s.T is None:
            l=r*-.55+u*.65+d*.62; l/=np.linalg.norm(l); L=np.clip(n@l,0,1)
            hp=s.P[f]; hp=(hp*b).sum(1)+n*.004*(w/1.9)**.5; so=s.sc.run(hp.astype(np.float32),np.broadcast_to(l.astype(np.float32),hp.shape).copy(),query='OCCLUDED')>=0
            L=L*np.where(so,.25,1); c0=c0*(.32+.16*(n@u)[:,None]+.80*L[:,None]+.10*np.clip(1-n@d,0,1)[:,None]**3)
        if modo=='rovescio': c0=np.where(gira[:,None],np.array([1,.1,.6]),c0)
        out[ok]=np.clip(c0,0,1); im=out.reshape(H,W,3).reshape(px[1],ss,px[0],ss,3).mean((1,3)); return (im*255+.5).astype(np.uint8)
def foglio(righe,f):
    from PIL import Image
    R=[np.concatenate(r,1) for r in righe]; W=max(r.shape[1] for r in R); R=[np.pad(r,((0,0),(0,W-r.shape[1]),(0,0)),constant_values=40) for r in R]; Image.fromarray(np.concatenate(R,0)).save(f,quality=92)
def raddrizza(P,N,alto=1.75):   # in piedi, alto cosi', rivolto a +z
    a,b=P.min(0),P.max(0)
    if (b[2]-a[2])>(b[0]-a[0])*1.4: P=np.stack([-P[:,2],P[:,1],P[:,0]],1); N=np.stack([-N[:,2],N[:,1],N[:,0]],1)
    a,b=P.min(0),P.max(0); s=alto/(b[1]-a[1]); P=(P-np.array([(a[0]+b[0])/2,a[1],(a[2]+b[2])/2]))*s; return P.astype(np.float32),N.astype(np.float32)
