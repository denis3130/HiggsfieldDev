# ciocche.py IN.png OUT.png [VISO.png [PUNTE.png]] : prepara i capelli prima di rifarli (misure su 3072x4608). Toglie il «fumo» tra capelli e pelle o lana, disegna le ciocche sul bordo, mette il riflesso del cielo.
# Con altri due nomi salva le maschere: VISO.png (nera sul viso, che resta com'e') e PUNTE.png (per le punte di sinistra: nera sul collo della maglia e in fondo, dove le punte si rifanno da sole).
# E' un disegno di massima: lo rende vero il passaggio dopo (7_capelli.json).
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, grey_dilation, maximum_filter
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; L=np.array([.299,.587,.114],np.float32); R=np.random.default_rng(7)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
inter=lambda P,y:np.interp(y,[p[1] for p in P],[p[0] for p in P])
# --- bordo capelli/pelle e capelli/collo (x al variare di y), a sinistra e a destra della foto
SX=[(1446,540),(1424,580),(1417,620),(1421,660),(1429,700),(1439,740),(1446,780),(1449,820),(1447,860),(1447,900),(1449,950),(1450,1000),(1446,1060)]
DX=[(1737,540),(1744,580),(1745,620),(1740,660),(1731,700),(1722,740),(1716,780),(1715,820),(1717,860),(1717,900),(1713,950),(1708,1000),(1708,1060)]
def netto(P,y0,y1,verso,larg=64): # il passaggio dal nero al chiaro da 45 pixel a una dozzina; un po' d'ombra resta
    x0,x1=int(min(p[0] for p in P)-90),int(max(p[0] for p in P)+90); z=(slice(y0,y1),slice(x0,x1)); A=I[z]; yy,xx=np.mgrid[y0:y1,x0:x1]; Y=G(A@L,1.6); rif=G(grey_dilation(G(Y,4),size=(25,75)),14)+1e-3; r=Y/rif
    d=(xx-inter(P,yy[:,0])[:,None])*verso; w=(1-st(abs(d),larg*.55,larg))*st(yy,y0,y0+30)*(1-st(yy,y1-30,y1))
    n=.13+.87*st(r,.34,.60); n=n*.72+r*.28; I[z]=A*(1+((n/(r+1e-3)).clip(.45,1.9)-1)*w)[...,None]
netto(SX,545,1075,1); netto(DX,545,1075,-1)
# --- pennello: una ciocca = curva morbida con spessore e forza che calano in punta
def curva(P,n=None): # Catmull-Rom
    P=np.asarray(P,np.float32); Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); o=[]
    for i in range(1,len(Q)-2):
        m=max(4,int(np.hypot(*(Q[i+1]-Q[i]))*1.6)); t=np.linspace(0,1,m,endpoint=False)[:,None]; a,b,c,d=Q[i-1:i+3]; o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.vstack(o+[P[-1:]])
def ciocca(P,larg,col,forza,punta=.45,attacco=.08):
    C=curva(P); n=len(C); t=np.linspace(0,1,n); f=forza*st(t,0,attacco)*(1-st(t,1-punta,1)*.85); s=np.maximum(larg*(1-.65*st(t,1-punta,1))/2.35,.5); x0,y0=np.floor(C.min(0)).astype(int)-6; x1,y1=np.ceil(C.max(0)).astype(int)+7
    x0,y0,x1,y1=max(x0,0),max(y0,0),min(x1,W),min(y1,H); M=np.zeros((y1-y0,x1-x0),np.float32); ix,iy=np.floor(C[:,0]).astype(int),np.floor(C[:,1]).astype(int)
    for oy in range(-5,6):
        for ox in range(-5,6):
            X,Yy=ix+ox,iy+oy; k=(X>=x0)&(X<x1)&(Yy>=y0)&(Yy<y1); d2=(X+.5-C[:,0])**2+(Yy+.5-C[:,1])**2; np.maximum.at(M,(Yy[k]-y0,X[k]-x0),(f*np.exp(-d2/(2*s*s)))[k].astype(np.float32))
    z=(slice(y0,y1),slice(x0,x1)); I[z]=I[z]*(1-M[...,None])+np.asarray(col,np.float32)*M[...,None]
