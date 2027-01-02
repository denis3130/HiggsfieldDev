# ritocca_1.py IN.png OUT.png : piccoli ritocchi a mano sulla base 1024x1536, prima di rifare i particolari. Le coordinate valgono solo per questa foto.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, grey_opening, map_coordinates
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; yy,xx=np.mgrid[:H,:W].astype(np.float32); R=np.random.default_rng(3)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def polilinea(P): # distanza con segno (+ sopra/sinistra del verso di marcia) e punto piu' vicino
    P=np.asarray(P,np.float32); D=np.full((H,W),1e9,np.float32); S=np.zeros_like(D); QX=np.zeros_like(D); QY=np.zeros_like(D); NX=np.zeros_like(D); NY=np.zeros_like(D)
    for (ax,ay),(bx,by) in zip(P[:-1],P[1:]):
        dx,dy=bx-ax,by-ay; t=np.clip(((xx-ax)*dx+(yy-ay)*dy)/(dx*dx+dy*dy),0,1); px,py=ax+t*dx,ay+t*dy; d=np.hypot(xx-px,yy-py); m=d<D; l=np.hypot(dx,dy)
        D[m]=d[m]; QX[m]=px[m]; QY[m]=py[m]; NX[m]=dy/l; NY[m]=-dx/l; S[m]=np.sign((xx-px)*dy/l-(yy-py)*dx/l)[m]
    return D,S,QX,QY,NX,NY
def dentro(P): # poligono pieno con bordo morbido
    from PIL import ImageDraw
    m=Image.new('L',(W,H)); ImageDraw.Draw(m).polygon([tuple(p) for p in P],fill=255); return np.asarray(m,np.float32)/255
def leggi(A,x,y): return np.stack([map_coordinates(A[...,c],[y,x],order=1,mode='nearest') for c in range(3)],-1)
# 1) il filo nero che ricalca la spalla: al suo posto il passaggio morbido lana -> cielo
D,S,QX,QY,NX,NY=polilinea([(623,314.5),(632,318.5),(645,322),(657,325.5),(669,330.5),(681,337.5),(690,346),(696,353),(700,360),(703,366),(706,373)])
b=leggi(I,QX-6.5*NX,QY-6.5*NY); a=leggi(I,QX+6.5*NX,QY+6.5*NY); k=st(S*D,-2.5,1.5)[...,None]; n=b+(a-b)*k+R.normal(0,.008,(H,W,1)); w=(1-st(D,3.4,5.4))*(1-st(yy,366,373))*st(xx,626,633); I=I+(n-I)*w[...,None]
# 2) puntini bianchi nei capelli e scheggia chiara tra manica e busto
for x,y,r,s in ((472.9,234.4,6,7),(458.4,203.7,6,7),(594,225,6,7),(659,565,10,13)):
    o=np.stack([grey_opening(I[...,c],s) for c in range(3)],-1); w=(1-st(np.hypot(xx-x,yy-y),r*.7,r*1.25))[...,None]; I=I+(o-I)*w
# 3) frangia piena: le ciocche di destra copiate sopra l'apertura in mezzo, con le punte irregolari
dx=36; src=np.roll(I,-dx,1); fine=171+2.6*np.interp(np.arange(W),np.arange(0,W,3),R.normal(0,1,len(np.arange(0,W,3))))+1.5*np.interp(np.arange(W),np.arange(0,W,9),R.normal(0,1,len(np.arange(0,W,9))))
w=st(yy,122,140)*(1-st(yy,fine[None]-2.5,fine[None]+2))*st(xx,506,512)*(1-st(xx,543,549)); I=I+(src-I)*w[...,None]
# 4) jeans: le macchie grigio-viola diventano denim scolorito normale
Y=I@np.array([.299,.587,.114],np.float32); U=I[...,2]-Y; V=I[...,0]-Y; j=(xx>352)&(xx<722)&(yy>672)&(yy<1365); ok=j&(U>.06)&(V<-.05)&(Y>.1)&(Y<.5); pu=np.polyfit(Y[ok],U[ok],2); pv=np.polyfit(Y[ok],V[ok],2); print('denim',ok.sum())
sx=[(383.5,712),(373,754),(367.7,782.5),(358.5,822.9),(364.5,859.7),(371.5,894.9),(382,951),(387,1007),(396,1070)]
z1=G(dentro(sx+[(455,1070),(470,960),(472,860),(470,790),(455,757),(420,745),(395,738)]),1.2); z2=G(dentro([(590,950),(655,950),(668,1100),(600,1100)]),8); z=np.maximum(z1,z2)
YL=G(Y,9); ref=np.array([np.median(Y[y][ok[y]]) if ok[y].sum()>20 else np.nan for y in range(H)]); ref=G(np.interp(np.arange(H),np.where(~np.isnan(ref))[0],ref[~np.isnan(ref)]),25)[:,None]
dev=np.hypot(U-np.polyval(pu,np.clip(Y,.1,.5)),V-np.polyval(pv,np.clip(Y,.1,.5))); w=G(st(dev,.025,.07),2)*z*(1-st(V,.16,.24)); Yn=Y-.62*np.maximum(YL-ref-.035,0)*w; tu,tv=np.polyval(pu,np.clip(Yn,.1,.5)),np.polyval(pv,np.clip(Yn,.1,.5))
Un=U+(tu*.92-U)*w*.9; Vn=V+(tv*.92-V)*w*.9; rr,bb=Vn+Yn,Un+Yn; gg=(Yn-.299*rr-.114*bb)/.587; N=np.stack([rr,gg,bb],-1); I=np.where((w>.002)[...,None],N,I)
# 5) gli stivali pesano sul terreno: ombra stretta sotto le suole
om=np.zeros((H,W),np.float32)
for P,f,l in (([(447,1476),(456,1484),(470,1490),(485,1492.5),(503,1489),(516,1483),(524,1476)],.55,5),([(597,1471),(606,1478),(618,1483),(630,1486),(640,1484),(647,1479.5)],.6,5),([(647,1479.5),(656,1489),(668,1502)],.5,9),([(668,1502),(678,1509),(690,1514),(706,1517.5),(724,1518.5),(742,1514),(757,1508),(769,1501)],.55,5)):
    D,S,*_=polilinea(P); s=(S<0)*st(D,-.1,1.2); om=np.maximum(om,f*s*np.exp(-D/l)+.16*(S<0)*np.exp(-D/22)*(D<90))
I=I*(1-G(om,.8))[...,None]
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
