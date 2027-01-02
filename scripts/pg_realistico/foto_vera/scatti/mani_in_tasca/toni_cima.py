# toni_cima.py IN.png OUT.png [C_viso.png] [fine] : dopo il giro sulla cima (misure su 3072x4608). Il sole sulla frangia finisce piano e non a righello, il bruno non diventa arancio,
# i capelli rimasti freddi prendono la tinta degli altri, via i puntini chiari. Il viso non si tocca (C_viso.png: nero = viso). «fine» = solo puntini, tinta e filo di sole a sinistra.
import sys,os,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, median_filter, maximum_filter, label, find_objects
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; L=np.array([.299,.587,.114],np.float32)
V=np.asarray(Image.open(sys.argv[3] if len(sys.argv)>3 else os.path.join(os.path.dirname(sys.argv[1]),'C_viso.png')).convert('L'),np.float32)/255
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); FINE='fine' in sys.argv
# --- puntini e graffietti chiari isolati dentro i capelli
Z=(slice(262,1400),slice(1180,1960)); A=I[Z].copy(); Y=A@L; med=median_filter(Y,size=(61,3)); ecc=Y-med; scuro=(G(Y,6)<.26)&(maximum_filter(G(Y,3),31)<.42)&(V[Z]>.98); scuro[:6]=False; lab,n=label((ecc>.055)&scuro); tolti=0
for k,s in enumerate(find_objects(lab)):
    h,l=s[0].stop-s[0].start,s[1].stop-s[1].start; e=ecc[s][lab[s]==k+1].max()
    if (h<14 and l<14 and e>.07) or (l>h*1.2 and l>9 and e>.06):
        y0,y1,x0,x1=max(s[0].start-3,0),s[0].stop+3,max(s[1].start-3,0),s[1].stop+3; m=G((lab[y0:y1,x0:x1]==k+1).astype(np.float32),1.2); m=(m/max(m.max(),1e-3)*1.6).clip(0,1)[...,None]; c=np.stack([median_filter(A[max(y0-31,0):y1+31,x0:x1,q],size=(61,1))[y0-max(y0-31,0):][:y1-y0] for q in range(3)],-1); A[y0:y1,x0:x1]+= (c-A[y0:y1,x0:x1])*m; tolti+=1
I[Z]=A
if not FINE:
    # --- frangia: la luce di fondo si sfuma in verticale, il disegno dei capelli resta
    Z=(slice(330,600),slice(1230,1920)); yy,xx=np.mgrid[Z]; A=I[Z]; Y=A@L; cap=(1-st(G(Y,1.5),.34,.50))*st(V[Z],.55,1); n=lambda a,s: G(a*cap,s)/(G(cap,s)+1e-3)
    k=st(yy,372,420)*(1-st(yy,505,545))*st(xx,1330,1390)*(1-st(xx,1730,1800)); g=(n(Y,(30,16))/np.maximum(n(Y,(8,8)),.02)).clip(.72,1.5)**(.85*k); I[Z]=A*(1+(g-1)*cap)[...,None]
    # --- le ciocche chiare a sinistra si spengono piano verso il basso invece di finire a pennello
    from scipy.ndimage import percentile_filter
    Z=(slice(400,545),slice(1370,1570)); yy,xx=np.mgrid[Z]; A=I[Z]; Y=A@L; b=G(percentile_filter(Y,30,size=(25,15)),3); e=(Y-b).clip(0,None); w=st(yy,430,474)*(1-st(yy,505,540))*st(xx,1385,1410)*(1-st(xx,1535,1565))*st(V[Z],.9,1)*(1-st(G(Y,1.5),.34,.46)); I[Z]=A*(1-(e*w*.55)/(Y+.01))[...,None]
    # --- un dentino dove la ciocca destra tocca la spalla
    Z=(slice(915,965),slice(1855,1900)); yy,xx=np.mgrid[Z]; A=I[Z]; w=np.exp(-(((xx-1875)/7)**2+((yy-939)/11)**2)**1.5); I[Z]=A+(np.stack([G(A[...,k],2.2) for k in range(3)],-1)-A)*w[...,None]
