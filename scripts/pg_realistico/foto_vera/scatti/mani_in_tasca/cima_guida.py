# cima_guida.py IN.png OUT.png : guida per rifare la cima: via la tacca, il ciuffetto dritto e la macchia arancio sulla riga; i capelli partono dal contorno e si aprono a raggiera. Poi ci passa il modello.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, gaussian_filter1d as G1, map_coordinates as MC
L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); I=(np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255).copy(); r=np.random.default_rng(11)
Z=(slice(196,440),slice(1440,1770)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; cx,cy=1601.,236.
# contorno: una curva sola, appena irregolare
xr=xx[0]; top=248.5+((xr-1603)/100)**2*26+G1(r.normal(0,1,xr.size),5)*1.6+G1(r.normal(0,1,xr.size),1.6)*.9; centro=np.exp(-((xr-1602)/46)**4); dentro=st(yy-top[None,:],-1.6,3.2)
# raggiera: fili sottili lungo i raggi, larghezze diverse
ang=np.arctan2(xx-cx,yy-cy); R=np.hypot(xx-cx,yy-cy); n=6000; u=(ang/np.pi+1)/2*(n-1); filo=lambda s:(lambda v:v/v.std())(G1(r.normal(0,1,n),s)); pr=lambda f,o:np.interp(u+o,np.arange(n),f); o=np.sin(R/17+ang*3)*3.+np.sin(R/41-ang*5)*5.
F=.55*pr(filo(5.),o)+.50*pr(filo(12.),o*.7)+.40*pr(filo(30.),o*.4); F*=(.75+.25*np.sin(R/23+pr(filo(40.),0)*2))
capelli=np.stack([np.median(A[78:120,60:270,c]) for c in range(3)]); lucido=np.exp(-((yy-top[None,:]-19)/15)**2)*.030+np.exp(-((yy-top[None,:]-70)/40)**2)*.006
B=(capelli[None,None,:]*.98+lucido[...,None]*np.array([.97,1.,1.04],np.float32))*(1+.13*F.clip(-2,2.4))[...,None]
cielo=np.stack([G(A[...,c]*(Y>.74),14.)/(G((Y>.74).astype(np.float32),14.)+1e-3) for c in range(3)],-1)
# il ciuffetto dritto in mezzo torna cielo, poi si posa la cima nuova
v=np.exp(-((xx-1601)/15)**4)*(1-st(yy,258,268))*st(yy,214,228); A=A+(cielo-A)*v[...,None]
zona=centro[None,:]*(1-st(yy,292,334)); zona=G(zona,3.)*dentro; I[Z]=A+(B-A)*(zona.clip(0,1)*.94)[...,None]
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
