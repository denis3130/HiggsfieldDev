# capelli_tinta.py IN.png OUT.png CAPELLI_MASC.png [nero=.020] : i capelli scuri prendono la stessa luce calda della scena (niente macchie blu-nere) e il nero piatto si apre appena. La luce e il disegno non cambiano.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; I=I.copy(); M=np.asarray(Image.open(sys.argv[3]).convert('L'),np.float32)/255; nero=float(sys.argv[4]) if len(sys.argv)>4 else .020; caldo=float(sys.argv[5]) if len(sys.argv)>5 else .10; L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
Z=(slice(180,1540),slice(1020,2150)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; b2=G(Y,1.6)
pelle=np.exp(-(((xx-1586)/150)**2+((yy-662)/225)**2)**4)*st(b2,.20,.30); collo=np.exp(-(((xx-1583)/118)**2)**3)*st(yy,770,815)*(1-st(yy,1060,1100))*st(G(Y,5),.16,.27); w=G(M[Z]*(1-st(b2,.30,.44))*(1-pelle)*(1-collo),1.2)
c=G(A[...,0]-A[...,2],5)/(G(Y,5)+.01); meta=np.maximum(c,caldo); d=(meta-c).clip(0,.5)*np.maximum(Y,.05)*w; verde=G(A[...,1]-.5*(A[...,0]+A[...,2]),5)/(G(Y,5)+.01); v=(verde-.0).clip(0,.3)*np.maximum(Y,.05)*w
O=A+np.stack([d*.55+v*.3,-v*.7+d*.0,-d*.45+v*.3],-1); su=nero*w*(1-st(G(Y,9),.055,.15)); O=O+su[...,None]*np.array([1.12,1.,.86],np.float32); I[Z]=O
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); h=w>.6; print('calore capelli',round(float(((A[...,0]-A[...,2])/(Y+.01))[h].mean()),3),'->',round(float(((O[...,0]-O[...,2])/(O@L+.01))[h].mean()),3),' media',round(float(Y[h].mean()*255),1),'->',round(float((O@L)[h].mean()*255),1))