# --- tinta: ne' arancio ne' fredda, a parita' di luce. Solo i capelli: fuori viso, collo e maglia (tra le due ciocche) e un margine attorno alla pelle
Z=(slice(230,1420),slice(1150,2010)); yy,xx=np.mgrid[Z]; A=I[Z]; Y=A@L; c0=G(A[...,0]-A[...,2],2)/(G(Y,2)+.01); pelle=((c0>.40)&(G(Y,2)>.30)).astype(np.float32); pelle[:470-230]=0; via=1-(G(maximum_filter(pelle,15),4)*1.3).clip(0,1)
SI=np.array([(1398,500),(1408,560),(1420,640),(1438,760),(1452,836),(1462,920),(1459,1000),(1450,1080),(1436,1160),(1428,1210),(1424,1420)],np.float32); DE=np.array([(1752,500),(1750,560),(1746,600),(1731,704),(1717,761),(1703,819),(1697,876),(1691,990),(1690,1420)],np.float32)
si=np.interp(yy[:,0],SI[:,1],SI[:,0])[:,None]; de=np.interp(yy[:,0],DE[:,1],DE[:,0])[:,None]; zona=np.maximum(np.maximum(1-st(xx,si-10,si+2),st(xx,de-2,de+10)),1-st(yy,500,540))*(1-st(yy,1240,1400))
cap=(1-st(G(Y,1.2),.30,.42))*st(V[Z],.9,1)*via*zona; n=lambda a,s: G(a*cap,s)/(G(cap,s)+1e-3); Ys=n(Y,2.5); c=n(A[...,0]-A[...,2],2.5)/(Ys+.01)
mx=.265+.055*(1-st(xx,1400,1600)); f=np.where(c>mx,(mx+(c-mx)*.25)/np.maximum(c,1e-3),1); A=Y[...,None]+(A-Y[...,None])*(1+(f-1)*cap)[...,None]
mn=np.interp(Ys,[.05,.12,.20,.30,.42,.55],[.09,.13,.17,.19,.15,0]); d=(mn-c).clip(0,None)*cap*.85; I[Z]=A+Y[...,None]*np.stack([.5*d,-.158*d,-.5*d],-1)
if FINE:
    from scipy.ndimage import gaussian_filter1d as G1, grey_opening, distance_transform_edt as EDT
    # --- puntini di cielo dentro il bordo: via quelli piu' corti di una decina di pixel, gli spiragli lunghi tra un capello e l'altro restano
    Z=(slice(225,1010),slice(1150,1960)); A=I[Z]; Y=A@L; testa=G(Y,2.2)<.46; lab,n=label(testa); gr=np.bincount(lab.ravel()); gr[0]=0; testa=lab==gr.argmax(); dd=np.where(testa,EDT(testa),-EDT(~testa)); fascia=st(dd,-9,-4)*(1-st(dd,20,30))*st(V[Z],.9,1)
    Yo=grey_opening(Y,size=(13,1)); m=G(((Y-Yo)>.035).astype(np.float32),.8).clip(0,1)*fascia; bassa=np.stack([grey_opening(A[...,k],size=(13,1)) for k in range(3)],-1); I[Z]=A+(bassa-A)*(m.clip(0,.6)/.6)[...,None]
    # --- due ciuffetti in cima: quasi via, i capelli lunghi e sottili attorno restano
    Z=(slice(226,256),slice(1548,1612)); yy,xx=np.mgrid[Z]; A=I[Z]; Y=A@L; cielo=A[:6].mean((0,1)); cont=np.interp(xx[0],[1548,1565,1590,1612],[249.5,248.5,248,248.5]); w=(1-st(yy-cont[None],-3.5,1.0))*st(xx,1550,1562)*(1-st(xx,1598,1610)); I[Z]=A+(cielo-A)*(w*.8)[...,None]
    # --- il sole basso scalda il bordo sinistro, dalla cima in giu', e si spegne verso l'interno; via il verdino, a parita' di luce
    Z=(slice(330,1180),slice(1150,1560)); yy,xx=np.mgrid[Z]; A=I[Z]; Y=A@L; Yg=G(Y,1.6); r=yy[:,0]; c=np.array([float(np.where(q<(.44 if y<930 else .36))[0][0]) for q,y in zip(Yg,r)],np.float32)+1150; c=G1(median_filter(c,61),14)
    dist=xx-c[:,None]; cap=1-st(Yg,.34,.46); w=np.exp(-(dist.clip(0,None)/34.)**2)*st(dist,-8,1)*cap*st(yy,335,430)*(1-st(yy,1000,1170)); alto=1-st(yy,470,560); A=A*(1+(.06+.16*alto)*w)[...,None]; Y=A@L; I[Z]=A+(Y*w*(.02+.07*alto))[...,None]*np.array([.5,-.10,-.75],np.float32)
    Z=(slice(230,1430),slice(1180,1960)); A=I[Z]; Y=A@L; cap=(1-st(G(Y,1.2),.28,.38))*st(V[Z],.9,1); v=G((A[...,1]-(A[...,0]+A[...,2])/2)*cap,4)/(G(Y*cap,4)+.01); q=(v+.020).clip(0,.05)*cap; I[Z]=A+(Y*q)[...,None]*np.array([.59,-.41,.59],np.float32)
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('puntini tolti',tolti)
