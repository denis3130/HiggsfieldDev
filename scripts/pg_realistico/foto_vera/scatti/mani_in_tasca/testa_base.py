# testa_base.py CORPO.png SCATTO.png OUT.png MASC.png : rimette attorno al viso i capelli naturali dello scatto di partenza (piccolo, stessa posa), con i colori portati a quelli della foto grande.
# Dove non ci sono capelli (ne' vecchi ne' nuovi) resta la foto grande. MASC.png = zona dei capelli, da usare poi per incollare i pezzi rifatti dal modello.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as EDT, label, binary_fill_holes
B=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=B.shape[:2]; U=np.asarray(Image.open(sys.argv[2]).convert('RGB').resize((W,H),Image.LANCZOS),np.float32)/255; L=np.array([.299,.587,.114],np.float32)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); Z=(slice(100,1540),slice(960,2200)); b,u=B[Z],U[Z].copy(); yy,xx=np.mgrid[Z].astype(np.float32)
def capelli(a,s): # la macchia scura grande attaccata alla testa
    c=G(a@L,1.5)<s; lab,_=label(c); k=lab[300:520,500:760]; k=np.bincount(k[k>0]).argmax(); return lab==k
hb,hu=capelli(b,.34),capelli(u,.34); viso=np.exp(-(((xx-1586)/150)**2+((yy-650)/205)**2)**2)
# colori: una retta per canale, misurata dove tutte e due hanno cielo o lana
fuori=(EDT(~(hb|hu))>60)&(viso<.01)&((yy<1000)|(yy>1000)); q=[slice(None,None,6)]*2
for c in range(3):
    x,y=G(u[...,c],12)[fuori][::37],G(b[...,c],12)[fuori][::37]; k,m=np.polyfit(x,y,1); k=float(np.clip(k,.75,1.25)); m=float(np.median(y-k*x)); print('RGB'[c],round(k,3),round(m,3)); u[...,c]=u[...,c]*k+m*st(u[...,c],.05,.45)
masc=1-st(EDT(~(hb|hu)),26,70); T=b+(u-b)*masc[...,None]
# viso: quello della foto grande, sotto le sopracciglia e dentro le guance
f=np.exp(-(np.abs((xx-1586)/148)**4+np.abs((yy-668)/160)**4))*st(yy,528,556)*(1-st(G((hu&~hb).astype(np.float32),3),.3,.8)*st(np.abs(xx-1586),95,125)); f=st(f,.25,.75); T=T+(b-T)*f[...,None]
O=B.copy(); O[Z]=T; Image.fromarray((O.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[3]); m=np.zeros((H,W),np.float32); m[Z]=masc; Image.fromarray((m*255).astype(np.uint8)).save(sys.argv[4]); print('ok')
