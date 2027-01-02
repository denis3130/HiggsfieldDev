# viso_dolce.py TESTA.png CORPO.png OUT.png [quanto=.6] : il viso della foto grande (piu' dolce) sotto i capelli nuovi: allineato al pixel, con la luce larga della testa nuova, mescolato solo dentro il viso.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, shift as SH, distance_transform_edt as EDT, binary_opening, binary_fill_holes, label, map_coordinates as MC
from scipy.optimize import minimize
A,B=[np.asarray(Image.open(f).convert('RGB'),np.float32)/255 for f in sys.argv[1:3]]; q=float(sys.argv[4]) if len(sys.argv)>4 else .6; A=A.copy(); L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
x0,x1,y0,y1=1400,1775,500,880; a=A[y0:y1,x0:x1]; yy,xx=np.mgrid[y0:y1,x0:x1].astype(np.float32); ya=a@L; cx,cy=1586,680
def dog(Y): return G(Y,2.5)-G(Y,12)
w0=np.exp(-(((xx-cx)/95)**2+((yy-cy)/130)**2)**3); da=dog(ya); BY=B@L
def porta(p,I): # spostamento + scala attorno al centro del viso
    dx,dy,sx,sy=p; return MC(I,[cy+(yy-cy)*(1+sy)+dy,cx+(xx-cx)*(1+sx)+dx],order=1,mode='nearest')
def costo(p): d=dog(porta(p,BY)); u=d-(d*w0).sum()/w0.sum(); v=da-(da*w0).sum()/w0.sum(); return -float((u*v*w0).sum()/np.sqrt((u*u*w0).sum()*(v*v*w0).sum()+1e-9))
best=min(((costo((dx,dy,0,0)),dx,dy) for dx in range(-8,9,2) for dy in range(-8,9,2))); r=minimize(costo,[best[1],best[2],0,0],method='Nelder-Mead',options=dict(xatol=.05,fatol=1e-5,initial_simplex=np.array([[best[1],best[2],0,0],[best[1]+2,best[2],0,0],[best[1],best[2]+2,0,0],[best[1],best[2],.02,0],[best[1],best[2],0,.02]]))); p=r.x; print('allineamento',np.round(p,3),'somiglianza',round(-r.fun,3))
b=np.stack([porta(p,B[...,k]) for k in range(3)],-1); yb=b@L
def pelle(Y): c=(G(Y,1.2)>.33)&(((xx-cx)/150)**2+((yy-cy-10)/190)**2<1); l,_=label(binary_opening(c,iterations=2)); return binary_fill_holes(l==l[700-y0,cx-x0])
P=pelle(ya)&pelle(yb); occhi=np.exp(-(((xx-cx)/112)**2)**3)*np.exp(-(((yy-566)/26)**2)**2); m=np.maximum(st(EDT(P),3,20)*st(yy,528,556),occhi)*(1-st(yy,826,858)); s=24; g=G(m,s)+1e-3; luce=np.stack([G((a[...,k]-b[...,k])*m,s)/g for k in range(3)],-1)
O=a+(b+luce*.55-a)*(m*q)[...,None]; A[y0:y1,x0:x1]=O; Image.fromarray((A.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[3]); print('ok')
