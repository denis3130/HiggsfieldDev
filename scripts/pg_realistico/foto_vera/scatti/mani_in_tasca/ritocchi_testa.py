# ritocchi_testa.py IN.png OUT.png CAPELLI_MASC.png : ritocchi piccoli dopo il giudizio (misure su 3072x4608): peletti chiari di traverso sopra la frangia, frangia sinistra che finiva dritta sul sopracciglio, riga di luce troppo netta sulla guancia, ciocche piu' leggibili a destra, fascia velata a sinistra, graffi sulle maniche.
import sys,os,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from scia import verso,scia,fili
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G, grey_opening, median_filter as MF, map_coordinates as MC
L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); G3=lambda A,s:np.stack([G(A[...,k],s) for k in range(3)],-1); I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; I=I.copy(); M=np.asarray(Image.open(sys.argv[3]).convert('L'),np.float32)/255
# 1) peletti di traverso: solo righe chiare e sottili che non seguono il verso delle ciocche, sopra capelli scuri
Z=(slice(318,486),slice(1392,1796))
for giro in range(2):
    A=I[Z]; Y=A@L; top=Y-grey_opening(Y,6); tx,ty=np.gradient(G(Y,.9),axis=1),np.gradient(G(Y,.9),axis=0); o=lambda s:.5*np.arctan2(2*G(tx*ty,s),G(tx*tx,s)-G(ty*ty,s)); d=np.abs(np.angle(np.exp(2j*(o(1.5)-o(13.)))))/2; scuro=1-st(G(Y,5),.20,.27)
    m=st(top,.006,.016)*st(d,np.radians(9),np.radians(20)); m=st(G(m,1.5),.10,.42)*scuro; sotto=np.stack([MF(A[...,c],9) for c in range(3)],-1); I[Z]=A+(sotto+(A-sotto).clip(-.03,.004)-A)*(m*.9)[...,None]
