# ritocca_5.py IN.png OUT.png : ritocchi lontano dal viso (misure su 3072x4608): via le cose strane per terra, anca e ginocchio piu' lisci, capelli in cima senza verde, ombra dei capelli sulla lana calda.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, map_coordinates, maximum_filter
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; L=np.array([.299,.587,.114],np.float32)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def timbro(cx,cy,rx,ry,dx,dy,b=.35,tinta=.7,sp=0): # copia un pezzo vicino sopra la macchia, bordo morbido; il colore si accorda a quello dell'anello attorno
    m=int(max(rx,ry)*1.5)+6; yy,xx=np.mgrid[cy-m:cy+m,cx-m:cx+m]; r=np.sqrt(((xx-cx)/rx)**2+((yy-cy)/ry)**2); w=(1-st(r,1-b,1+b))[...,None].astype(np.float32); an=(r>1.1)&(r<1.5)
    z=(slice(cy-m,cy+m),slice(cx-m,cx+m)); s=I[cy+dy-m:cy+dy+m,cx+dx-m:cx+dx+m].copy(); s=s[:,::-1] if sp else s; d=(np.median(I[z][an],0)-np.median(s[r<1.1],0))*tinta; I[z]=I[z]*(1-w)+(s+d).clip(0,1)*w
# cose strane per terra
timbro(2424,4014,30,42,-180,56); timbro(2486,4034,30,26,-225,60,sp=1); timbro(1367,4107,13,11,-34,6)
timbro(631,4058,12,16,62,34); timbro(648,4089,19,16,56,10); timbro(350,4440,48,26,-6,-66); timbro(352,4408,46,12,0,-52)
timbro(2924,3200,62,54,-144,170,tinta=.35); timbro(2892,3325,26,26,-52,44,tinta=.8)
timbro(2284,4116,52,42,-88,24); timbro(2341,4094,48,42,-124,42,sp=1) # scarabocchio scuro accanto allo stivale
for x,y in ((290,4248),(316,4251),(342,4244),(367,4232),(392,4214)): timbro(x,y,21,18,0,-45,tinta=.5) # archetto scuro tra gli steli
for x in range(332,505,22): timbro(x,4020,19,17,0,36,tinta=.5) # il bastoncino orizzontale finisce dietro la foglia
timbro(2306,4504,19,26,22,-72) # punta della suola che si sfoglia
timbro(2223,4238,28,16,76,-14) # sassolino bianco a pillola
# anca: il rigonfiamento rientra un poco (spostamento morbido verso sinistra)
y0,y1,x0,x1=2240,2680,1780,2200; yy,xx=np.mgrid[y0:y1,x0:x1].astype(np.float32); D=sum(a*np.exp(-((xx-cx)/sx)**2-((yy-cy)/sy)**2) for a,cx,cy,sx,sy in ((26,2000,2474,62,50),(11,1968,2375,48,34))); D-=7*np.exp(-((xx-1965)/46)**2-((yy-2412)/17)**2)+5*np.exp(-((xx-1996)/46)**2-((yy-2548)/20)**2)
P=I[y0:y1,x0:x1].copy(); I[y0:y1,x0:x1]=np.stack([map_coordinates(P[...,c],[yy-y0,xx-x0+D],order=1,mode='nearest') for c in range(3)],-1)
z=(slice(3110,3185),slice(1560,1735)); A=I[z]; Y=A@L; yy,xx=np.mgrid[3110:3185,1560:1735]; c=(A[...,0]-A[...,2])/(Y+.02); w=st(c,.25,.5)*st(xx,1562,1590)*(1-st(yy,3168,3184))*st(yy,3112,3126); I[z]=A+(Y[...,None]*.97+(A-Y[...,None])*.42-A)*G(w,1)[...,None]
y0,y1,x0,x1=3160,3680,1620,2260; yy,xx=np.mgrid[y0:y1,x0:x1].astype(np.float32); D=15*np.exp(-((xx-2146)/52)**2-((yy-3322)/46)**2)-5*np.exp(-((xx-2136)/50)**2-((yy-3400)/40)**2)+13*np.exp(-((xx-1778)/46)**2-((yy-3462)/78)**2)-8*np.exp(-((xx-1738)/46)**2-((yy-3318)/66)**2)
P=I[y0:y1,x0:x1].copy(); I[y0:y1,x0:x1]=np.stack([map_coordinates(P[...,c],[yy-y0,xx-x0+D],order=1,mode='nearest') for c in range(3)],-1)
# capelli in cima: neri con un filo di freddo, senza verde
y0,y1,x0,x1=250,640,1230,1960; A=I[y0:y1,x0:x1]; Y=A@L; yy,xx=np.mgrid[y0:y1,x0:x1]; w=(1-st(G(Y,2),.24,.36))*(1-st(G(A[...,0]-A[...,2],3),.02,.07))*(1-st(yy,540,636)); I[y0:y1,x0:x1]=A+(Y[...,None]*np.array([.985,1.0,1.045],np.float32)-A)*(w*.85)[...,None]
# lana accanto ai capelli: l'ombra e' grigia, torna del colore della maglia
y0,y1,x0,x1=880,1560,1040,2080; A=I[y0:y1,x0:x1]; Y=A@L; yy,xx=np.mgrid[y0:y1,x0:x1]; lana=np.array([.655,.560,.480],np.float32); lana/=lana@L
w=st(G(Y,1.5),.13,.24)*(1-st(G(Y,1.5),.50,.62))*(1-st(G(A[...,0]-A[...,2],3)/(G(Y,3)+.02),.20,.34))*st(yy,884,940)*(1-st(yy,1480,1556))*st(xx,1044,1100)*(1-st(xx,2010,2076)); w*=1-st(G((A[...,2]>.62).astype(np.float32),6),.05,.3)
I[y0:y1,x0:x1]=A+(Y[...,None]*lana-A)*(G(w,1)*.75)[...,None]
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
