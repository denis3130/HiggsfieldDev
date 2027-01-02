# ritocca_3.py IN.png OUT.png : ritocchi dopo la testa (misure su 3072x4608). Via i fili dorati dalla frangia: al loro posto la parte destra della frangia, specchiata.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, grey_opening, maximum_filter
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; L=np.array([.299,.587,.114],np.float32)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def riq(x0,y0,x1,y1,b,m=0): # maschera morbida nel rettangolo [x0-m..x1+m]
    X=np.arange(x0-m,x1+m)[None]+.5; Y=np.arange(y0-m,y1+m)[:,None]+.5; return (st(X,x0-b,x0+b)*(1-st(X,x1-b,x1+b))*st(Y,y0-b,y0+b)*(1-st(Y,y1-b,y1+b)))[...,None].astype(np.float32)
# 1) frangia: copia specchiata rispetto a x=1590, tinta adattata al colore di fondo che c'e' attorno
x0,y0,x1,y1,m,asse=1394,448,1514,524,24,1590; z=(slice(y0-m,y1+m),slice(x0-m,x1+m)); s=I[y0-m:y1+m,2*asse-(x1+m):2*asse-(x0-m)][:,::-1].copy()
A=I[z].copy(); s=s*.96; I[z]=A+(s-A)*riq(x0,y0,x1,y1,12,m)
# 2) graffi chiari e puntini tra i capelli
for x0,y0,x1,y1,d in ((1352,498,1432,522,7),(1440,526,1466,540,7),(1422,392,1438,406,7),(1396,584,1410,598,7),(1546,440,1566,450,5),(1572,452,1582,462,5)):
    z=(slice(y0-20,y1+20),slice(x0-20,x1+20)); A=I[z].copy(); o=np.stack([G(grey_opening(A[...,c],d),.8) for c in range(3)],-1); I[z]=A+(np.minimum(o,A)-A)*riq(x0,y0,x1,y1,4,20)
# 3) capelli a sinistra del viso: il rosso-ruggine diventa bruno scuro
z=(slice(520,1480),slice(1260,1480)); A=I[z]; Y=A@L; cap=1-st(G(Y,3),.28,.42); cal=st(G(A[...,0]-A[...,2],2),.03,.10)
yy,xx=np.mgrid[520:1480,1260:1480]; pelle=(G(A[...,0],2)>.38).astype(np.float32)*((xx>1390)|(yy>900)); via=1-np.clip(G(maximum_filter(pelle,31),6),0,1); w=(cap*cal*via*st(xx,1262,1290)*(1-st(xx,1440,1478))*st(yy,522,560)*(1-st(yy,1400,1478)))[...,None]; I[z]=A+((Y[...,None]*.92+(A-Y[...,None])*.45)-A)*w*.85
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
