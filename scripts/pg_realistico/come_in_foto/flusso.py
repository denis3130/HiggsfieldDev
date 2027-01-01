# Legge dalla foto di riferimento (resta solo su questa macchina) l'andamento delle ciocche: direzione dei capelli punto per punto, quanto coprono la pelle, dove luccicano.
import os
import numpy as np, sys; from PIL import Image, ImageDraw; from scipy.ndimage import gaussian_filter as G, map_coordinates as mc, distance_transform_edt as edt
from scipy.signal import fftconvolve
FOTO_=os.environ.get('FOTO','foto.jpg')
ss=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def filtri(L,na=36,sx=1.7,sy=6.5):
    """banco di filtri orientati: quanto c'e' una linea in ogni direzione"""
    r=int(3*sy); y,x=np.mgrid[-r:r+1,-r:r+1].astype(float); R=[]
    for k in range(na):
        a=np.pi*k/na; u=x*np.cos(a)+y*np.sin(a); v=-x*np.sin(a)+y*np.cos(a)       # u lungo la linea, v di traverso
        g=np.exp(-u*u/(2*sy*sy))*(1-v*v/sx**2)*np.exp(-v*v/(2*sx*sx)); g-=g.mean(); g/=np.abs(g).sum(); R.append(fftconvolve(L,g,mode='same'))
    return np.array(R)
def flusso(L,m,na=36,fine=6.5,largo=24.):
    """-> direzione (angolo 0..pi, dal piu' fine al piu' largo dove non si capisce) e sicurezza. m = peso (dove ci sono capelli)"""
    E=0
    for sx,sy,p in ((1.2,5.,1.),(1.9,7.,1.),(3.2,10.,.7)): R=filtri(L,na,sx,sy); E=E+p*np.abs(R)
    k=E.argmax(0); mx=E.max(0); me=E.mean(0); cf=(mx-me)*m; a=np.pi*k/na; c2,s2=np.cos(2*a),np.sin(2*a)
    f=lambda s: (G(c2*cf,s),G(s2*cf,s),G(cf,s)); c1,s1,w1=f(fine); c3,s3,w3=f(largo); e1=np.hypot(c1,s1)/np.maximum(w1,1e-9); q=ss(.35,.8,e1)*ss(.0006,.003,w1); u1=np.stack([c1,s1])/np.maximum(np.hypot(c1,s1),1e-9); u3=np.stack([c3,s3])/np.maximum(np.hypot(c3,s3),1e-9); u=u1*q+u3*(1-q); return .5*np.arctan2(u[1],u[0])%np.pi,q,mx
if __name__=='__main__':
    I=np.asarray(Image.open(FOTO_).convert('RGB')).astype(float)/255; L=I@np.array([.2126,.7152,.0722]); H,W=L.shape; y,x=np.mgrid[0:H,0:W]
    scuro=ss(.62,.42,G(L,1.5)); from ciocche_foto import VISO; from skimage.draw import polygon; from scipy.ndimage import binary_dilation as bd; v=np.zeros((H,W),bool); r_,c_=polygon(*np.array(VISO,float)[:,::-1].T,shape=(H,W)); v[r_,c_]=1; v=bd(v,iterations=9); th,q,mx=flusso(L*(1-v)+G(L,14.)*v,np.where(v,0.,scuro));       # la direzione si legge solo dai capelli: vicino a occhi e sopracciglia continua quella delle ciocche sopra
    print('sicurezza media nei capelli',q[(scuro>.9)&(y<560)].mean()); np.savez('flusso.npz',th=th.astype('f4'),q=q.astype('f4'),L=L.astype('f4'),scuro=scuro.astype('f4'))
    # disegno di prova: linee che seguono la direzione, colorate secondo l'angolo
    rg=np.random.default_rng(0); im=Image.new('RGB',(W,1130)); d=ImageDraw.Draw(im); import colorsys
    for i in range(14000):
        px,py=rg.uniform(0,W),rg.uniform(0,1130)
        if scuro[int(py),int(px)]<.5: continue
        P=[(px,py)]; a0=th[int(py),int(px)]
        for s in range(26):
            j,i_=int(np.clip(P[-1][1],0,H-1)),int(np.clip(P[-1][0],0,W-1)); a=th[j,i_]; v=np.array([np.cos(a),np.sin(a)]); v=v if v[1]>=0 else -v; P.append((P[-1][0]+2.5*v[0],P[-1][1]+2.5*v[1]))
        l=float(np.clip(L[int(py),int(px)]*1.6+.25,0,1)); c=colorsys.hsv_to_rgb((a0/np.pi)%1,.55,l); d.line(P,fill=tuple(int(255*z) for z in c),width=1)
    im.crop((150,0,1000,900)).save('flusso.png')
