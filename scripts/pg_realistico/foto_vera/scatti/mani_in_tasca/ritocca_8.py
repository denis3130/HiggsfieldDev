# ritocca_8.py IN.png OUT.png : ultimo passaggio sui capelli (misure su 3072x4608): stessa luce calda del viso su tutta la chioma, via puntini e graffi.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, median_filter, maximum_filter, label, find_objects
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; L=np.array([.299,.587,.114],np.float32)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# --- puntini e graffietti chiari isolati dentro i capelli (il viso e' escluso)
Z=(slice(262,1400),slice(1200,1960)); A=I[Z].copy(); Y=A@L; med=median_filter(Y,size=(61,3)); ecc=Y-med; scuro=(G(Y,6)<.26)&(maximum_filter(G(Y,3),31)<.42); scuro[:6]=False; scuro[470-262:870-262,1425-1200:1750-1200]=False; lab,n=label((ecc>.055)&scuro); tolti=0
for k,s in enumerate(find_objects(lab)):
    h,l=s[0].stop-s[0].start,s[1].stop-s[1].start; e=ecc[s][lab[s]==k+1].max()
    if (h<14 and l<14 and e>.07) or (l>h*1.2 and l>9 and e>.06):
        y0,y1,x0,x1=max(s[0].start-3,0),s[0].stop+3,max(s[1].start-3,0),s[1].stop+3; m=G((lab[y0:y1,x0:x1]==k+1).astype(np.float32),1.2); m=(m/max(m.max(),1e-3)*1.6).clip(0,1)[...,None]; c=np.stack([median_filter(A[max(y0-31,0):y1+31,x0:x1,q],size=(61,1))[y0-max(y0-31,0):][:y1-y0] for q in range(3)],-1); A[y0:y1,x0:x1]+= (c-A[y0:y1,x0:x1])*m; tolti+=1
I[Z]=A
# un graffio chiaro orizzontale attraverso la frangia
Zg=(slice(440,484),slice(1540,1700)); yy,xx=np.mgrid[Zg]; A=I[Zg]; w=st(yy,448,455)*(1-st(yy,467,474))*st(xx,1546,1560)*(1-st(xx,1682,1696)); M=np.stack([median_filter(A[...,k],size=(21,1)) for k in range(3)],-1); e=((A-M)@L); I[Zg]=A+(M-A)*(w*st(e,.006,.03))[...,None]
# --- luce calda: i capelli che sono rimasti freddi prendono la tinta degli altri, a parita' di luce
Z=(slice(230,1480),slice(1160,2010)); A=I[Z]; Y=A@L; Ys=G(Y,1); c=G(A[...,0]-A[...,2],1)/(Ys+.01); v=np.interp(Ys,[.05,.12,.20,.30,.42,.55],[.08,.13,.18,.21,.15,0]); w=(1-st(Ys,.40,.52)); d=(v-c).clip(0,None)*w*.9
N=A+Y[...,None]*np.stack([.5*d,-.158*d,-.5*d],-1); I[Z]=N
# --- ombra un po' azzurra sulla spalla destra, dove i capelli toccano la lana: stessa tinta della maglia
Z=(slice(930,1100),slice(1850,1970)); yy,xx=np.mgrid[Z]; A=I[Z]; Y=A@L; Ys=G(Y,1.5); c=G(A[...,0]-A[...,2],2)/(Ys+.01); w=st(Ys,.24,.32)*(1-st(Ys,.56,.66))*st(yy,935,960)*(1-st(yy,1060,1095))*st(xx,1855,1880)*(1-st(xx,1930,1965)); d=(.245-c).clip(0,None)*w
I[Z]=A+Y[...,None]*np.stack([.5*d,-.158*d,-.5*d],-1)
# --- un capello troppo nero e spesso sul bordo destro, in alto: piu' leggero
Z=(slice(425,505),slice(1780,1850)); yy,xx=np.mgrid[Z].astype(np.float32); cx=np.interp(yy,[425,431,445,460,478,492,505],[1786,1791,1803,1812,1818,1821,1822]); A=I[Z]; Y=A@L; cielo=A[:,-8:].mean(1,keepdims=True); w=st(xx-cx,-3.5,-1)*(1-st(xx-cx,3.5,7))*st(yy,433,446)*(1-st(yy,492,504))*(1-st(Y,.55,.8)); I[Z]=A+(cielo-A)*(w*.5)[...,None]
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('puntini tolti',tolti,'di',n)
