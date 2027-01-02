# testa_guida3.py IN.png CORPO.png OUT.png : traccia per l'ultimo giro sulla testa (misure su 3072x4608).
# 1) la lana del petto torna quella uniforme del corpo finito; 2) la ciocca al sole a sinistra: i pezzetti spezzati diventano fili continui, seguendo il verso che la ciocca ha gia'; 3) cima: via il ciuffetto e la macchia grigia; 4) via i peletti chiari che vanno di traverso; 5) bordo della guancia piu' netto.
import sys,os,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from scia import verso,scia,fili
from PIL import Image
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as EDT, median_filter as MF, grey_opening
L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); leggi=lambda f:np.asarray(Image.open(f).convert('RGB'),np.float32)/255; G3=lambda A,s:np.stack([G(A[...,k],s) for k in range(3)],-1)
I=leggi(sys.argv[1]).copy(); H=leggi(sys.argv[2])
# 1) lana del petto
Z=(slice(1040,1560),slice(1240,1960)); yy,xx=np.mgrid[Z].astype(np.float32); A,B=I[Z],H[Z]; ca=G(A@L,1.5)<G(A@L,30)*.74; cb=G(B@L,1.5)<G(B@L,30)*.74; buio=(G(A@L,3)<.33)|(G(B@L,3)<.33)
lontano=EDT(~(ca|cb|buio)); w=G(st(lontano,7,22),4)*st(yy,1076,1110)*(1-st(yy,1470,1550))*st(xx,1250,1300)*(1-st(xx,1900,1950)); Bt=B-G3(B,26)+G3(A,26); I[Z]=A+(Bt-A)*w[...,None]; print('lana: pixel',int((w>.5).sum()))
# 2) ciocca al sole
Z=(slice(700,1300),slice(1110,1420)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; Yl=G(Y,2.2)
dx,dy=verso(Y,(Yl<.42).astype(np.float32))
cap=st(.43-Yl,0,.06); centro=1322-(yy-760)*.10; zona=np.exp(-(((xx-centro)/80)**6))*st(yy,725,790)*(1-st(yy,1180,1250)); W=G(cap*zona,4)*cap # la fascia castana, non la punta che si apre sulla spalla
f=(F0:=scia(A,cap,dx,dy,70.))@L; F=fili(F0); giu=1-.38*st(yy,960,1150); lum=(f*giu).clip(0,.30); F=F*(lum/(f+1e-4))[...,None]
I[Z]=A+(F-A)*(W*.92)[...,None]; print('ciocca al sole: pixel',int((W>.5).sum()),'luce media',round(float((A@L)[W>.5].mean()),3),'->',round(float((I[Z]@L)[W>.5].mean()),3))
# 3) cima: ciuffetto e macchia grigia
Z=(slice(215,350),slice(1530,1680)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; mac=np.exp(-(((xx-1602)/20)**2+((yy-272)/13)**2)**1.5); stri=np.exp(-(((xx-1602)/30)**2+((yy-306)/24)**2)**1.5); t=np.maximum(mac,stri*.75); k=1-.52*t*st(Y,.13,.30)*(1-st(Y,.42,.60)); Q=A*k[...,None]
ciuf=np.exp(-(((xx-1601)/19)**2+((yy-247)/10)**2)**2)*(1-st(yy,254,262)); cielo=np.stack([np.interp(xx,[1566,1640],[float(np.median(I[228:238,1560:1574,c])),float(np.median(I[228:238,1632:1648,c]))]) for c in range(3)],-1); Q=Q+(cielo*.985-Q)*(G(ciuf,1.5)*.92)[...,None]; giunta=np.exp(-(((xx-1601)/30)**2+((yy-259)/6)**2)**1.5)*.55; fianco=np.stack([G(A[...,c],3.) for c in range(3)],-1); I[Z]=Q+(np.minimum(Q,fianco*.8)-Q)*giunta[...,None]
# 4) peletti chiari di traverso sopra i capelli scuri
Z=(slice(262,520),slice(1395,1790)); A=I[Z]; Y=A@L; ap=grey_opening(Y,7); top=Y-ap; tx,ty=np.gradient(G(Y,1.1),axis=1),np.gradient(G(Y,1.1),axis=0); ori=lambda s:.5*np.arctan2(2*G(tx*ty,s),G(tx*tx,s)-G(ty*ty,s)); d=np.abs(np.angle(np.exp(2j*(ori(1.8)-ori(16.)))))/2; scuro=1-st(G(Y,7),.20,.27)
m=G(((top>.022)&(d>np.radians(20))).astype(np.float32),1.6); m=st(m,.10,.45)*scuro; sotto=np.stack([MF(A[...,c],13) for c in range(3)],-1); I[Z]=A+(sotto+(A-sotto).clip(-.03,.008)-A)*m[...,None]; print('peletti di traverso: pixel',int((m>.5).sum()))
# 5) bordo della guancia destra (e della mandibola): piu' netto
Z=(slice(590,900),slice(1600,1830)); yy,xx=np.mgrid[Z].astype(np.float32); A=I[Z]; Y=A@L; gm=np.hypot(*np.gradient(G(Y,3.))); b=G(st(gm,.006,.016),3.)*st(xx,1655,1690)*(1-st(yy,850,885)); I[Z]=A+((A-G3(A,4.5))*1.15).clip(-.12,.10)*b[...,None]
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[3]); print('ok')
