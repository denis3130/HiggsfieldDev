# ritocca_6.py IN.png OUT.png VISO.png [FINE.png] : capelli appena rifatti (misure su 3072x4608):
# alza i toni solo sui capelli (restano neri, ma le ciocche si leggono), pulisce il bordo destro contro il cielo, aggiunge due o tre capelli sottili davanti alla mascella.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, gaussian_filter1d as G1, map_coordinates
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; L=np.array([.299,.587,.114],np.float32); V=np.asarray(Image.open(sys.argv[3]).convert('L'),np.float32)/255; R=np.random.default_rng(11)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
inter=lambda P,y:np.interp(y,[p[1] for p in P],[p[0] for p in P])
SX=[(1446,540),(1424,580),(1417,620),(1421,660),(1429,700),(1439,740),(1446,780),(1449,820),(1447,860),(1447,900),(1449,950),(1450,1000),(1446,1060)]
DX=[(1737,540),(1744,580),(1745,620),(1740,660),(1731,700),(1722,740),(1716,780),(1715,820),(1717,860),(1717,900),(1713,950),(1708,1000),(1708,1060)]
# --- bordo destro contro il cielo: via i puntini chiari e la seghettatura, lisciando lungo la caduta dei capelli
y0,y1,x0,x1=540,945,1780,1910; P=I[y0:y1,x0:x1].copy(); Y=G(P@L,1.2); e=np.array([x1-x0-1-np.argmax((r<.5)[::-1]) for r in Y],np.float32); e=G1(np.clip(e,20,110),14,mode='nearest'); yy,xx=np.mgrid[0:y1-y0,0:x1-x0].astype(np.float32); d=xx-e[:,None]
S=[]
for k in range(-27,28,3): q=np.clip(yy+k,0,y1-y0-1); S.append(np.stack([map_coordinates(P[...,c],[q,d+e[q.astype(int)]],order=1,mode='nearest') for c in range(3)],-1))
M=np.median(np.stack(S),0); w=(st(d,-20,-9)*(1-st(d,14,30)))*st(yy,0,30)*(1-st(yy,y1-y0-40,y1-y0-4)); I[y0:y1,x0:x1]=P+(M-P)*(w*.92)[...,None]
# --- graffietti e puntini chiari isolati dentro i capelli: coperti con quello che hanno attorno
from scipy.ndimage import median_filter, maximum_filter, label
y0,y1,x0,x1=250,1440,1212,1968; z=(slice(y0,y1),slice(x0,x1)); A=I[z]; Y=A@L; md=median_filter(Y,15); big=median_filter(Y,41); iso=((Y-md)>.045)&(big<.15)&(V[z]>.5); lab,n=label(maximum_filter(iso,3)); q=np.zeros(n+1,bool); ecc=Y-md
for i in range(1,n+1): # solo i punti brillanti e i graffietti di traverso: le ciocche chiare che scendono restano, e anche la lana che si vede tra le punte di destra
    yy,xx=np.nonzero(lab==i); h,l=np.ptp(yy)+1,np.ptp(xx)+1; q[i]=(ecc[yy,xx].max()>.085 and h<30) or (h<14 and l<14 and (ecc[yy,xx].max()>.08 or xx.mean()+x0<1600 or yy.mean()+y0<955)) or (l>h*1.1 and l>9)
