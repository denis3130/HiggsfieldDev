# lana.py IN.png OUT.png [INTERNO.png] : maglia di una tinta e di una trama sola, via gli sbaffi sul collo, bordo interno della ciocca sinistra, piu' qualche dettaglio piccolo (misure su 3072x4608).
import sys,numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G, map_coordinates, maximum_filter, median_filter, distance_transform_edt as EDT
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; L=np.array([.299,.587,.114],np.float32)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def curva(P): # Catmull-Rom
    P=np.asarray(P,np.float32); Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); o=[]
    for i in range(1,len(Q)-2):
        m=max(4,int(np.hypot(*(Q[i+1]-Q[i]))*1.6)); t=np.linspace(0,1,m,endpoint=False)[:,None]; a,b,c,d=Q[i-1:i+3]; o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.vstack(o+[P[-1:]])
def ciocca(P,larg,col,forza,punta=.45,attacco=.08,M8=None):
    C=curva(P); n=len(C); t=np.linspace(0,1,n); f=forza*st(t,0,attacco)*(1-st(t,1-punta,1)*.85); s=np.maximum(larg*(1-.65*st(t,1-punta,1))/2.35,.5); x0,y0=np.floor(C.min(0)).astype(int)-6; x1,y1=np.ceil(C.max(0)).astype(int)+7
    x0,y0,x1,y1=max(x0,0),max(y0,0),min(x1,W),min(y1,H); M=np.zeros((y1-y0,x1-x0),np.float32); ix,iy=np.floor(C[:,0]).astype(int),np.floor(C[:,1]).astype(int)
    for oy in range(-5,6):
        for ox in range(-5,6):
            X,Yy=ix+ox,iy+oy; k=(X>=x0)&(X<x1)&(Yy>=y0)&(Yy<y1); d2=(X+.5-C[:,0])**2+(Yy+.5-C[:,1])**2; np.maximum.at(M,(Yy[k]-y0,X[k]-x0),(f*np.exp(-d2/(2*s*s)))[k].astype(np.float32))
    z=(slice(y0,y1),slice(x0,x1)); M=M if M8 is None else M*M8[z]; I[z]=I[z]*(1-M[...,None])+np.asarray(col,np.float32)*M[...,None]

def timbro(cx,cy,rx,ry,dx,dy,k=1): # copia da (cx+dx,cy+dy), luce portata a quella attorno, bordo sfumato
    y0,y1,x0,x1=cy-ry,cy+ry,cx-rx,cx+rx; S=I[y0+dy:y1+dy,x0+dx:x1+dx].copy(); A=I[y0:y1,x0:x1]; yy,xx=np.mgrid[-ry:ry,-rx:rx]; w=(1-st(np.sqrt((xx/rx)**2+(yy/ry)**2),.5,1))[...,None]*k
    o=(w[...,0]<.25); S=S*(np.median(A[o],0)/np.median(S[o],0)).clip(.7,1.4); I[y0:y1,x0:x1]=A+(S-A)*w
