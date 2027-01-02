# cima_chiudi.py IN.png OUT.png : sulla vertigine i capelli sono radi e fanno una tacca chiara nel contorno: si infittiscono quelli che ci sono, sotto una curva unica.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, gaussian_filter1d as G1
L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); I=(np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255).copy(); r=np.random.default_rng(5)
Z=(slice(232,300),slice(1548,1672)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; xr=xx[0]; top=250.5+((xr-1607)/58)**2*4+G1(r.normal(0,1,xr.size),3)*1.5; q=st(yy-top[None,:],-2.5,5.)*np.exp(-((xx-1608)/34)**4)*(1-st(yy,276,292))
chiaro=st(Y,.17,.42); scuro=np.array([.150,.138,.130],np.float32); tess=(Y-G(Y,2.2)).clip(-.06,.08)*.35; B=scuro+tess[...,None]; I[Z]=A+(B-A)*(q*chiaro*.86)[...,None]; print('infittita: pixel',int((q*chiaro>.3).sum()))
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2])
