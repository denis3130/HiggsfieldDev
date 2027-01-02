# pettine.py IN.png OUT.png [DES.png] : toglie l'effetto parrucca (misure su 3072x4608) prima di rifare cima e ciocca destra (9_parrucca.json):
# cima senza incavo e senza il punto da cui partivano tutte le ciocche, frangia non piatta in basso, lunghezze di destra non parallele, bordo contro il cielo meno liscio, riflesso caldo.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, map_coordinates
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; L=np.array([.299,.587,.114],np.float32); R=np.random.default_rng(11)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
inter=lambda P,y:np.interp(y,[p[1] for p in P],[p[0] for p in P])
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

CALDO=np.array([1.13,.98,.80],np.float32); CALDO/=CALDO@L # colore del riflesso: luce bassa della sera su capelli neri
def rumore(n,ott=(1,.6,.4),passo=70): # profilo casuale a una dimensione, 0..1
    o=np.zeros(n)
    for k,a in enumerate(ott): u=G(R.standard_normal(n),n/(passo*3**k)); o+=a*u/u.std()
    return st(o/np.sqrt(sum(a*a for a in ott)),-1.3,1.6)
# --- 1. frangia: ciocche disegnate lungo i raggi di prima (poi si piegano insieme al resto), anche nella meta' bassa che era nera e piatta
nero0=1-st(G(I@L,2.5),.20,.34) # le ciocche si disegnano solo sopra i capelli
raggio=lambda a,r,c=0:(1583+np.sin(a+c*(r/200)**2)*r,296+np.cos(a+c*(r/200)**2)*r)
for _ in range(210):
    a=np.radians(R.uniform(-58,58)); fine=(R.uniform(500,524)-296)/np.cos(a); i=R.uniform(.15,.62)*fine; f=min(fine,i+R.uniform(70,190)); c=R.normal(0,.05)
    if R.random()<.55: ciocca([raggio(a,q,c) for q in np.linspace(i,f,5)],R.uniform(1.2,3.2),CALDO*R.uniform(.17,.27),R.uniform(.18,.50),.5,.35,nero0)
    else: ciocca([raggio(a,q,c) for q in np.linspace(i,f,5)],R.uniform(1.6,4.2),CALDO*R.uniform(.05,.08),R.uniform(.25,.6),.5,.35,nero0)
# --- 2. cima: il contorno (curva sola, senza incavo) e i capelli che vengono da dietro
Y=G(I@L,1.2); xs=np.r_[1440:1536,1634:1724]; ye=np.array([215+np.argmax(Y[215:430,x]<.5) for x in xs]); p=np.polyfit((xs-1583)/100,ye,4)
Z=(slice(200,640),slice(1290,1890)); yy,xx=np.mgrid[Z].astype(np.float32); yc=np.polyval(p,(xx-1583)/100); cima=np.polyval(p,0)-26; giu=299-cima
r=np.hypot((xx-1583)/1.12,yy-cima); yd=yy+giu*(1-st(r,46,235)) # il punto d'attacco sale dietro il contorno
T=np.stack([map_coordinates(I[...,k],[yd,xx],order=1,mode='nearest') for k in range(3)],-1); th=np.arctan2(xx-1583,yd-296); q=rumore(1400)[((th+1.7)/3.4*1399).clip(0,1399).astype(int)]
buco=np.exp(-((xx-1583)/36)**4); m=np.where(buco>.02,np.maximum(st(yy-yc,5,22),st(yy-yc,-5,5)*buco),st(yy-yc,5,22))*(1-st(yy,470,520)); A=I[Z]; B=A+(T-A)*m[...,None]
# riflesso: un anello di luce che segue la testa, spezzato dalle ciocche; sopra e sotto l'anello un po' piu' scuro
Yb=B@L; capelli=(1-st(G(Yb,2),.24,.40))*st(yy-yc,2,16); an=356+((xx-1583)/150)**2*34; s=np.exp(-((yy-an)/27)**2); B=B*(1-.20*np.exp(-((yy-an+58)/26)**2)*capelli*m)[...,None]; B=B+CALDO*(s*(.12+.88*q**1.5)*.105*capelli*(1-st(abs(xx-1583),150,250)))[...,None]; I[Z]=B
for _ in range(16): # capelli corti che sporgono dalla cima
    x=R.uniform(1490,1680); d=R.choice([-1,1]); l=R.uniform(26,80); h=R.uniform(2,8); Yc=lambda v:np.polyval(p,(v-1583)/100); ciocca([(x,Yc(x)+7),(x+d*l*.35,Yc(x+d*l*.35)-h*.7),(x+d*l*.7,Yc(x+d*l*.7)-h),(x+d*l,Yc(x+d*l)-h*R.uniform(.2,1.2))],R.uniform(1,1.5),(.20,.17,.155),R.uniform(.25,.5),.6,.3)