# --- collo alto: lo sbaffo scuro che attraversa le coste, coperto con le stesse coste poco piu' su; sotto il collo lo sbaffo e lo scalino, coperti con lana pulita
timbro(1482,970,34,26,2,-44); timbro(1502,980,22,20,1,-46); timbro(1486,1101,36,24,0,46); timbro(1515,1124,20,36,40,4)
# --- maglia: stessa tinta e stessa trama dappertutto
Z=(slice(1040,1980),slice(1190,2010)); A=I[Z]; Y=A@L
m=Image.new('L',(W,H)); ImageDraw.Draw(m).polygon([(1228,1062),(1228,1560),(1278,1690),(1262,1800),(1236,1862),(1300,1940),(1925,1940),(1948,1800),(1905,1745),(1938,1600),(1968,1400),(1968,1062)],fill=255); M=np.asarray(m,np.float32)[Z]/255
cap=maximum_filter((G(Y,1.5)<.27).astype(np.float32),21); F=st(EDT(M>.5),0,40)*st(EDT(cap<.5),0,14)*(1-st(np.mgrid[Z][0],1866,1938)); M=M*(1-cap); B=lambda v,s:G(v*M,s)/(G(M,s)+1e-4)
gm=(A[...,1]-(A[...,0]+A[...,2])/2)/Y; ca=(A[...,0]-A[...,2])/Y; dg=(B(gm,260)-B(gm,20))*.95; dc=(B(ca,120)-B(ca,20))*.5
N=A+Y[...,None]*np.stack([dc/2-dg/3,dg*2/3,-dc/2-dg/3],-1); N=N*(Y/(N@L))[...,None]
f=Y-B(Y,11); E=np.sqrt(B(f*f,34)); g=(np.median(E[M>.9])*1.05/E).clip(.6,1.7); q=B(Y,7)-B(Y,36); Yn=Y+f*(g-1)-q*.6; yy,xx=np.mgrid[Z]; punte=sum(st(xx,a-16,a+10)*(1-st(xx,b-10,b+16)) for a,b in ((1190,1480),(1650,1965)))*(1-st(yy,1395,1440)); N=N*(1+((Yn/Y).clip(.7,1.35)-1)*(1-punte.clip(0,1)))[...,None]; I[Z]=A+(N-A)*F[...,None] # tra le punte dei capelli solo la tinta
print('tinta verde/magenta sopra %.3f sotto %.3f -> sopra %.3f sotto %.3f'%(*[B(gm,20)[y,440] for y in (160,640)],*[(lambda a:((a[...,1]-(a[...,0]+a[...,2])/2)/(a@L)).mean())(I[1040+y-20:1040+y+20,1610:1650]) for y in (160,640)]))
# --- macchia di sole stretta sulla spalla destra: piu' debole e sfumata
yy,xx=np.mgrid[940:1180,1880:2060]; Zs=(slice(940,1180),slice(1880,2060)); A=I[Zs]; Y=A@L; b=G(Y,26); w=np.exp(-((xx-1966-(1040-yy)*.55)/46)**2-((yy-1040)/78)**2)*st(Y,.45,.62); I[Zs]=A*(1-(1-(b/Y).clip(.6,1))*w*.62)[...,None]
# --- viso: angolo della bocca meno scuro e non verdastro; il capello dritto sulla guancia destra quasi sparisce; riflesso del cielo che passa anche sopra la pupilla
yy,xx=np.mgrid[690:770,1470:1540]; Zv=(slice(690,770),slice(1470,1540)); A=I[Zv]; Y=A@L; w=np.exp(-((xx-1503-(yy-728)*-.12)/11)**2-((yy-731)/22)**2)*st(xx,1478,1490)*(1-st(xx,1509,1514)); rif=G(A,(20,20,0)); T=rif/(rif@L)[...,None]*(Y+(G(Y,16)-Y)*.45)[...,None]; I[Zv]=A+(T-A)*(w*.8)[...,None]
yy,xx=np.mgrid[575:700,1712:1752]; Zg=(slice(575,700),slice(1712,1752)); A=I[Zg]; cx=np.interp(yy,[575,600,640,680,700],[1737,1736.5,1735,1732,1729]); w=(1-st(abs(xx-cx),2.2,5))*st(yy,582,604)*(1-st(yy,650,690)); D=np.stack([np.stack([A[j,:,k] for k in range(3)],-1) for j in range(A.shape[0])]); S=np.stack([(map_coordinates(A[...,k],[yy-575,cx-1712-6],order=1)+map_coordinates(A[...,k],[yy-575,cx-1712+6],order=1))/2 for k in range(3)],-1); I[Zg]=A+(S-A)*(w*.72)[...,None]
for cx,cy in ((1506,560),(1661,561)):
    yy,xx=np.mgrid[cy-8:cy+6,cx-7:cx+8].astype(np.float32); z=(slice(cy-8,cy+6),slice(cx-7,cx+8)); A=I[z]; t=((xx-cx+7)/14)[...,None]; S=A[:,:1]*(1-t)+A[:,-1:]*t; w=np.exp(-((xx-cx)/4.2)**4)*st(yy,cy-7,cy-4)*(1-st(yy,cy-1,cy+2))*.5; I[z]=A+(S-A)*w[...,None]
