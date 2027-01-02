# luce.py IN.png OUT.png : capelli nella stessa luce della scena (misure su 3072x4608). Sole basso da sinistra sulla ciocca sinistra, contorni puliti contro il cielo,
# via la macchia di luce sulla spalla destra, meno alone scuro sotto le punte, guancia e patta dei jeans pulite. Anche questa e' una traccia per il modello.
import sys,numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G, gaussian_filter1d as G1, median_filter, distance_transform_edt as EDT
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; L=np.array([.299,.587,.114],np.float32); R=np.random.default_rng(11)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# --- guancia destra: via il capello trasparente che lasciava una striscia di pelle chiara
for y in range(580,660): # solo il capello: a destra si ferma dove comincia davvero la chioma
    k=float(st(y,580,592)*(1-st(y,640,659))); xh=np.interp(y,[580,590,605,620,640,650,660],[1740,1742,1745,1746.5,1745,1741,1737]); a,b=1727,int(min(1740,xh-4)); r=I[y-3:y+4]; ca,cb=r[:,a-3:a+1].mean((0,1)),r[:,b:b+2].mean((0,1))
    if b>a+4: t=np.linspace(0,1,b-a+1)[:,None]; I[y,a:b+1]+=((ca*(1-t)+cb*t)-I[y,a:b+1])*k*.85
# --- jeans, accanto alla patta: via le chiazze slavate
Z=(slice(2170,2370),slice(1585,1790)); yy,xx=np.mgrid[Z]; A=I[Z]; rif=np.stack([G1(A[:,110:150,k].mean(1),9) for k in range(3)],-1)[:,None]*.93; B=np.stack([G(A[...,k],3.2) for k in range(3)],-1); e=st((B-rif)@L,.004,.035); w=sum(np.exp(-(((xx-x)/rx)**2+((yy-y)/ry)**2)**2) for x,y,rx,ry in ((1607,2240,24,32),(1607,2272,24,30),(1614,2304,24,24),(1657,2268,24,24),(1661,2296,20,18),(1662,2243,14,14))).clip(0,1)*(1-np.exp(-((xx-np.interp(yy,[2170,2220,2270,2320,2370],[1643,1640,1636,1629,1622]))/13)**4)); I[Z]=A+(rif-B)*(e*w)[...,None]
# --- spalla destra: via la macchia di luce isolata
Z=(slice(900,1240),slice(1850,2120)); yy,xx=np.mgrid[Z]; A=I[Z]; Y=A@L; lana=G(((G(Y,1)>.33)&(G(Y,1)<.79)).astype(np.float32),1.3); d=((xx-1962-(1036-yy)*.62)/50)**2+((yy-1036)/76)**2; m=np.exp(-d**1.6); q=lana*(1-m.clip(0,.97)); B=np.stack([G(A[...,k]*lana,7)/(G(lana,7)+.01) for k in range(3)],-1); F=np.stack([G(A[...,k]*q,30)/(G(q,30)+1e-3) for k in range(3)],-1); I[Z]=A*(1+((F/np.maximum(B,.05)).clip(.6,1.1)-1)*(m*lana*.92)[...,None])
# --- alone scuro sotto e accanto alle punte: resta solo l'ombra di contatto
for x0,x1 in ((1180,1530),(1600,1960)):
    Z=(slice(1230,1480),slice(x0,x1)); A=I[Z]; Y=A@L; cap=G(Y,1.2)<.30; dd=EDT(~cap); yy,xx=np.mgrid[Z]; fuori=(dd>46).astype(np.float32); rif=np.stack([G(A[...,k]*fuori,40)/(G(fuori,40)+1e-3) for k in range(3)],-1); lib=(~cap).astype(np.float32); B=np.stack([G(A[...,k]*lib,6)/(G(lib,6)+.01) for k in range(3)],-1); k=.62*st(dd,2,12)*(1-st(dd,46,60))*st(yy,1262,1310)*(1-st(yy,1450,1478))*st(xx,x0,x0+30)*(1-st(xx,x1-30,x1)); I[Z]=A*((rif/np.maximum(B,.05)).clip(1,1.6)**k[...,None])