NERO=(.050,.049,.054)
def lungo(P,y0,y1,sc,verso,deriva=0,n=5): # ciocca parallela al bordo P, spostata di sc pixel verso la pelle
    ys=np.linspace(y0,y1,n); on=R.normal(0,1.6,n).cumsum()*.8; return [(inter(P,y)+verso*(sc+deriva*(i/(n-1)))+on[i],y) for i,y in enumerate(ys)]
for P,v in ((SX,1),(DX,-1)):
    for _ in range(46): # bordo fatto di ciocche fitte
        a=R.uniform(548,760); b=a+R.uniform(160,330); ciocca(lungo(P,a,min(b,1060),R.normal(-5,5),v,R.normal(0,4)),R.uniform(2.2,4.6),NERO,R.uniform(.55,.95))
    for _ in range(34): a=R.uniform(790,930); ciocca(lungo(P,a,min(a+R.uniform(120,260),1066),R.normal(-3,7),v,R.normal(2,6)),R.uniform(2.,4.4),NERO,R.uniform(.5,.9))
    for _ in range(9): # capelli sottili che dalla massa vanno un poco sulla guancia o sul collo alto e poi rientrano
        a=R.uniform(590,900); l=R.uniform(170,300); m=R.uniform(3,13); ys=[a,a+l*.3,a+l*.6,a+l]; sc=[R.uniform(-16,-9),m*.55,m,m*R.uniform(-.6,.5)]
        if ys[-1]<1064: ciocca([(inter(P,y)+v*(s+R.normal(0,.8)),y) for y,s in zip(ys,sc)],R.uniform(1.1,1.7),(.085,.075,.072),R.uniform(.3,.55),.5,.25)
# --- spalle: al posto dell'alone, capelli lunghi e sottili appoggiati sulla lana
def sbianca(cx,cy,rx,ry,k): # alone -> lana: alza la luce di fondo verso quella della lana vicina, tiene la trama
    y0,y1,x0,x1=int(cy-ry*1.3),int(cy+ry*1.3),int(cx-rx*1.3),int(cx+rx*1.3); z=(slice(y0,y1),slice(x0,x1)); A=I[z]; Y=A@L; yy,xx=np.mgrid[y0:y1,x0:x1]; r=np.sqrt(((xx-cx)/rx)**2+((yy-cy)/ry)**2); w=1-st(r,.6,1.25); b=G(Y,9); rif=np.percentile(Y[(r<1.25)&(Y>.2)],82); g=np.clip(rif/(b+.02),1,2.2); w=w*st(b,.13,.24); I[z]=A*(1+(g-1)*w*k)[...,None]
sbianca(1935,1010,70,95,.75); sbianca(1222,1115,62,95,.7); sbianca(1930,1130,40,60,.5)
for _ in range(11): x=R.uniform(1838,1872); y=R.uniform(985,1060); e=R.uniform(26,78); l=R.uniform(190,330); ciocca([(x-8,y-60),(x,y),(x+e*.55,y+l*.35),(x+e,y+l*.72),(x+e*R.uniform(.7,1.05),y+l)],R.uniform(1.2,2.4),(.065,.063,.068),R.uniform(.4,.75),.5,.3)
for _ in range(10): x=R.uniform(1285,1310); y=R.uniform(1030,1100); e=R.uniform(26,88); l=R.uniform(150,280); ciocca([(x+10,y-60),(x,y),(x-e*.5,y+l*.33),(x-e*.9,y+l*.7),(x-e*R.uniform(.75,1.05),y+l)],R.uniform(1.2,2.4),(.085,.068,.060),R.uniform(.4,.75),.5,.3)
# --- riflesso del cielo: in cima segue i raggi che partono dalla riga, sulle lunghezze segue le ciocche
def rumore(n,ott=(1,.6,.4)): # profilo casuale a una dimensione, 0..1
    o=np.zeros(n); 
    for k,a in enumerate(ott): u=G(R.standard_normal(n),n/(70*3**k)); o+=a*u/u.std()
    return st(o/np.sqrt(sum(a*a for a in ott)),-1.3,1.6)
