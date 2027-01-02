# cima.py IN.png OUT.png [MASCHERA.png] : traccia della parte alta dei capelli (misure su 3072x4608). Le ciocche nascono dietro la testa, seguono il contorno e poi
# piegano nella frangia; luce calcolata sui capelli: sole basso e caldo da sinistra, cielo dall'alto. Il modello la trasforma in capelli veri.
import sys,numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; L=np.array([.299,.587,.114],np.float32); R=np.random.default_rng(7)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); lin=lambda v:np.where(v<.04045,v/12.92,((v+.055)/1.055)**2.4); srg=lambda v:np.where(v<.0031308,v*12.92,1.055*np.clip(v,1e-6,None)**(1/2.4)-.055)
CX,CY,A,B,C=1578.8,596.,240.4,347.7,265. # testa: ellissoide misurato sul contorno
X0,Y0,X1,Y1,K=1223,190,1943,640,3 # riquadro e sovracampionamento
im=Image.new('RGB',((X1-X0)*K,(Y1-Y0)*K),(0,0,0)); al=Image.new('L',im.size,0); d=ImageDraw.Draw(im); da=ImageDraw.Draw(al)
n=46; s=np.linspace(0,1,n); h00,h10,h01,h11=2*s**3-3*s**2+1,s**3-2*s**2+s,-2*s**3+3*s**2,s**3-s**2
SOLE=np.array([-.90,.26,.10]); CIELO=np.array([.05,.80,.60]); V=np.array([0,0,1.]); nz=lambda v:v/np.linalg.norm(v,axis=-1,keepdims=True); H1,H2=nz(nz(SOLE)+V),nz(nz(CIELO)+V)
def capello(u,h,du,lum,larg,ruota,giu=0.,forte=1.,fase=None):
    # u: dove passa il contorno (-1 sinistra, 1 destra); h: quanto sta sopra la testa (pixel); du: scarto in fondo
    c=np.clip(u,-.985,.985); xr,yr=CX+(A+h)*c,CY-(B+h)*np.sqrt(1-c*c)+giu; g=abs(c); sg=np.sign(c) if c else 1
    tx,ty=(A+h)*np.sqrt(1-c*c),(B+h)*c # tangente al contorno, verso fuori
    if g<.50: xe=CX+A*sg*(g/.50)**.92*.66+du*A; ye=505.; me=.30*sg*(g/.5)**1.2; L0=(60+190*g); T1=np.array([me,1.])*(250-90*g) # frangia
    else: q=(g-.5)/.485; xe=CX+A*sg*(.66+.325*q)+du*A*(1-q)*.6; ye=640.; me=.12*sg*(1-q); L0=250; T1=np.array([me,1.])*230 # lati
    T0=np.array([tx*sg,ty*sg])/np.hypot(tx,ty)*L0*st(g,0,.22)+np.array([0,1.])*(120*(1-st(g,.05,.45))+14)
    x=h00*xr+h10*T0[0]+h01*xe+h11*T1[0]; y=h00*yr+h10*T0[1]+h01*ye+h11*T1[1]
    Xn,Yn=(x-CX)/(A+h),(CY-y)/(B+h); Zn=np.sqrt(np.clip(1-Xn*Xn-np.clip(Yn,0,None)**2,.0004,None)); P=np.stack([x-CX,CY-y,Zn*C],1); T=nz(np.gradient(P,axis=0)+1e-6); N=nz(np.stack([Xn/A,np.clip(Yn,0,None)/B,Zn/C],1))
    T=nz(T+N*ruota) # ogni ciocca inclina un po' il riflesso
    sp=lambda Hh,e:np.clip(1-(T@Hh)**2,0,1)**(e/2); f1=np.clip((N@nz(SOLE)+.18)/1.18,0,1); f2=np.clip((N@nz(CIELO)+.35)/1.35,0,1)
    buio=1-.80*st(y,372+26*np.cos(u*2.2),486)*(1-st(g,.5,.62))-.35*st(y,470,600)*st(g,.5,.62); orlo=(1-Zn)**3 # in basso la frangia gira verso la fronte; sul contorno passa la luce del cielo
    col=np.array([.0095,.0078,.0070])*(.55+.5*f2)[:,None]+np.array([1,.90,.84])*(.034*sp(H2,46)*f2*buio)[:,None]+np.array([1,.74,.58])*(.017*sp(H2,12)*f2*buio)[:,None]+np.array([1,.63,.37])*(.135*sp(H1,34)*f1*buio)[:,None]+np.array([1,.52,.28])*(.034*sp(H1,8)*f1*buio)[:,None]+np.array([1,.86,.78])*(.015*orlo*(1-.35*c))[:,None]
    fase=R.uniform(0,6.3) if fase is None else fase; lum=lum*(1+.38*np.sin(s*5.2+fase)*np.sin(s*2.1+fase*1.7))[:,None] # il riflesso si spezza anche per lungo
    col=srg(col*lum*.76); q=np.stack([(x-X0)*K,(y-Y0)*K],1); w=max(1,int(round(larg*K)))
    for i in range(n-1):
        a,b=tuple(q[i]),tuple(q[i+1]); k=tuple(int(v) for v in (255*(col[i]+col[i+1])/2).clip(0,255)); d.line((a,b),fill=k,width=w); da.line((a,b),fill=int(255*forte),width=w)
