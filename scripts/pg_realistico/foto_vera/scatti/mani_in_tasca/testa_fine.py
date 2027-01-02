# testa_fine.py IN.png OUT.png : ultimi tocchi (misure su 3072x4608): le punte dorate a sinistra della frangia si abbassano a castano.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; I=I.copy()
Z=(slice(420,540),slice(1380,1520)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; c=(A[...,0]-A[...,2])/(Y+.02); q=np.maximum(np.exp(-(((xx-1420)/24)**2+((yy-478)/38)**2)**2),np.exp(-(((xx-1469)/15)**2+((yy-476)/30)**2)**2)); w=G(q*st(c,.25,.45)*st(Y,.13,.24),1.5)
nY=Y*(1-.38*w); g=nY[...,None]; O=A*(nY/(Y+1e-4))[...,None]; O=g+(O-g)*(1-.08*w)[...,None]; I[Z]=O; print('punte dorate: pixel',int((w>.4).sum()))
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
