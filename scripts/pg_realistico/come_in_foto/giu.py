# Le lunghezze sotto le scritte della foto: li' direzione e copertura non si possono leggere, quindi sono tracciate a mano sulla foto ingrandita (px). -> direzione (cos2,sin2) e copertura 0..1 per y>960
import tracce_locali as TL                                               # ricalchi della foto: solo sulla macchina, vedi LEGGIMI
import numpy as np; from scipy.ndimage import gaussian_filter as G; from skimage.draw import polygon as poli
from scipy.interpolate import PchipInterpolator as PC
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
GUIDE=TL.giu__GUIDE
SINISTRA=TL.giu__SINISTRA
DESTRA=TL.giu__DESTRA
FINESTRA=TL.giu__FINESTRA          # tra la massa di sinistra e la ciocca davanti si vede il collo
def maschera(p,H=1995,W=1290,m=160,sf=5.):
    a=np.zeros((H,W+2*m)); q=np.array(p,float); r,c=poli(q[:,1],q[:,0]+m,shape=a.shape); a[r,c]=1; return G(a,sf)[:,m:-m]
def tutto(H=1995,W=1290,s=30.):
    P=[];T=[]
    for g in GUIDE: q=np.array(g,float); t=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; u=np.arange(0,t[-1],8.); c=np.stack([PC(t,q[:,k])(u) for k in (0,1)],1); d=np.gradient(c,axis=0); P.append(c); T.append(2*np.arctan2(d[:,1],d[:,0]))
    P=np.concatenate(P); T=np.concatenate(T); C=np.zeros((H,W)); S=np.zeros((H,W)); N=np.zeros((H,W)); k=(P[:,0]>=0)&(P[:,0]<W)&(P[:,1]>=0)&(P[:,1]<H); i,j=P[k,1].astype(int),P[k,0].astype(int); np.add.at(C,(i,j),np.cos(T[k])); np.add.at(S,(i,j),np.sin(T[k])); np.add.at(N,(i,j),1.)
    c=0;d=0
    for q,w in ((s*.5,1.),(s,.06),(s*3,.0008)): c=c+w*G(C,q)*q*q; d=d+w*G(S,q)*q*q
    n=np.hypot(c,d)+1e-12; y,x=np.mgrid[0:H,0:W]; sx,dx=maschera(SINISTRA,sf=6.),maschera(DESTRA,sf=6.)
    sx=sx*(1-.30*ss(1040,1130,y))*(1-ss(1095,1180,y)); dx=dx*(1-.55*ss(1130,1290,x)*ss(1150,1300,y)); return (c/n).astype('f4'),(d/n).astype('f4'),np.clip(np.maximum(sx,dx),0,1).astype('f4')
# fili e ciuffetti sottili che escono dalle due masse: (punti, capelli, larghezza mm)
FILI_GIU=TL.giu__FILI_GIU
def punte(n=(58,18,74),seme=31):
    """le estremita' delle lunghezze: ciocche appuntite di lunghezza diversa che escono dal fondo delle due masse e seguono la caduta (cosi' i capelli non finiscono tagliati dritti ne' sfumano in una nebbia)"""
    c,s,a=tutto(); H,W=a.shape; rg=np.random.default_rng(seme); yb=np.array([(np.flatnonzero(a[:,x]>.55).max() if (a[:,x]>.55).any() else 0) for x in range(W)]); L=[]
    for (x0,x1),m,(su,giu) in zip(((206,356),(84,205),(765,1240)),n,(((20,105),(45,150)),((15,60),(35,150)),((25,120),(50,190)))):
        for _ in range(m):
            x=rg.uniform(x0,x1); y=yb[int(x)]-rg.uniform(*su); lu=yb[int(x)]-y+rg.uniform(*giu); q=[(x,y)]; cu=rg.normal(0,.0016); t0=None
            while lu>0:
                i,j=min(max(int(y),961),H-1),min(max(int(x),0),W-1); t=.5*np.arctan2(s[i,j],c[i,j]); d=np.array([np.cos(t),np.sin(t)]); d=-d if (d[1]<0 or (abs(d[1])<.15 and x<600 and d[0]>0)) else d; k=len(q)*8*cu; d=np.array([d[0]*np.cos(k)-d[1]*np.sin(k),d[0]*np.sin(k)+d[1]*np.cos(k)]); x+=8*d[0]; y+=8*d[1]; q.append((x,y)); lu-=8
            if len(q)>5: f=rg.uniform(.65,1.35); L.append((q[::3]+([q[-1]] if (len(q)-1)%3 else []),int(rg.integers(7,24)),tuple(f*v for v in (1.5,1.6,1.3,.9,.35))))
    return L
if __name__=='__main__':
    import sys; from PIL import Image, ImageDraw; import flusso as FL; c,s,a=tutto(); I=Image.open(FL.FOTO_).convert('RGB'); b=np.asarray(I).astype(float); b=b*(1-.45*a[...,None])+np.array([255,60,60])*.45*a[...,None]; I=Image.fromarray(b.astype('u1')); d=ImageDraw.Draw(I)
    for y in range(980,1420,18):
        for x in range(6,1290,18):
            if a[y,x]>.1: t=.5*np.arctan2(s[y,x],c[y,x]); d.line([(x-7*np.cos(t),y-7*np.sin(t)),(x+7*np.cos(t),y+7*np.sin(t))],fill=(255,255,0),width=1)
    for p,n,w in punte(): d.line([tuple(q) for q in p],fill=(80,255,80),width=1)
    for p,n,w in FILI_GIU: d.line([tuple(q) for q in p],fill=(0,255,255),width=2)
    I.crop((0,740,1290,1440)).save(sys.argv[1])