y0,y1,x0,x1=270,560,1290,1890; z=(slice(y0,y1),slice(x0,x1)); A=I[z]; Y=A@L; yy,xx=np.mgrid[y0:y1,x0:x1].astype(np.float32); th=np.arctan2(xx-1585,(yy-262)*1.15); n=rumore(1400); q=n[((th+1.7)/3.4*1399).clip(0,1399).astype(int)]
yc=372+((xx-1590)/290)**2*88; b=np.exp(-((yy-yc)/40)**2)+.45*np.exp(-((yy-yc+62)/26)**2); cap=1-st(G(Y,2),.20,.32); I[z]=A+(np.array([.92,1.0,1.10],np.float32)*(b*(.10+.95*q**1.6)*.115*cap)[...,None])
def massa(E0,E1,bande,tinta,amp,verso):
    ya,yb=E0[0][1],E0[-1][1]; xa,xb=int(min(p[0] for p in E0))-4,int(max(p[0] for p in E1))+4; z=(slice(ya,yb),slice(xa,xb)); A=I[z]; Y=A@L; yy,xx=np.mgrid[ya:yb,xa:xb].astype(np.float32); l=inter(E0,yy[:,0])[:,None]; r=inter(E1,yy[:,0])[:,None]; u=(xx-l)/(r-l)+.012*np.sin(yy/70); n=rumore(900); q=n[(u*899).clip(0,899).astype(int)]
    s=sum(a*np.exp(-((yy-c-28*np.sin(u*9))/h)**2) for c,h,a in bande); cap=(1-st(G(Y,2),.20,.32))*st(u,.0,.28)*(1-st(u,.86,1.0))*st(yy,ya,ya+110)*(1-st(yy,yb-90,yb)); I[z]=A+np.asarray(tinta,np.float32)*(s*(.06+.94*q**1.7)*(.45+.55*(u if verso>0 else 1-u))*amp*cap)[...,None]
massa([(1752,560),(1750,700),(1735,850),(1725,1000),(1730,1200),(1740,1330)],[(1826,560),(1838,700),(1852,850),(1872,1000),(1900,1200),(1880,1330)],((650,95,1.),(930,120,.8),(1200,100,.55)),(.93,1.0,1.10),.115,1)
massa([(1318,560),(1302,700),(1284,850),(1276,1000),(1262,1200),(1270,1330)],[(1408,560),(1408,700),(1420,850),(1428,1000),(1420,1200),(1400,1330)],((660,90,.7),(960,130,.8),(1200,90,.5)),(1.12,.97,.84),.085,-1)
# --- macchia arancio sotto le punte di sinistra: torna lana al sole
z=(slice(1290,1440),slice(1240,1470)); A=I[z]; Y=A@L; yy,xx=np.mgrid[1290:1440,1240:1470]; c=(A[...,0]-A[...,2])/(Y+.02); w=st(G(c,3),.30,.44)*st(G(Y,2),.14,.26)*st(xx,1244,1275)*(1-st(xx,1430,1466))*st(yy,1294,1320)*(1-st(yy,1405,1438)); I[z]=A+((Y[...,None]*np.array([1.135,.965,.825],np.float32))-A)*(w*.8)[...,None]
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); 
if len(sys.argv)>3: # il viso resta com'e': nero dentro il contorno, a 24 pixel dal bordo dei capelli
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); ya=np.arange(H,dtype=np.float32); l=inter(SX,ya)[:,None]+24; r=inter(DX,ya)[:,None]-24; m=(xx>l)&(xx<r)&(yy>500)&(yy<836-((xx-1586)/150)**2*58); Image.fromarray(((1-G(m.astype(np.float32),7))*255+.5).clip(0,255).astype(np.uint8)).save(sys.argv[3])
if len(sys.argv)>4: m=np.ones((H,W),np.float32)*(1-st(yy,1205,1262)); m[:1094,1458:]=0; Image.fromarray((G(m,6)*255+.5).clip(0,255).astype(np.uint8)).save(sys.argv[4])
print('ok')
