# intreccio.py NUOVA.png VECCHIA.png VISO.png OUT.png MASC.png : ultima traccia dei capelli (misure su 3072x4608). NUOVA = contorno e lati nitidi; VECCHIA = cima a ventaglio con riflesso unico.
# Tiene il contorno della prima e il ventaglio della seconda, un solo riflesso ad anello piu' caldo dal lato del sole, ciuffi della frangia leggibili fino in fondo,
# qualche capello vero sulle guance e punte che finiscono a fili. MASC.png = dove il modello puo' lavorare nella frangia (occhi e pelle protetti).
import sys,numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G, gaussian_filter1d as G1, median_filter, distance_transform_edt as EDT, label
le=lambda f:np.asarray(Image.open(f).convert('RGB'),np.float32)/255
I,O=le(sys.argv[1]).copy(),le(sys.argv[2]); V=np.asarray(Image.open(sys.argv[3]).convert('L'),np.float32)/255; H,W=V.shape; L=np.array([.299,.587,.114],np.float32); R=np.random.default_rng(23); K=4; CX=1578.8
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def disegna(Z,tratti): # tratti: (x[],y[],larghezza,colore,opacita'[]) ; uno sopra l'altro, sovracampionati
    y0,y1,x0,x1=Z; h,w=y1-y0,x1-x0; A=I[y0:y1,x0:x1]
    for blocco in range(0,len(tratti),40):
        im=Image.new('RGB',(w*K,h*K)); al=Image.new('L',im.size,0); co=Image.new('L',im.size,0); d,da,dc=ImageDraw.Draw(im),ImageDraw.Draw(al),ImageDraw.Draw(co)
        for xs,ys,lar,col,op in tratti[blocco:blocco+40]:
            q=[((a-x0)*K,(b-y0)*K) for a,b in zip(xs,ys)]; n=len(q)-1; c=tuple(int(255*v) for v in col)
            for i in range(n):
                lw=max(1,int(round(lar*K*(1-.65*i/n)))); d.line((q[i],q[i+1]),fill=c,width=lw); dc.line((q[i],q[i+1]),fill=255,width=lw); da.line((q[i],q[i+1]),fill=int(255*op[i]),width=lw)
        f=lambda u:np.asarray(u.resize((w,h),Image.BOX),np.float32)/255; cov=f(co); t=f(im)/np.maximum(cov,.04)[...,None]; a=f(al)[...,None]; A=A*(1-a)+t.clip(0,1)*a
    I[y0:y1,x0:x1]=A
# --- 1) cima: dentro il contorno torna il ventaglio della versione di prima, con un riflesso solo
Z=(slice(190,640),slice(1223,1943)); yy,xx=np.mgrid[Z].astype(np.float32); A,B=I[Z],O[Z]; YA,Y=A@L,B@L; cap=G(YA,1.5)<.46; lab,_=label(cap); cap=lab==lab[200,355]; cap=np.vstack([cap,np.ones((60,cap.shape[1]),bool)]); d=EDT(cap)[:-60]
lato=st(np.abs(xx-CX),150,185); M=st(d,11,36)*((1-st(yy,468,504))*(1-lato)+(1-st(yy,420,520))*lato)
fine=(Y/(G(Y,(7,2.4))+.01)).clip(.5,1.8)**.7; yb=350+.00118*(xx-CX)**2; anello=np.exp(-((yy-yb)/np.where(yy<yb,64,84))**2); sole=1.14-.26*st(xx,1380,1780); ai_lati=1-.62*st(np.abs(xx-CX),92,178); lum=(.62+.66*anello*ai_lati)*sole*fine*(1-.12*st(np.abs(xx-CX),110,180))
cal=(.285-.125*st(xx,1380,1760))*(.55+.45*anello); N=Y*lum; c0=(B[...,0]-B[...,2])/(Y+.01); dd=cal-G(c0,3); C=B*lum[...,None]+N[...,None]*np.stack([.5*dd,-.158*dd,-.5*dd],-1); I[Z]=A*(1-M[...,None])+C*M[...,None]
# --- 2) frangia in basso: ciuffi leggibili fino alle punte
T=[]
for k in range(230):
    xb=R.uniform(1452,1736); u=(xb-CX)/142; yt=min(np.interp(abs(u),[0,.5,1],[524,523,528])+R.normal(0,6),533); y0=R.uniform(418,470); xt=CX+(xb-CX)*(.80-.0006*(470-y0))+R.normal(0,5); t=np.linspace(0,1,22); ys=y0+(yt-y0)*t; xs=xt+(xb-xt)*t**1.25+R.normal(0,2.2)*np.sin(np.pi*t)
    ch=R.uniform()<.68; v=R.uniform(.13,.235)*(1.10-.25*st(xb,1480,1700)) if ch else R.uniform(.035,.06); col=(v*1.13,v*.975,v*.89); f=R.uniform(.35,.75) if ch else R.uniform(.3,.6); T.append((xs,ys,R.choice([1.2,1.6,2.2]),col,f*np.sin(np.pi*(t*.86+.10))**.7))
