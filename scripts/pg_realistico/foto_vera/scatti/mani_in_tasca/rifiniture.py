# rifiniture.py IN.png OUT.png : ritocchi piccoli (misure su 3072x4608): graffietto sulla punta destra, trama della lana accanto alla ciocca sinistra, piega scura sull'orlo della maglia, ombra d'appoggio sotto le suole.
import sys,numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as EDT, grey_opening
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; I=I.copy(); L=np.array([.299,.587,.114],np.float32)
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); g3=lambda A,s:np.stack([G(A[...,k],s) for k in range(3)],-1)
# --- 0) graffietto chiaro sulla punta destra
Z=(slice(1366,1408),slice(1680,1738)); yy,xx=np.mgrid[Z]; A=I[Z]; w=st(yy,1368,1375)*(1-st(yy,1400,1407))*st(xx,1682,1690)*(1-st(xx,1728,1737)); b=np.stack([grey_opening(A[...,k],size=(7,7)) for k in range(3)],-1); m=G(((A-b)@L>.045).astype(np.float32),1.).clip(0,.5)*2*w; I[Z]=A+(b+(A-b).clip(0,.03)-A)*m[...,None]
Z=(slice(1326,1376),slice(1850,1894)); yy,xx=np.mgrid[Z]; A=I[Z]; V=I[1326:1376,1894:1938]; w=np.exp(-((yy-1351)/15.)**4-((xx-1872)/12.)**4); I[Z]=A+(V-A)*w[...,None] # resto di una ciocca vecchia: coperto con la lana accanto
for (y0,y1,x0,x1),sz in (((598,628,1402,1432),(7,7)),((696,790,1378,1462),(11,1))): # puntini arancio e capelli orizzontali chiari nella ciocca sinistra
    Z=(slice(y0,y1),slice(x0,x1)); yy,xx=np.mgrid[Z]; A=I[Z]; w=st(yy,y0,y0+7)*(1-st(yy,y1-8,y1-1))*st(xx,x0,x0+7)*(1-st(xx,x1-8,x1-1))*(1-st(G(A@L,1.5),.24,.33)); b=np.stack([grey_opening(A[...,k],size=sz) for k in range(3)],-1); m=G((((A-b).max(-1))>.018).astype(np.float32),1.).clip(0,.4)*2.5*w; I[Z]=A+(b-A)*m[...,None]
# --- 1) lana liscia accanto alla ciocca: prende la trama della lana vicina (solo il dettaglio fine) e perde meta' dell'alone scuro
Z=(slice(1040,1260),slice(1425,1640)); yy,xx=np.mgrid[Z]; A=I[Z]; V=I[1040:1260,1425+78:1640+78]; Y=A@L; lana=st(G(Y,1.5),.30,.38); nera=G(Y,1.2)<.27; d=EDT(~nera); w=lana*st(d,2,8)*(1-st(d,48,84))*st(yy,1052,1085)*(1-st(yy,1215,1255))
det=V-g3(V,5); mio=A-g3(A,5); e=lambda D:np.sqrt(G((D@L)**2,14)+1e-6); manca=(1-e(mio)/e(det)).clip(0,1); fuori=G((lana*(d>40)).astype(np.float32),22)+.001; fondo=np.stack([G(A[...,k]*lana*(d>40),22) for k in range(3)],-1)/fuori[...,None]; basso=g3(A*lana[...,None],9)/(G(lana,9)[...,None]+.001)
su=((fondo-basso)*.45).clip(0,.06)*np.exp(-(d/26.)**2)[...,None]; I[Z]=A+(det*manca[...,None]*.9+su)*w[...,None]
# --- 2) piega scura sull'orlo: resta una piega, non una macchia
Z=(slice(1880,2030),slice(1430,1720)); yy,xx=np.mgrid[Z]; A=I[Z]; Y=A@L; lana=st(G(Y,1.5),.17,.25)*(1-st((A[...,2]-A[...,0]),-.03,.02)); b=g3(A,7); by=b@L; rif=g3(I[1790:1940,1430:1720],16); ry=rif@L; buio=(1-by/(ry+.01)).clip(0,.7); w=G(lana*st(EDT(lana>.5),4,26),3)*st(yy,1885,1915)*st(xx,1440,1475)*(1-st(xx,1660,1710)); k=buio*w*.40
tono=rif/(ry[...,None]+.01)*by[...,None]; I[Z]=A*(1+k/(1-buio+.25))[...,None]+(tono-b)*(w*buio*.75)[...,None]
# --- 3) ombra d'appoggio: stretta sotto le suole, piu' larga e leggera dal lato opposto al sole
def ombra(P,x0,x1,y0,y1,s):
    m=Image.new('L',(x1-x0,y1-y0),0); ImageDraw.Draw(m).polygon([(a-x0,b-y0) for a,b in P],fill=255); m=np.asarray(m)>0; d=EDT(~m); yy,xx=np.mgrid[y0:y1,x0:x1]; cx=np.mean([a for a,_ in P]); giu=st(yy,y1-250,y1-140); k=(.34*np.exp(-d/13.)*st(d,0,4)+.15*np.exp(-(d/60.)**2)*st(xx,cx-40,cx+120))*giu*s; A=I[y0:y1,x0:x1]; I[y0:y1,x0:x1]=A*(1-k*(~m))[...,None]
ombra([(1395,3990),(1590,3960),(1588,4200),(1575,4330),(1582,4400),(1562,4458),(1485,4479),(1400,4469),(1345,4442),(1338,4395),(1352,4330),(1378,4240),(1400,4150)],1180,1780,3950,4560,1.)
ombra([(1820,4060),(2055,4090),(2050,4200),(2110,4320),(2200,4385),(2275,4445),(2295,4500),(2262,4537),(2160,4555),(2060,4537),(2005,4490),(1970,4450),(1935,4440),(1897,4466),(1790,4412),(1782,4320),(1795,4200)],1640,2480,4000,4608,1.)
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
