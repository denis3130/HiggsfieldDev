# ritocca_4.py IN.png OUT.png : capelli, dopo gli occhi (misure su 3072x4608): il rosso-arancio sul lato del sole diventa bruno scuro, via i puntini chiari.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, grey_opening, maximum_filter
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; L=np.array([.299,.587,.114],np.float32)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
X0,X1,Y0,Y1=1180,1500,760,1420; z=(slice(Y0,Y1),slice(X0,X1)); A=I[z].copy(); yy,xx=np.mgrid[Y0:Y1,X0:X1]; Y=A@L
lana=(G(Y,5)>.36).astype(np.float32); via=1-G(maximum_filter(lana,9),4) # non tocca la maglia ne' il cielo
cal=st(G(A[...,0]-A[...,2],2),.02,.09); w=via*cal*st(xx,1185,1215)*(1-st(xx,1440,1495))*st(yy,765,840)*(1-st(yy,1330,1415))
I[z]=A+((Y[...,None]*.9+(A-Y[...,None])*.38)-A)*(w*.9)[...,None]
# bordo illuminato a sinistra: resta caldo ma meno arancione
A=I[z].copy(); Y=A@L; b=st(G(Y,2),.12,.2)*(1-st(G(Y,2),.5,.62))*st(A[...,0]-A[...,2],.10,.2)*st(yy,830,880)*(1-st(yy,1090,1130))*(1-st(xx,1320,1345))*st(xx,1235,1262); I[z]=A+((Y[...,None]+(A-Y[...,None])*.45)-A)*(G(b,1.5)*.9)[...,None]
# puntini chiari isolati dentro i capelli
for x0,x1,y0,y1 in ((1230,1480,560,1420),(1700,1960,560,1420)):
    z=(slice(y0,y1),slice(x0,x1)); A=I[z].copy(); Y=A@L; o=np.stack([grey_opening(A[...,c],7) for c in range(3)],-1); d=Y-o@L; iso=(G((d>.10).astype(np.float32),5)<.16)*(d>.07)*(G(Y,8)<.24); w=np.clip(G(maximum_filter(iso.astype(np.float32),5),1)*1.3,0,1); Yy,Xx=np.mgrid[y0:y1,x0:x1]; w=w*st(Xx,x0+2,x0+24)*(1-st(Xx,x1-24,x1-2))*st(Yy,y0+2,y0+24)*(1-st(Yy,y1-24,y1-2)); I[z]=A+(np.minimum(o,A)-A)*w[...,None]; print('puntini',int(iso.sum()))
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