disegna((400,560,1430,1760),T)
Image.fromarray((np.maximum(V,(1-st(np.mgrid[0:H,0:W][0],533,542)))*255).astype(np.uint8)).save(sys.argv[5])
# --- 3) guance: bordo piu' netto e qualche capello che ci passa sopra
Yg=G(I@L,1.2)
def bordo(ys,lim,verso): # primo punto scuro partendo dalla pelle, cercato solo dove passa davvero la ciocca
    c=[]
    for y in ys: r=Yg[y,lim[0]:lim[1]] if verso>0 else Yg[y,lim[0]:lim[1]][::-1]; i=np.where(r<.27)[0]; i=i[0] if len(i) else len(r)-1; c.append(lim[0]+i if verso>0 else lim[1]-1-i)
    return G1(median_filter(np.array(c,np.float32),15),6)
ys=np.arange(588,800); cs,cd=bordo(ys,(1390,1478),-1),bordo(ys,(1690,1770),1); T=[]
for c,g,n in ((cs,1,8),(cd,-1,9)):
    for y,x in zip(ys,c): # contrasto locale sul bordo
        k=float(st(y,588,615)*(1-st(y,770,799))); x=int(round(x)); s=slice(x-16,x+17); w=np.exp(-((np.arange(-16,17))/9.)**2)*k*.6; I[y,s]+=((I[y,s]-np.stack([G1(I[y,x-40:x+41,q],5)[24:57] for q in range(3)],-1))*w[:,None])
    for k in range(n):
        i0=int(R.uniform(0,130)); n1=int(R.uniform(50,120)); i1=min(i0+n1,len(ys)-1); t=np.linspace(0,1,26); yv=ys[0]+i0+(i1-i0)*t; cx=np.interp(yv,ys,c); al=min(1+R.exponential(3.2),11); xv=cx+g*(al*t**R.uniform(.8,1.8)*(1-R.choice([0,1.],p=[.6,.4])*t**2)-1.5)+R.normal(0,.3); v=R.uniform(.09,.17); T.append((xv,yv,R.choice([1.0,1.2,1.5]),(v*1.3,v*.95,v*.78),R.uniform(.3,.6)*st(t,-.02,.2)*(1-t**2)**.8))
disegna((575,830,1380,1790),T)
# --- 4) punte: finiscono a fili, non a pennello
def punte(x0,x1,y0,y1,n,piega):
    Z=(slice(y0,y1),slice(x0,x1)); Y=G(I[Z]@L,1.3); cap=Y<.285; lab,_=label(cap); gr=np.bincount(lab.ravel()); gr[0]=0; cap=lab==gr.argmax(); dd=EDT(cap); gy,gx=np.gradient(G(dd,4)); yy,xx=np.where((dd>2)&(dd<16)&(np.mgrid[Z][0]>y0+46)); lana=np.median(I[Z][(Y>.42)],0); T=[]
    for k in range(n): # ogni ciuffetto: qualche capello che si stringe in una punta sola
        i=R.integers(len(yy)); x,y=xx[i]+x0,yy[i]+y0; ang=np.arctan2(1.0,piega(x)+R.normal(0,.07)); e=np.array([np.cos(ang),np.sin(ang)]); o=np.array([-e[1],e[0]]); P=np.array([x,y])+e*R.uniform(8,30); larg=R.uniform(3,8); v0=R.uniform(.07,.13); cur=R.normal(0,3)
        for j in range(R.integers(4,9)):
            s=R.normal(0,1); A0=np.array([x,y])-e*R.uniform(24,46)+o*s*larg; A1=P+o*s*larg*.12+e*R.normal(0,5); t=np.linspace(0,1,16)[:,None]; q=A0*(1-t)+A1*t+o*cur*np.sin(np.pi*t)+o*s*larg*.25*np.sin(np.pi*t); v=v0*np.exp(R.normal(0,.22)); T.append((q[:,0],q[:,1],R.choice([1.0,1.3,1.7]),(v*1.16,v*.97,v*.87),(R.uniform(.35,.75)*(1-t**3)*st(t,-.02,.3))[:,0]))
    for k in range(n): # fessure di lana tra un ciuffo e l'altro
        i=R.integers(len(yy)); x,y=xx[i]+x0,yy[i]+y0; ang=np.arctan2(1.0,piega(x)+R.normal(0,.12)); t=np.linspace(0,1,12); l=R.uniform(16,34); xs=x+np.cos(ang)*(14-l*t); yv=y+np.sin(ang)*(14-l*t); T.append((xs,yv,R.choice([1.0,1.4]),tuple(lana*R.uniform(.62,.88)),R.uniform(.25,.55)*(1-t)**.8))
    R.shuffle(T); disegna((y0,y1+30,x0-30,x1+30),T)
punte(1215,1480,1235,1415,24,lambda x:np.interp(x,[1230,1330,1470],[-.25,.05,.75])); punte(1640,1905,1235,1425,24,lambda x:np.interp(x,[1650,1740,1890],[-.95,-.55,.10]))
# --- 5) ciocca sinistra in basso: via il verdino, a parita' di luce
Z=(slice(960,1430),slice(1190,1500)); yy,xx=np.mgrid[Z]; A=I[Z]; Y=A@L; cap=1-st(G(Y,1.2),.28,.38); v=G((A[...,1]-(A[...,0]+A[...,2])/2)*cap,4)/(G(Y*cap,4)+.01); q=(v+.026).clip(0,.05)*cap*st(yy,960,1030)*(1-st(yy,1390,1428)); I[Z]=A+(Y*q)[...,None]*np.array([.59,-.41,.59],np.float32)
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[4]); print('ok',len(T))