print('peletti: pixel',int((m>.5).sum()))
# 2) fine della frangia a sinistra: punte di lunghezza diversa al posto del bordo dritto
Z=(slice(486,556),slice(1436,1530)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; r0=np.random.default_rng(3); onda=G(r0.normal(0,1,xx.shape[1]),2.4)*2.6+G(r0.normal(0,1,xx.shape[1]),6.)*4.2; onda=(onda-onda.mean()).clip(-6,7); w=st(xx[0],1446,1460)*(1-st(xx[0],1494,1508)); dy=(onda*w)[None,:]*np.exp(-((yy-519)/11.)**2); W=np.stack([MC(A[...,c],[yy-Z[0].start-dy,xx-Z[1].start],order=1,mode='nearest') for c in range(3)],-1); I[Z]=A+(W-A)*(st(yy,514.5,518.5)*.9)[...,None]
x0,y0,x1,y1=1440,488,1524,556; k=8; D=Image.new('L',((x1-x0)*k,(y1-y0)*k),0); dr=ImageDraw.Draw(D); r=np.random.default_rng(7)
for i in range(34):
    x=r.uniform(1456,1502); y0r=r.uniform(516.5,519.5); lung=r.choice([6,9,12,16,21],p=[.25,.27,.22,.17,.09])*r.uniform(.8,1.2); y=517.5-abs(x-1480)*.03; inc=(x-1474)*.010+r.normal(0,.10)-.06; curv=r.normal(0,.006); g=r.uniform(.75,1.25); n=26
    for j in range(n):
        a=j/(n-1); py=y0r-1+(lung+1)*a; px=x+inc*(py-y0r)+curv*(py-y0r)**2; q=max(g*(1-a)**.7,.16)*k/2; cx,cy=(px-x0)*k,(py-y0)*k; dr.ellipse((cx-q,cy-q,cx+q,cy+q),fill=int(255*(.96-.35*a)))
t=G(np.asarray(D.resize((x1-x0,y1-y0),Image.LANCZOS),np.float32)/255,.55); A=I[y0:y1,x0:x1]; col=np.array([34,27,24],np.float32)/255; I[y0:y1,x0:x1]=A+(col-A)*(t.clip(0,1)*.86)[...,None]
# 3) la luce calda sulla guancia sinistra finisce piu' piano
Z=(slice(596,790),slice(1396,1560)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; pelle=st(G(Y,1.5),.34,.44); ax,ay,bx,by=1414.,628.,1497.,738.; ux,uy=bx-ax,by-ay; n=np.hypot(ux,uy); ux/=n; uy/=n; s=(xx-ax)*ux+(yy-ay)*uy; dist=(xx-ax)*(-uy)+(yy-ay)*ux
q=pelle*np.exp(-(dist/17)**4)*st(s,-6,16)*(1-st(s,n-24,n+2)); den=G(pelle,8.)+1e-3; largo=np.stack([G(A[...,c]*pelle,8.)/den for c in range(3)],-1); stretto=G3(A,2.0); q=G(q,2.)*pelle; I[Z]=A+(largo-stretto)*(q*.9)[...,None]
# 4) lato destro: le ciocche che ci sono si leggono di piu'
Z=(slice(300,1120),slice(1660,1940)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; w=M[Z]*(1-st(G(Y,2.),.20,.30))*st(xx,1690,1735)*st(yy,310,390)*(1-st(yy,1020,1110)); w=G(w,2.)*(1-st(Y,.22,.32)); dx,dy=verso(Y,np.ones_like(Y),15); Yf=scia(A,np.ones_like(Y),dx,dy,16.)@L; det=Yf-G(Yf,5.); nY=Y+(det*1.05).clip(-.018,.035)*w+.008*w; O=A*(nY/(Y+1e-4))[...,None]*np.array([1.03,1.,.955],np.float32); I[Z]=A+(O-A)*(w>0.01)[...,None]; print('lato destro: luce',round(float(Y[w>.5].mean()*255),1),'->',round(float(nY[w>.5].mean()*255),1))
# 5) fascia in alto a sinistra: era velata e grigiastra, diventa castano scuro con le ciocche leggibili
Z=(slice(300,640),slice(1290,1480)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; orlo=np.interp(yy[:,0],[300,360,430,520,640],[1470,1420,1378,1346,1322]).astype(np.float32)[:,None]; w=M[Z]*(1-st(G(Y,1.6),.40,.56))*st(yy,312,372)*(1-st(yy,560,636))*(1-st(xx-orlo,58,112))*(1-st(xx,1425,1466)); w=G(w,1.6)*(1-st(Y,.44,.60)); base=G(Y,7.)
nY=(base*.80+(Y-base)*1.35).clip(.03,1); O=A*(nY/(Y+1e-4))[...,None]; caldo=np.array([1.02,.998,.965],np.float32); O=O*caldo/((caldo*L).sum()); I[Z]=A+(O-A)*w.clip(0,1)[...,None]; print('fascia sinistra: luce',round(float(Y[w>.5].mean()*255),1),'->',round(float((I[Z]@L)[w>.5].mean()*255),1))
# 5b) scarabocchi marroni sopra l'orecchio sinistro: gli stessi colori trascinati lungo il verso dei capelli
Z=(slice(440,690),slice(1300,1470)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; cap=(1-st(G(Y,1.2),.40,.56)).clip(0,1); dx=-np.interp(yy[:,0],[440,560,690],[.44,.30,.16]).astype(np.float32)[:,None]*np.ones_like(Y); n=np.hypot(dx,1); F=scia(A,cap,dx/n,1/n,20.); F=fili(F,1.2); rum=np.random.default_rng(21).normal(0,1,Y.shape).astype(np.float32); rum=np.repeat(G(rum,.55)[...,None],3,-1); rum=G(scia(rum,np.ones_like(Y),dx/n,1/n,22.,1.)[...,0],.45); rum=rum-G(rum,4.); rum/=rum.std(); F=F*(1+.085*rum.clip(-2.2,2.6))[...,None]; centro=np.interp(yy[:,0],[440,690],[1398,1346]).astype(np.float32)[:,None]; w=np.exp(-np.abs((xx-centro)/34)**3.2)*st(yy,462,492)*(1-st(yy,606,668))*G(cap,1.5)*(1-st(Y,.42,.56)); I[Z]=A+(F-A)*(w.clip(0,1)*.85)[...,None]; print('fili sopra orecchio: pixel',int((w>.5).sum()))
# 6) righe scure sottili sulle maniche, simili a graffi
for y0,y1,x0,x1 in ((1284,1450,1080,1206),(1250,1420,2010,2150)):
    Z=(slice(y0,y1),slice(x0,x1)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; b=G(Y,2.)-G(Y,9.); w=st(-b,.004,.016)*(1-G(M[Z],3.)).clip(0,1)*st(G(Y,2.),.20,.27); w=G(w,1.2)*st(np.minimum.reduce([yy-y0,y1-1-yy,xx-x0,x1-1-xx]),0,16); I[Z]=(A-(b*w*.85)[...,None]*(A/(Y+1e-4)[...,None])).clip(0,1)
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
