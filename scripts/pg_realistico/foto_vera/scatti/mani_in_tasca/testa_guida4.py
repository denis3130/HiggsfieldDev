# testa_guida4.py IN.png OUT.png : traccia per i due lati del viso (misure su 3072x4608): a sinistra, sopra l'orecchio, i pezzetti «a corteccia» diventano fili continui; a destra il bordo seghettato contro il cielo torna liscio. In cima si spegne una macchia grigiastra.
import sys,os,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from scia import verso,scia,fili
from PIL import Image
from scipy.ndimage import gaussian_filter as G, median_filter as MF
L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; I=I.copy()
# sinistra: dalla tempia alla mandibola, solo i capelli fuori dal viso
Z=(slice(430,820),slice(1220,1450)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; Yl=G(MF(Y,11),1.6); cap=st(.52-Yl,0,.07); dx,dy=verso(Y,(Yl<.48).astype(np.float32),16); centro=1362-(yy-600)*.16
lato=np.where(xx<centro,76.,52.); zona=np.exp(-(((xx-centro)/lato)**4))*st(yy,520,572)*(1-st(yy,708,760)); W=G(cap*zona,4)*cap; A0=np.stack([MF(A[...,c],5) for c in range(3)],-1); chiari=st((A-A0)@L,.03,.07); F0=scia(A+(A0-A)*chiari[...,None],cap,dx,dy,56.); f=F0@L; F=fili(F0,1.7); lum=f.clip(0,.27); F=F*(lum/(f+1e-4))[...,None]; g=lum[...,None]; F=g+(F-g)*.85; I[Z]=A+(F-A)*(W*.92)[...,None]; print('tempia sinistra: pixel',int((W>.5).sum()))
# destra: puntini neri e chiari nell'anello di capelli sopra la spalla
Z=(slice(770,960),slice(1830,1925)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; m=np.stack([MF(A[...,c],5) for c in range(3)],-1); q=np.exp(-(((xx-1875)/38)**4))*st(yy,775,800)*(1-st(yy,925,955)); s=np.abs(A-m)@L; I[Z]=A+(m-A)*(q*st(s,.02,.05))[...,None]
# destra: il contorno contro il cielo
Z=(slice(420,1010),slice(1760,2010)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; dentro=G(Y,3.)<.50; bordo=np.full(Y.shape[0],np.nan,np.float32)
for r in range(Y.shape[0]):
    q=np.nonzero(dentro[r])[0]; bordo[r]=q.max() if len(q) else np.nan
ok=~np.isnan(bordo); righe=np.arange(len(bordo)); bordo=np.interp(righe,righe[ok],bordo[ok]).astype(np.float32); liscio=G(bordo,9.); d=(xx-Z[1].start)-liscio[:,None]; vic=np.exp(-((d-1)/9.)**4)*st(yy,440,480)*(1-st(yy,900,960))
pend=np.gradient(G(bordo,14.)); dx=np.repeat(pend[:,None],Y.shape[1],1).astype(np.float32); n=np.hypot(dx,1); F=scia(A,np.ones_like(Y),dx/n,1/n,30.); I[Z]=A+(F-A)*(vic*.9)[...,None]; print('bordo destro: scarto medio dal liscio',round(float(np.abs(bordo-liscio)[20:540].mean()),2),'pixel')
# cima: la zona grigiastra accanto alla rosa dei capelli si spegne
Z=(slice(235,345),slice(1550,1700)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; q=np.exp(-(((xx-1628)/36)**2+((yy-290)/24)**2)**1.5); k=1-.42*q*st(Y,.15,.30)*(1-st(Y,.45,.62)); I[Z]=A*k[...,None]
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
