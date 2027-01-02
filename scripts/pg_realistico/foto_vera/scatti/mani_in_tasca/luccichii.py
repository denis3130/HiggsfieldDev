# luccichii.py IN.png OUT.png : toglie dai capelli i puntini chiari («porporina») che il modello mette dove batte il sole; i capelli chiari lunghi e sottili restano.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, median_filter, label
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; I=I.copy(); L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
Z=(slice(200,1470),slice(1070,2110)); yy,xx=np.mgrid[Z].astype(np.float32); tot=0
for giro in range(2):
    A=I[Z]; Y=A@L; base=median_filter(Y,11); d=Y-base; capelli=(G(Y,6)<.40)&(base<.42); viso=(((xx-1586)/128)**2+((yy-672)/165)**2<1)&(G(Y,4)>.30); p=(d>.045)&capelli&~viso; lab,n=label(p,np.ones((3,3)))
    if not n: break
    ys,xs=np.nonzero(p); k=lab[ys,xs]; lo=lambda v:(np.minimum.reduceat if 0 else None)
    y0=np.full(n+1,1e6); y1=np.zeros(n+1); x0=y0.copy(); x1=y1.copy(); gr=np.bincount(k,minlength=n+1); np.minimum.at(y0,k,ys); np.maximum.at(y1,k,ys); np.minimum.at(x0,k,xs); np.maximum.at(x1,k,xs); picco=np.zeros(n+1); np.maximum.at(picco,k,d[ys,xs])
    lungo=np.hypot(y1-y0+1,x1-x0+1); spesso=gr/np.maximum(lungo,1); via=(lungo<9.5)|((lungo<17)&(picco>.14)&(spesso>1.5)); via[0]=False; m=G((via[lab]&p).astype(np.float32),1.1).clip(0,.4)/.4
    b=np.stack([median_filter(A[...,c],11) for c in range(3)],-1); I[Z]=A+(b+(A-b).clip(-.03,.02)-A)*m[...,None]; tot+=int(via.sum())
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('luccichii tolti',tot)
