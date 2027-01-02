# testa_guida2.py IN.png OUT.png : altri due aiuti alla traccia della testa (misure su 3072x4608): la tacca in cima si chiude spostando in su i capelli che ci sono (niente disegni), e le due forchette arancio nella ciocca sinistra si coprono con i capelli accanto.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, gaussian_filter1d as G1, map_coordinates as MC, median_filter
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; I=I.copy(); L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# --- cima: contorno misurato colonna per colonna, poi lisciato; la differenza e' di quanto salgono i capelli (e si spegne in 90 pixel)
x0,x1,y0,y1=1440,1760,200,420; A=I[y0:y1,x0:x1]; Y=G(A@L,1.3); cont=np.array([float((np.where((c<.42)&(np.convolve(c<.42,np.ones(9),'same')>7))[0][:1].tolist() or [70])[0]) for c in Y.T]); cont=median_filter(cont,9)
xs=np.arange(x1-x0,dtype=np.float32); fuori=(xs<1536-x0)|(xs>1634-x0); p=np.polyfit(xs[fuori],cont[fuori],4); liscio=np.polyval(p,xs); su=np.minimum(cont-liscio,26).clip(0,None)*st(xs+x0,1520,1550)*(1-st(xs+x0,1622,1652)); su=G1(su,4); print('tacca: al massimo',round(float(su.max()),1),'pixel, colonna',int(su.argmax()+x0))
yy,xx=np.mgrid[0:y1-y0,0:x1-x0].astype(np.float32); d=yy-(cont-su)[None]; giu=su[None]*np.where(d<0,np.clip(1+d/40,0,1),(1-st(d,10,95))); O=np.stack([MC(A[...,k],[yy+giu,xx],order=1,mode='nearest') for k in range(3)],-1); I[y0:y1,x0:x1]=O
# --- forchette arancio: la macchia prende i capelli che ha sopra (stessa ciocca scura), con il bordo sfumato
def copri(cx,cy,rx,ry,dx,dy):
    yy,xx=np.mgrid[int(cy-2*ry):int(cy+2*ry),int(cx-2*rx):int(cx+2*rx)]; w=np.exp(-(((xx-cx)/rx)**2+((yy-cy)/ry)**2)**2)[...,None]; A=I[yy,xx]; V=I[yy+dy,xx+dx]; I[yy,xx]=A+(V-A)*w
for c in ((1383,942,20,17,14,-52),(1357,1076,13,20,16,-46)): copri(*c)
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
