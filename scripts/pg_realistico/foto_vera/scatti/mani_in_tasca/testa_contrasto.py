# testa_contrasto.py IN.png OUT.png CAPELLI_MASC.png [forza] : prima del giro di dettaglio: nei capelli scuri le ciocche che ci sono gia' si leggono di piu' (neri un po' aperti, contrasto fine), cosi' il modello le disegna nitide invece di sfocarle. Non disegna niente di nuovo.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; I=I.copy(); M=np.asarray(Image.open(sys.argv[3]).convert('L'),np.float32)/255; q=float(sys.argv[4]) if len(sys.argv)>4 else 1.; L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
Z=(slice(180,1540),slice(1020,2150)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; b2,b7,b30=G(Y,1.4),G(Y,5.),G(Y,26.)
pelle=np.exp(-(((xx-1586)/150)**2+((yy-660)/225)**2)**4)*st(b2,.22,.34); collo=np.exp(-(((xx-1583)/118)**2)**3)*st(yy,770,815)*(1-st(yy,1060,1100))*st(b7,.16,.27); w=M[Z]*(1-st(b2,.34,.48))*(1-pelle)*(1-collo); w=G(w,1.2)*q
fine=(Y-b7); largo=(b7-b30); nuovo=Y+(fine*1.15+largo*.35).clip(-.05,.07)*w; nuovo=nuovo+.022*w*(1-st(nuovo,.05,.20)); nuovo=np.maximum(nuovo,Y*.45)
c=A-Y[...,None]; tono=np.array([.006,.000,-.005],np.float32); O=nuovo[...,None]+c*(.9+.1*(nuovo/(Y+.02)).clip(.5,1.6))[...,None]+tono*(w*(1-st(nuovo,.10,.30)))[...,None]; I[Z]=A+(O-A)*(w>0)[...,None]
# viso: un filo di nitidezza, perche' qui la testa e' ancora piccola
Zf=(slice(500,900),slice(1420,1755)); yf,xf=np.mgrid[Zf].astype(np.float32); F=I[Zf]; f=np.exp(-(((xf-1586)/128)**2+((yf-680)/165)**2)**3)[...,None]; I[Zf]=F+((F-np.stack([G(F[...,k],1.8) for k in range(3)],-1))*.8).clip(-.05,.05)*f*q
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); h=w>.6; print('media capelli',round(float(Y[h].mean()*255),1),'->',round(float(nuovo[h].mean()*255),1),' dettaglio fine',round(float(fine[h].std()*255),2),'->',round(float((nuovo-G(nuovo,5.))[h].std()*255),2))
