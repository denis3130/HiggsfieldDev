# rifiniture_testa.py IN.png OUT.png CAPELLI_MASC.png : ultimi ritocchi attorno ai capelli nuovi (misure su 3072x4608): la zona nera piatta nella ciocca destra prende le ciocche accanto; via la puntinatura scura sulla lana vicino ai capelli.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, median_filter, label, distance_transform_edt as EDT
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; I=I.copy(); M=np.asarray(Image.open(sys.argv[3]).convert('L'),np.float32)/255; L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# --- zona nera piatta: dove non si legge nessun capello si aggiunge il dettaglio fine della ciocca accanto (spostata di 88 pixel), e un filo di luce
y0,y1,x0,x1=1040,1380,1760,1990; A=I[y0:y1,x0:x1]; Y=A@L; V=I[y0-10:y1-10,x0-88:x1-88]; vy=V@L; fine=lambda Q,s:Q-G(Q,s); dev=lambda Q:np.sqrt(G(fine(Q,4)**2,9)+1e-8); yy,xx=np.mgrid[y0:y1,x0:x1].astype(np.float32)
scuro=1-st(G(Y,2.5),.13,.20); dentro=st(EDT(G(Y,2)<.24),3,16); piatta=1-st(dev(Y),.006,.016); w=G(scuro*dentro*piatta,4)*st(yy,1050,1090)*(1-st(yy,1330,1372))*st(xx,1772,1800)*(1-st(xx,1955,1985)); D=np.stack([fine(V[...,k],7) for k in range(3)],-1).clip(-.05,.07)*st(EDT(G(vy,2)<.22),12,26)[...,None] # il pezzo in prestito deve stare tutto dentro i capelli
I[y0:y1,x0:x1]=A+(D*.95+np.array([.010,.008,.006],np.float32))*w[...,None]; print('zona piatta: pixel',int((w>.3).sum()),'dettaglio',round(float(dev(Y)[w>.3].mean()),4),'->',round(float(dev(I[y0:y1,x0:x1]@L)[w>.3].mean()),4))
# --- puntini scuri sulla lana accanto ai capelli (i capelli, lunghi, restano)
Z=(slice(900,1480),slice(1060,2130)); A=I[Z]; Y=A@L; med=median_filter(Y,11); lana=(med>.33)&(med<.72); p=(med-Y>.040)&lana; lab,n=label(p,np.ones((3,3))); ys,xs=np.nonzero(p); k=lab[ys,xs]; a0=np.full(n+1,1e6); a1=np.zeros(n+1); b0=a0.copy(); b1=a1.copy(); gr=np.bincount(k,minlength=n+1)
np.minimum.at(a0,k,ys); np.maximum.at(a1,k,ys); np.minimum.at(b0,k,xs); np.maximum.at(b1,k,xs); lungo=np.hypot(a1-a0+1,b1-b0+1); via=(lungo<13)&(gr<95); via[0]=False; vicino=st(M[Z],.02,.3); m=G((via[lab]&p).astype(np.float32),1.1).clip(0,.45)/.45*vicino*.75; b=np.stack([median_filter(A[...,c],11) for c in range(3)],-1); I[Z]=A+(b+(A-b).clip(-.03,.05)-A)*m[...,None]; print('puntini scuri tolti',int(via.sum()))
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