# --- contorni contro il cielo: via la frangiatura a pizzo, bordo morbido e pochi capelli veri
K=4
def bordo(y0,y1,lato,quanti,col,fx,fuori=30,stop=(9998,9999)):
    g=-1 if lato=='s' else 1; z=slice(y0-60,y1+60); Yr=G(I[z]@L,1.6); ys=np.arange(y0-60,y1+60); c=[]
    for r in Yr: x=np.where(r[fx[0]:fx[1]]<.44)[0]; c.append(fx[0]+(x[0] if g<0 else x[-1]))
    c=G1(median_filter(np.array(c,np.float32),41),14)[60:-60]; ys=ys[60:-60]; n=R.normal(0,1,len(ys)); c=c+G1(n,9)*3.2+G1(R.normal(0,1,len(ys)),30)*4
    for i,y in enumerate(ys):
        k=float(st(y,y0,y0+26)*(1-st(y,y1-26,y1))*(1-st(y,*stop))); x=np.arange(int(c[i])-fuori-12,int(c[i])+fuori+13); o=g*(x-c[i]); r=I[y-3:y+4]; xo,xi=int(c[i]+g*(fuori+4)),int(c[i]-g*15); cielo=r[:,min(xo,xo+g*8):max(xo,xo+g*8)].mean((0,1)); dentro=r[:,xi-3:xi+4].mean((0,1))*1.06
        v=I[y,x]; a=st(o,-3.0,2.6)[:,None]; zona=st(o,-9,-4)*(1-st(o,fuori-8,fuori+4)); p=np.where(o[:,None]>0,cielo,v*.4+dentro*.6)*(1-0)+0; nuovo=(v*.35+dentro*.65)*(1-a)+cielo*a; I[y,x]+=(nuovo-v)*(zona*k)[:,None]
    off=np.arange(-30,-2); xs=(c[:,None]+g*off).round().astype(int); D=I[ys[:,None],xs]; Yd=D@L; M=np.stack([median_filter(D[...,q],size=(75,1)) for q in range(3)],-1); e=G(st(Yd-M@L,.018,.055),(2.0,1.0)); e=(e*2.2).clip(0,1)*(st(ys,y0,y0+20)*(1-st(ys,y1-20,y1)))[:,None]; I[ys[:,None],xs]=D+(M-D)*e[...,None] # puntini chiari in fila appena dentro il bordo
    im=Image.new('L',((320)*K,(y1-y0+120)*K),0); d=ImageDraw.Draw(im); ox=int(c.mean())-160
    for j in range(quanti):
        i=int(R.uniform(0,len(ys)-60)); lung=int(R.uniform(60,210)); v=np.linspace(0,1,30); yv=ys[i]+v*lung; cx=np.interp(yv,ys,c); al=min(3+R.exponential(9),30); xv=cx+g*(al*v**R.uniform(.9,1.8)*(1-R.choice([0,.9],p=[.65,.35])*v**2)-2.5)+R.normal(0,.5)*np.sin(v*R.uniform(3,7)); q=[((a-ox)*K,(b-y0)*K) for a,b in zip(xv,yv)]; f=R.uniform(60,150)
        for e in range(29): d.line((q[e],q[e+1]),fill=int(f*(1-v[e]**2*.75)),width=int(R.choice([3,4,5])))
    m=np.asarray(im.resize((320,y1-y0+120),Image.LANCZOS),np.float32)[...,None]/255*(1-st(np.arange(y0,y1+120),*stop))[:,None,None]; Zb=(slice(y0,y1+120),slice(ox,ox+320)); I[Zb]=I[Zb]*(1-m)+np.array(col,np.float32)*m
    return ys,c
