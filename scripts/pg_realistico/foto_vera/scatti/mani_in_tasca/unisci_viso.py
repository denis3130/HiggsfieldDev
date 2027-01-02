# unisci_viso.py CAPELLI.png VISO.png OUT.png : due passate della stessa testa (stessa misura): capelli dalla prima, viso dalla seconda. Il confine passa sulla pelle, appena dentro le guance, e sotto la frangia.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as EDT, binary_opening, label, binary_fill_holes
A,B=[np.asarray(Image.open(f).convert('RGB'),np.float32)/255 for f in sys.argv[1:3]]; L=np.array([.299,.587,.114],np.float32); h,w=A.shape[:2]; yy,xx=np.mgrid[0:h,0:w].astype(np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
kx,ky=w/1080,h/1388; X=lambda v:(v-1040)*kx; Y_=lambda v:(v-119)*ky
def pelle(I):
    Y=G(I@L,1.2); c=(Y>.36)&(((xx-X(1586))/(150*kx))**2+((yy-Y_(650))/(225*ky))**2<1); lab,_=label(binary_opening(c,iterations=2)); return binary_fill_holes(lab==lab[int(Y_(690)),int(X(1586))])
p=pelle(A)&pelle(B); d=EDT(p); m=st(d,2,15)*st(yy,Y_(520),Y_(548))*(1-st(yy,Y_(822),Y_(852))); s=26
q=G(m,s)+1e-3; col=np.stack([G((A[...,k]-B[...,k])*m,s)/q for k in range(3)],-1)*.5; O=A+(B+col-A)*m[...,None]; Image.fromarray((O.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[3]); print('pelle comune',int(p.sum()),'differenza di luce',np.round((A-B)[m>.9].mean(0),3))
