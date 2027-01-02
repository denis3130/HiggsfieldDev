# testa_maschere.py TRACCIA.png CAPELLI_MASC.png CIMA_MASC.png : dove si incollano i pezzi della testa. CAPELLI = capelli e una fascia attorno, piu' tutto il cielo (la lana e il viso restano quelli della traccia). CIMA = si ferma sopra gli occhi.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as EDT, label
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
Z=(slice(60,1600),slice(960,2200)); A=I[Z]; Y=A@L; yy,xx=np.mgrid[Z].astype(np.float32)
c=G(Y,1.3)<.34; lab,_=label(c); k=lab[300:520,500:760]; k=np.bincount(k[k>0]).argmax(); cap=(lab==k); occhi=(np.abs(xx-1586)<118)&(yy>536)&(yy<780); cap&=~occhi
m=1-st(EDT(~cap),12,34); ax=np.abs(xx-1586)
sopra=np.maximum(1-st(yy,400,440),st(ax,178,205)*(1-st(yy,925,975))) # sopra le spalle e fuori dal viso: tutto (capelli presi dal sole, capelli volanti, cielo)
spalla=(yy>925)&(yy<1060)&(G(Y,3)>.70); m=np.maximum(np.maximum(m,sopra),G(spalla.astype(np.float32),4)); m=np.clip(G(m,2.),0,1)
M=np.zeros((H,W),np.float32); M[Z]=m; Image.fromarray((M*255+.5).astype(np.uint8)).save(sys.argv[2])
viso=np.exp(-(((xx-1586)/150)**2)**3); c2=1-viso*st(yy,514,540); M=np.zeros((H,W),np.float32); M[Z]=c2; Image.fromarray((M*255+.5).astype(np.uint8)).save(sys.argv[3]); print('ok',round(float(m.mean()),3))
