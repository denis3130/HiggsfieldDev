# castano.py IN.png OUT.png [quanto] : i capelli presi dal sole restano castani, non arancio (capelli neri in controluce). Tocca solo i capelli: la lana e la pelle al sole sono molto piu' chiare e meno sature.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; I=I.copy(); q=float(sys.argv[3]) if len(sys.argv)>3 else 1.; L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
Z=(slice(200,1480),slice(1040,2120)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L+1e-4; Yg=G(Y,2.)
pelle=np.exp(-(((xx-1586)/138)**2+((yy-655)/215)**2)**4); c=(A[...,0]-A[...,2])/Y; cg=G((A[...,0]-A[...,2]),2.)/Yg
w=(1-st(Yg,.44,.60))*(1-pelle)*st(cg,.28,.45)*(1-st(yy,1440,1478))
lim=.34+.10*(1-st(xx,1180,1500)); ecc=(c-lim).clip(0,None); nuovo=np.where(c>lim,lim+ecc*.38,c); k=w*q
v=(A[...,1]-Y)/Y; nY=Y*(1-.16*k*st(cg,.5,1.1)); r=(c+(nuovo-c)*k) # stessa luce, meno colore: R e B si avvicinano, G resta legato a Y
R=(A[...,0]-Y)/Y; B=(A[...,2]-Y)/Y; f=np.where(np.abs(c)>1e-3,r/np.where(np.abs(c)>1e-3,c,1),1); O=np.stack([nY*(1+R*f),nY*(1+v*f),nY*(1+B*f)],-1); I[Z]=O
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('castano: peso medio',round(float(w.mean()),3),'calore prima',round(float((c*w).sum()/w.sum()),2),'dopo',round(float((r*w).sum()/w.sum()),2))
