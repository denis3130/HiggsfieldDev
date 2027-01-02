# monta_testa.py CORPO.png PEZZO.png OUT.png [x0 y0 x1 y1] : incolla la testa rifatta (con spalle e collo) sul corpo: bordi larghi e sfumati, colori di fondo presi dal corpo vicino ai bordi.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
B=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32).copy(); x0,y0,x1,y1=[int(v) for v in sys.argv[4:8]] if len(sys.argv)>7 else (1040,119,2120,1507)
n=np.asarray(Image.open(sys.argv[2]).convert('RGB').resize((x1-x0,y1-y0),Image.LANCZOS),np.float32); v=B[y0:y1,x0:x1]; h,w=n.shape[:2]; yy,xx=np.mgrid[0:h,0:w].astype(np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
L=np.array([.299,.587,.114],np.float32); bordo=np.minimum(np.minimum(xx,w-1-xx)/110.,np.minimum(yy/70.,(h-1-yy)/130.)) # 0 sul bordo, 1 dentro
# colore: lontano dai capelli (cielo, maglia) la luce larga torna quella del corpo; capelli e viso restano come nel pezzo
chiaro=(st(G(v@L,3),105,135)*st(G(n@L,3),105,135)); s=46; p=G(chiaro,s)+1e-3; d=np.stack([G((v[...,c]-n[...,c])*chiaro,s)/p for c in range(3)],-1); viso=np.exp(-(((xx+x0-1586)/190)**2+((yy+y0-640)/260)**2)**2); k=np.clip(1.15-bordo*.45,.55,1)*(1-viso*.85)*st(p,.02,.2)
n=n+d*k[...,None]; m=st(bordo,0,1)[...,None]; B[y0:y1,x0:x1]=v+(n-v)*m; Image.fromarray(B.round().clip(0,255).astype(np.uint8)).save(sys.argv[3]); print('ok')