# --- 3. lunghezze di destra: onda leggera (le ciocche non sono piu' tutte parallele), bordo esterno non liscio, luce dove i capelli girano
ys=np.arange(300,1000); Y=G(I@L,1.2); x0=lambda y:int(np.interp(y,[300,540,760,1000],[1690,1775,1790,1800])); ex=np.array([x0(y)+np.argmax(Y[y,x0(y):2040]>.52) for y in ys],np.float32); ex=G(ex,5); BD=lambda y:np.interp(y,ys,ex)
Z=(slice(310,1360),slice(1660,2000)); yy,xx=np.mgrid[Z].astype(np.float32); e=BD(yy[:,0].clip(300,960))[:,None]; n=G(R.standard_normal(1050),16); n/=n.std(); n2=G(R.standard_normal(1050),42); n2/=n2.std()
vic=np.exp(-((xx-e)/26)**2)*st(yy,330,400)*(1-st(yy,880,950)); dx=(n*1.5+n2*2.2)[:,None]*vic
u=st(xx,1735,1775)*(1-st(xx-e,-34,-8)); dx=dx+(4.6*np.sin((yy-560)/58+(xx-1700)/30)+2.5*np.sin((yy-500)/31-(xx-1700)/17))*u*st(yy,560,700)*(1-st(yy,1180,1300))
I[Z]=np.stack([map_coordinates(I[...,k],[yy,xx+dx],order=1,mode='nearest') for k in range(3)],-1)
Z=(slice(520,1330),slice(1700,1920)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; q=rumore(900,passo=26)[((xx-1700+5*np.sin((yy-560)/58))/220*899).clip(0,899).astype(int)]; cap=(1-st(G(Y,2),.20,.34))
s=np.exp(-((yy-650-18*np.sin(xx/23))/72)**2)+.9*np.exp(-((yy-985-22*np.sin(xx/19))/66)**2)+.5*np.exp(-((yy-1190)/70)**2); I[Z]=A+CALDO*(s*(.05+.95*q**1.7)*.10*cap*st(xx,1735,1770))[...,None]
for _ in range(13): # capelli che escono dal bordo e rientrano o si perdono nel cielo
    y=R.uniform(330,800); l=R.uniform(90,210); o=R.uniform(2,13); g=R.uniform(-.5,1.); ciocca([(BD(y)-9,y),(BD(y+l*.3)+o*.35,y+l*.3),(BD(y+l*.65)+o,y+l*.65),(BD(min(y+l,955))+o*g,y+l)],R.uniform(1.0,1.5),(.17,.14,.125),R.uniform(.25,.5),.55,.3)
# --- 4. tinta: i capelli neri prendono la luce calda che hanno gia' viso e maglia (la luce resta com'e', cambia solo il colore di quelli troppo freddi)
Z=(slice(230,1480),slice(1160,2010)); A=I[Z]; Y=A@L; c=(A[...,0]-A[...,2])/(Y+.01); v=np.interp(Y,[.05,.12,.20,.30,.42,.55],[.08,.13,.18,.21,.15,0]); w=st(v-c,0,.06)*(1-st(Y,.40,.52)); d=np.maximum(v,c)
N=Y[...,None]*np.stack([1+.5*d,1-.158*d,1-.5*d],-1); I[Z]=A+(N-A)*(w*.9)[...,None]
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
if len(sys.argv)>3: # dove si incolla la ciocca destra rifatta: sui capelli, non sul collo della maglia (li' il modello sposta la piega)
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); b=np.interp(yy[:,0],[780,820,860,900,950,1000,1060,1100],[1690,1704,1712,1712,1709,1704,1703,1700])[:,None]; Image.fromarray((np.maximum(st(xx-b,-12,8),1-st(yy,780,815))*255).astype(np.uint8)).save(sys.argv[3])
