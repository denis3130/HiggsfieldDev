# scia.py : «trascina» i colori di una ciocca lungo il verso che la ciocca ha gia' (media lungo le linee di flusso). Serve a dare al modello una traccia di fili lunghi e continui dove erano venuti spezzati.
import numpy as np
from scipy.ndimage import gaussian_filter as G, map_coordinates as MC
L=np.array([.299,.587,.114],np.float32)
def verso(Y,peso,s=17,lim=.75):
    "direzione dei capelli in ogni punto (dx,dy), sempre verso il basso"
    gx,gy=np.gradient(G(Y,2.0),axis=1),np.gradient(G(Y,2.0),axis=0); Jxx,Jyy,Jxy=G(gx*gx*peso,s),G(gy*gy*peso,s),G(gx*gy*peso,s); ang=.5*np.arctan2(2*Jxy,Jxx-Jyy)+np.pi/2; dx,dy=np.cos(ang),np.sin(ang); sg=np.where(dy<0,-1,1); dx,dy=dx*sg,dy*sg
    dx=np.clip(dx/np.maximum(dy,.35),-lim,lim); dx=G(dx,12); n=np.hypot(dx,1); return dx/n,1/n
def scia(A,cap,dx,dy,lungo,passo=2.):
    "media dei colori di A lungo il verso, solo dentro i capelli (cap)"
    H,W=cap.shape; yy,xx=np.mgrid[0:H,0:W].astype(np.float32); tot=A.copy(); k=np.ones((H,W),np.float32)
    for v in (1,-1):
        py,px=yy.copy(),xx.copy()
        for i in range(int(lungo/passo)):
            vx=MC(dx,[py,px],order=1,mode='nearest'); vy=MC(dy,[py,px],order=1,mode='nearest'); py+=v*vy*passo; px+=v*vx*passo; g=np.exp(-((i+1)*passo/lungo)**2*2)*MC(cap,[py,px],order=1,mode='nearest')
            for c in range(3): tot[...,c]+=MC(A[...,c],[py,px],order=1,mode='nearest')*g
            k+=g
    return tot/k[...,None]
def fili(F,quanto=1.9,basso=-.40,alto=.50):
    "fili piu' staccati tra loro"
    f=F@L; det=f-G(f,5.); return F*(1+(det*quanto/(f+.03)).clip(basso,alto))[...,None]