w=np.clip(G(maximum_filter(q[lab].astype(np.float32),3),1)*1.3,0,1); I[z]=A+(np.stack([median_filter(A[...,k],size=(61,3)) for k in range(3)],-1)-A)*w[...,None]; print('graffietti tolti',int(q.sum()),'di',n)
# --- un graffio orizzontale chiaro a sinistra, troppo debole per il filtro qui sopra
z=(slice(926,962),slice(1352,1428)); A=I[z]; yy,xx=np.mgrid[926:962,1352:1428]; w=st(xx,1356,1368)*(1-st(xx,1412,1424))*st(yy,930,938)*(1-st(yy,950,958)); I[z]=A+(np.stack([median_filter(A[...,k],size=(23,1)) for k in range(3)],-1)-A)*w[...,None]
# --- toni: la media locale dei capelli sale, le ciocche si staccano; nelle fessure resta nero
y0,y1,x0,x1=236,1424,1212,1968; z=(slice(y0,y1),slice(x0,x1)); A=I[z]; Y=A@L; yy,xx=np.mgrid[y0:y1,x0:x1].astype(np.float32)
c=(A[...,0]-A[...,2])/(Y+.03); wc=(Y<.20)*(1-st(G(c,2),.55,.85)); v=V[z]; wc=wc*(v>.5); n=G(wc.astype(np.float32),12)+1e-4; m=G(Y*wc,12)/n
T=np.interp(m*255,(0,8,12,16,22,29,39,55,80),(0,13,20,27,33,39,46,59,82))/255; g=T/(m+1e-4)
ins=(xx>inter(SX,yy[:,0])[:,None]+12)&(xx<inter(DX,yy[:,0])[:,None]-12)&(yy>800)&(yy<1078) # il collo e la sua ombra non si toccano
a=(1-st(Y,m+.05,m+.33))*st(n,.06,.28)*v*(1-G(ins.astype(np.float32),5)); pelle=G(((c>.50)&(Y>.24)).astype(np.float32),5); a=a*(1-st(pelle,.06,.42)) # vicino alla pelle non si schiarisce: niente filo grigio attorno al viso
a=a*st(yy,y0,y0+14)*(1-st(yy,y1-40,y1))
Y2=T+(Y-m)*g*1.22; Y2=np.maximum(Y2,Y*.9); B=A*((Y+(Y2-Y)*a)/(Y+1e-4))[...,None]; Yb=B@L # colore: nero vero, appena freddo dove guarda il cielo, appena caldo dal lato del sole
caldo=1-st(xx,1300,1470); tin=np.stack([1+.13*caldo-.012*(1-caldo),np.ones_like(caldo),1-.15*caldo+.02*(1-caldo)],-1); tin/=(tin@L)[...,None]; I[z]=B+(Yb[...,None]*tin-B)*(a*.55*(1-st(Y,m+.02,m+.10)))[...,None]
# --- pochi capelli sottili davanti alla mascella, diversi dai due lati
def ciocca(P,larg,col,forza):
    P=np.asarray(P,np.float32); Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); o=[]
    for i in range(1,len(Q)-2): t=np.linspace(0,1,max(4,int(np.hypot(*(Q[i+1]-Q[i]))*1.6)),endpoint=False)[:,None]; a,b,c,d=Q[i-1:i+3]; o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    C=np.vstack(o); t=np.linspace(0,1,len(C)); f=forza*st(t,0,.15)*(1-st(t,.6,1)*.9); s=np.maximum(larg*(1-.5*st(t,.5,1))/2.35,.5)
    for oy in range(-4,5):
        for ox in range(-4,5):
            X=np.floor(C[:,0]).astype(int)+ox; Yq=np.floor(C[:,1]).astype(int)+oy; M[Yq,X]=np.maximum(M[Yq,X],f*np.exp(-((X+.5-C[:,0])**2+(Yq+.5-C[:,1])**2)/(2*s*s)))
    return col
M=np.zeros((H,W),np.float32)
ciocca([(1426,648),(1436,690),(1450,735),(1461,775),(1462,815)],1.5,None,.42); ciocca([(1431,668),(1441,712),(1452,752),(1458,790),(1455,850),(1462,905)],1.3,None,.34); ciocca([(1724,716),(1714,752),(1706,792),(1704,838),(1698,900)],1.4,None,.36)
I=I*(1-M[...,None])+np.array([.10,.085,.08],np.float32)*M[...,None]
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2])
if len(sys.argv)>4: # dove si incollano le punte di sinistra rifatte: sui capelli e poco attorno, cosi' la trama della lana cambia lungo i capelli e non lungo una riga dritta
    Y=G(I@L,2); d=np.zeros((H,W),np.float32); d[1060:1420,1196:1500]=(Y[1060:1420,1196:1500]<.25); d=maximum_filter(d,61); Image.fromarray((G(d,15).clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[4])
print('ok')
