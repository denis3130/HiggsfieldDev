# occhi_cielo.py IN.png OUT.png [quanto] : il riflesso del cielo chiaro nella meta' alta delle iridi (davanti a lei c'e' un campo aperto), piu' un punto di luce piccolo. Misure su 3072x4608. Non cambia forma ne' direzione degli occhi.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; I=I.copy(); q=float(sys.argv[3]) if len(sys.argv)>3 else 1.; L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
for nome,(cx,cy,r) in {'sinistro':(1504.5,560.5,15.5),'destro':(1664.5,558.5,15.5)}.items():
    Z=(slice(int(cy)-26,int(cy)+27),slice(int(cx)-30,int(cx)+31)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L
    iride=1-st(np.hypot(xx-cx,yy-cy),r-3.5,r+.5); ciglia=st(G(Y,.7),.085,.15) # le ciglia restano davanti al riflesso
    cielo=iride*ciglia*st(cy+1.5-yy,-2.5,5.5)*st(yy,cy-r+1.5,cy-r+5.5); lum=.085*cielo*q; A2=A+lum[...,None]*np.array([1.,1.,.98],np.float32)
    pu=np.exp(-(((xx-(cx-4.2))/2.3)**2+((yy-(cy-5.2))/1.5)**2))*(.35+.65*ciglia); A2=A2+(np.array([.80,.80,.80],np.float32)-A2)*(pu*.55*q)[...,None]
    basso=iride*ciglia*st(yy,cy+2,cy+8); A2=A2*(1+.22*q*basso)[...,None]; I[Z]=A2; print(nome,'iride',round(float(Y[iride>.5].mean()),3),'->',round(float((A2@L)[iride>.5].mean()),3))
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2])