# --- campo: la foglia secca a forma di baccello diventa uno stelo sottile; la lama verde a macchie gialle si spegne
Z=(slice(3630,4010),slice(510,700)); yy,xx=np.mgrid[Z].astype(np.float32); cx=np.interp(yy,[3630,3660,3800,3870,3960,4010],[613,608,602,600,602,604]); u=((xx-cx)/58).clip(-1,1); k=st(yy,3655,3700)*(1-st(yy,3965,4000)); sx=cx+(xx-cx)*(1+.95*k*(1-u*u)**2); A=I[Z]; I[Z]=np.stack([map_coordinates(A[...,c],[yy-3630,(sx-510)],order=1,mode='nearest') for c in range(3)],-1)
Z=(slice(2455,2690),slice(660,740)); yy,xx=np.mgrid[Z].astype(np.float32); cx=np.interp(yy,[2455,2530,2600,2690],[717,709,698,680]); w=(1-st(abs(xx-cx),9,19))*st(yy,2460,2485)*(1-st(yy,2660,2688)); A=I[Z]; s=G(A,(9,3,0)); Y=(s@L)[...,None]; s=Y+(s-Y)*.62; I[Z]=A+(s*np.array([1.05,1,.93],np.float32)-A)*(w*.8)[...,None]
# --- bordo interno della ciocca sinistra: dove c'era un velo grigio sul collo alto e sul petto, ciocche vere (le rende naturali il passaggio dopo, 10_interno.json)
R=np.random.default_rng(5); CALDO=np.array([1.13,.98,.80],np.float32); CALDO/=CALDO@L; BI=[(1452,836),(1458,880),(1461,920),(1460,960),(1456,1000),(1450,1040),(1446,1080),(1440,1120),(1434,1160),(1428,1210)]; bi=lambda y:np.interp(y,[p[1] for p in BI],[p[0] for p in BI])
Z=(slice(1030,1215),slice(1410,1480)); yy,xx=np.mgrid[Z]; A=I[Z]; Y=A@L; d=xx-bi(yy); w=st(yy,1036,1060)*(1-st(yy,1180,1212))*st(d,-4,6)*(1-st(d,14,30)); I[Z]=A*(1+(np.clip(.42/(G(Y,5)+.02),1,1.7)-1)*w*.8)[...,None] # fuori dal bordo torna lana in luce
def lungo(a,b,sc,n=5): ys=np.linspace(a,b,n); on=R.normal(0,1.1,n).cumsum(); return [(bi(y)+sc+on[i],y) for i,y in enumerate(ys)]
for _ in range(70): a=R.uniform(820,1090); ciocca(lungo(a,min(a+R.uniform(110,240),1215),R.uniform(-34,1)),R.uniform(1.8,4.2),CALDO*R.uniform(.045,.07),R.uniform(.5,.9),.45,.15)
for _ in range(46): a=R.uniform(820,1060); ciocca(lungo(a,min(a+R.uniform(120,260),1210),R.uniform(-62,-5)),R.uniform(1.2,2.8),CALDO*R.uniform(.14,.23),R.uniform(.2,.5),.5,.35)
for _ in range(7): a=R.uniform(850,1040); l=R.uniform(110,200); o=R.uniform(5,14); ciocca([(bi(a)-6,a),(bi(a+l*.35)+o*.6,a+l*.35),(bi(a+l*.7)+o,a+l*.7),(bi(a+l)+o*R.uniform(-.2,.9),a+l)],R.uniform(1,1.5),(.15,.125,.11),R.uniform(.35,.6),.5,.25)
if len(sys.argv)>3: yy,xx=np.mgrid[0:H,0:W]; Image.fromarray(((1-st(xx-bi(yy[:,0])[:,None],10,36))*st(xx,1336,1366)*st(yy,838,868)*(1-st(yy,1196,1232))*255).astype(np.uint8)).save(sys.argv[3]) # dove si incolla il pezzo 10
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
