# ritocca_2.py IN.png OUT.png : ritocchi dopo aver rifatto il corpo a zone. Coordinate solo per questa foto, scritte per 2048x3072 (con altre misure si scalano da sole).
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, grey_opening, grey_closing
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; k=W/2048; yy,xx=np.mgrid[:H,:W].astype(np.float32)/k; d=lambda s:max(3,int(round(s*k))|1); L=np.array([.299,.587,.114],np.float32)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def riq(x0,y0,x1,y1,b): return st(xx,x0-b,x0+b)*(1-st(xx,x1-b,x1+b))*st(yy,y0-b,y0+b)*(1-st(yy,y1-b,y1+b))
def zona(x0,y0,x1,y1,m=40): return slice(max(0,int((y0-m)*k)),int((y1+m)*k)),slice(max(0,int((x0-m)*k)),int((x1+m)*k))
# 1) trattini chiari tra i capelli accanto al collo e puntini nei capelli: via tutto cio' che e' chiaro e sottile
for x0,y0,x1,y1,s in ((914,512,962,614,11),(868,690,906,722,9),(868,845,892,900,9),(880,284,925,296,7)):
    z=zona(x0,y0,x1,y1); A=I[z]; o=np.stack([G(grey_opening(A[...,c],d(s)),.7*k) for c in range(3)],-1); w=riq(x0,y0,x1,y1,6)[z]*(1-st(G(A@L,2*k),.3,.42)); I[z]=A+(np.minimum(o,A)-A)*w[...,None]
# 2) il puntino nero sulla cima
z=zona(1040,176,1076,212); A=I[z]; c_=np.stack([G(grey_closing(A[...,c],d(15)),1.2*k) for c in range(3)],-1); w=riq(1046,183,1070,206,5)[z]*(1-st(A@L,.25,.5)); I[z]=A+(np.maximum(c_,A)-A)*w[...,None]
# 3) riflessi dorati nei capelli: restano un riflesso morbido, non porporina
Y=I@L; cap=1-st(G(Y,2.5*k),.30,.44); cal=st(I[...,0]-I[...,2],.03,.12)
for x0,y0,x1,y1,b,ks,ky in ((905,285,1012,372,14,.72,.55),(846,560,942,800,26,.5,.25),(860,360,930,560,20,.4,.15)):
    w=riq(x0,y0,x1,y1,b)*cap*cal; Yl=G(Y,4*k); base=np.minimum(Yl,.085); Yn=Y+( (base+(Y-Yl)*.45) -Y)*w*ky; I=I+((Yn[...,None]+(I-Y[...,None])*(1-ks))-I)*w[...,None]; Y=I@L
# 4) la spalla: il grigio-azzurro accanto ai capelli torna del colore della lana
U=I[...,2]-Y; V=I[...,0]-Y; z0=riq(1225,620,1400,860,14); lan=z0*st(Y,.3,.42)*(1-st(Y,.72,.8)); rif=(xx>1180)&(xx<1380)&(yy>860)&(yy<1060)&(Y>.35)&(Y<.7); u0,v0=np.median((U/Y)[rif]),np.median((V/Y)[rif]); print('lana',u0,v0)
w=lan*st(G(U/Y,4*k)-u0,.02,.09); Un=U+(u0*Y-U)*w; Vn=V+(v0*Y-V)*w; r,b=Vn+Y,Un+Y; g=(Y-.299*r-.114*b)/.587; I=np.where((w>.002)[...,None],np.stack([r,g,b],-1),I)
# 5) puntini arancioni accesi nel grano
for x,y in ((670,1754),(1930,2216)):
    z=zona(x-14,y-14,x+14,y+14,20); A=I[z]; o=np.stack([grey_opening(A[...,c],d(15)) for c in range(3)],-1); w=(1-st(np.hypot(xx-x,yy-y),8,14))[z]; I[z]=A+(np.minimum(o,A)-A)*w[...,None]
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
