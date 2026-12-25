# Il viso umano di partenza delle maschere: la parte davanti della testa del protagonista vista di fronte, come carta di altezze (la legge maschere.py)
import numpy as np, trimesh, cv2
p='/tmp/claude-0/s/894799763055/scratchpad/eroe/'
z=np.load(p+'gioco_testa0.npz'); P,L,Z=z['P'].astype(float),z['L0'],z['Z']
fz=Z[L].max(1); print(np.bincount(fz))
def getta(tri,W=500,H=640,x0=-.10,x1=.10,y0=1.40,y1=1.66):
    m=trimesh.Trimesh(P,tri,process=False); r=trimesh.ray.ray_pyembree.RayMeshIntersector(m) if hasattr(trimesh.ray,'ray_pyembree') else m.ray
    xs=np.linspace(x0,x1,W); ys=np.linspace(y1,y0,H); X,Y=np.meshgrid(xs,ys); O=np.c_[X.ravel(),Y.ravel(),np.full(X.size,.5)]; D=np.tile([0,0,-1.],(X.size,1))
    loc,ir,it=m.ray.intersects_location(O,D,multiple_hits=False); o=np.full(X.size,np.nan); o[ir]=loc[:,2]; return o.reshape(H,W)
a=getta(L[fz==0]); b=getta(L[(fz==0)|(fz==8)])
np.save('viso_z.npy',a); np.save('viso_zo.npy',b)
def luce(z):
    z=np.nan_to_num(z,nan=np.nanmin(z)); gy,gx=np.gradient(z,.26/640,.2/500); n=np.dstack([-gx,gy,np.ones_like(z)]); n/=np.linalg.norm(n,axis=2,keepdims=True); l=np.clip(n@np.array([.45,.5,.74]),0,1); return (l*255).astype(np.uint8)
cv2.imwrite('viso.png',np.hstack([luce(a),luce(b)]))