ysn,csn=bordo(430,700,'s',15,(.44,.31,.255),(1200,1480)); bordo(440,985,'d',17,(.27,.23,.215),(1700,1935),stop=(905,938))
# --- sole basso sulla ciocca sinistra: capelli singoli piu' chiari e caldi dal lato della luce, a fasce morbide
Yg=G(I@L,1.6); ys=np.arange(500,1330); ce=[]
for y in ys: r=Yg[y,1150:1480]; x=np.where(r<(.44 if y<930 else .34))[0]; ce.append(1150+x[0])
ce=G1(median_filter(np.array(ce,np.float32),61),16); BI=np.array([(1398,500),(1408,560),(1420,640),(1438,760),(1452,836),(1462,920),(1459,1000),(1450,1080),(1436,1160),(1428,1210),(1424,1330)],np.float32); bi=np.interp(ys,BI[:,1],BI[:,0])
x0,x1=1150,1490; im=Image.new('RGB',((x1-x0)*3,len(ys)*3)); al=Image.new('L',im.size,0); co=Image.new('L',im.size,0); d=ImageDraw.Draw(im); da=ImageDraw.Draw(al); dc=ImageDraw.Draw(co)
for j in range(760):
    v0=min(R.exponential(.20),.95) if j%4 else R.uniform(0,.95); i0=int(R.uniform(0,560)); n=int(R.uniform(110,420)); i1=min(i0+n,len(ys)-1); t=np.linspace(0,1,40); yy=ys[0]+i0+(i1-i0)*t; v=v0+R.normal(0,.05)*np.sin(t*np.pi*R.uniform(.5,1.3))+R.normal(0,.03)*t; xx=np.interp(yy,ys,ce)*(1-v)+np.interp(yy,ys,bi)*v+1.5
    fascia=.38+.72*np.exp(-((yy-(690+R.normal(0,40)))/120)**2)+.45*np.exp(-((yy-(1010+R.normal(0,45)))/95)**2); f=(.10+.90*np.exp(-v0/.22))*fascia*np.exp(R.normal(-.15,.45)); ecc=f.clip(0,1.25); op=(ecc*.85).clip(0,.9)*np.sin(np.pi*t.clip(.02,.98))**.6; q=[((a-x0)*3,(b-ys[0])*3) for a,b in zip(xx,yy)]; w=int(R.choice([3,4,5,7]))
    for e in range(39): k=ecc[e]; c=(int(255*(.20+.24*k)),int(255*(.155+.175*k)),int(255*(.125+.120*k))); d.line((q[e],q[e+1]),fill=c,width=w); da.line((q[e],q[e+1]),fill=int(255*op[e]),width=w); dc.line((q[e],q[e+1]),fill=255,width=w)
Z=(slice(ys[0],ys[-1]+1),slice(x0,x1)); A=I[Z]; Y=A@L; xx=np.arange(x0,x1)[None,:]; yg=ys[:,None]; v=(xx-ce[:,None])/(bi-ce)[:,None]; cap=(1-st(G(Y,1.5),.34,.50))*(Yg[ys[0]:ys[-1]+1,x0:x1]<.5); lu=np.exp(-v.clip(0,None)/.34)*st(v,-.06,.03)*(1-st(v,.85,1))*(.40+.75*np.exp(-((yg-700)/135)**2)+.40*np.exp(-((yg-1010)/100)**2))*st(yg,500,560)*(1-st(yg,1180,1320)); tr=(Y/(G(Y,(14,3.5))+.01)).clip(.55,1.7)**1.6
I[Z]=A+np.array([.165,.110,.072],np.float32)*(lu*cap*tr)[...,None] # la ciocca intera prende il sole, seguendo i capelli che ci sono gia'
t=np.asarray(im.resize((x1-x0,len(ys)),Image.BOX),np.float32)/255; cov=np.asarray(co.resize((x1-x0,len(ys)),Image.BOX),np.float32)/255; t=t/np.maximum(cov,.08)[...,None]; a=np.asarray(al.resize((x1-x0,len(ys)),Image.BOX),np.float32)/255; Z=(slice(ys[0],ys[-1]+1),slice(x0,x1)); A=I[Z]; cap=1-st(G(A@L,1.5),.34,.50); m=(a*cap)[...,None]; I[Z]=A+(t-A).clip(0,None)*m
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