# tre strati: fondo scuro, ciocche, capelli sparsi sopra
for u in R.uniform(-.99,.99,2600): capello(u,R.normal(-3,1.5),R.normal(0,.02),.34*np.exp(R.normal(0,.3)),1.7,R.normal(0,.08))
ciocche=[]
for k in range(150):
    uc=R.uniform(-.99,.99); w=R.choice([.006,.012,.022,.035],p=[.3,.35,.25,.1])*(1 if abs(uc)<.6 else .8); ciocche.append((uc,w,R.normal(0,2.2),R.normal(0,.05),min(np.exp(R.normal(0,.34)),1.30),R.normal(0,.13),int(14+w*1700)))
for uc,w,h,du,lu,ro,m in ciocche:
    fa=R.uniform(0,6.3)
    for e in np.clip(R.normal(0,1,m),-2.2,2.2): capello(uc+e*w,h+R.normal(0,.9)-abs(e)*.8,du+R.normal(0,.006)-e*w*.25,lu*(.55+.45*np.exp(-e*e/1.6))*np.exp(R.normal(0,.28)),R.choice([.9,1.2,1.5]),ro+R.normal(0,.05),fase=fa+R.normal(0,.3))
for k in range(210): capello(R.uniform(-.97,.97),R.normal(2,1.6),R.normal(0,.09),np.exp(R.normal(.15,.35)),.8,R.normal(0,.16))
t=np.asarray(im.resize((X1-X0,Y1-Y0),Image.LANCZOS),np.float32)/255; a=np.asarray(al.resize((X1-X0,Y1-Y0),Image.LANCZOS),np.float32)/255
c0=G(t*a[...,None],(2.5,2.5,0))/(G(a,2.5)+.02)[...,None]; t=np.where(a[...,None]>.97,t/np.maximum(a,.02)[...,None],c0); rum=G(R.normal(0,1,a.shape),(3,3)); rum/=rum.std(); a=st(G(a,2.0)+rum*.05,.34,.80) # contorno morbido e appena irregolare
yy,xx=np.mgrid[Y0:Y1,X0:X1].astype(np.float32); lato=st(np.abs(xx-CX),150,178); giu=(1-st(yy,452,508))*(1-lato)+(1-st(yy,486,590))*lato; m=(a*giu)[...,None]
Z=(slice(Y0,Y1),slice(X0,X1)); I[Z]=I[Z]*(1-m)+t.clip(0,1)*m
# capelli fini fuori dal contorno, chiari dal lato del sole
o=Image.new('L',im.size,0); do=ImageDraw.Draw(o); cap=[]
for k in range(34):
    c=R.uniform(-.93,.93); lung=R.uniform(40,150); alza=R.uniform(3,17); v=np.linspace(0,1,24); sg=np.sign(c) if abs(c)>.1 else R.choice([-1,1]); u=np.clip(c+sg*v*lung/A*.6,-.999,.999); hh=alza*np.sin(np.pi*np.clip(v*R.uniform(.7,1.05),0,1))+R.normal(0,.6)
    x=CX+(A+hh)*u; y=CY-(B+hh)*np.sqrt(1-u*u); f=int(R.uniform(70,150)); q=[((a-X0)*K,(b-Y0)*K) for a,b in zip(x,y)]
    for i in range(23): do.line((q[i],q[i+1]),fill=int(f*(1-v[i]*.75)),width=R.choice([2,2,3]))
m=np.asarray(o.resize((X1-X0,Y1-Y0),Image.LANCZOS),np.float32)[...,None]/255; col=np.stack([np.interp(xx,[1330,1583,1830],v) for v in ((.50,.33,.30),(.37,.27,.25),(.25,.235,.225))],-1); I[Z]=I[Z]*(1-m)+col*m
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
