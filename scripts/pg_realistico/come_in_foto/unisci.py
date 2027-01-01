# Unisce al quadro intero uno o piu' ritagli ricalcolati e sviluppa. Con "s" (sostituisci) il ritaglio prende il posto del vecchio, con un numero di campioni fa la media pesata (zone rumorose).
# unisci.py intero.png uscita.png '{json di foto.py, piu' "spp":16}' ritaglio.png:x0,x1,y0,y1:s|spp ...
import sys,json,numpy as np
from foto import *; import assieme as AS
def sfuma(h,l,su,giu,sx,dx,q=40):
    m=np.ones((h,l),'f4'); t=(np.arange(q)+.5)/q; t=t*t*(3-2*t)
    if su: m[:q]=np.minimum(m[:q],t[:,None])
    if giu: m[h-q:]=np.minimum(m[h-q:],t[::-1,None])
    if sx: m[:,:q]=np.minimum(m[:,:q],t[None])
    if dx: m[:,l-q:]=np.minimum(m[:,l-q:],t[None,::-1])
    return m[...,None]
def unisci(out,c,rit):
    A=[x.copy() for x in AS.leggi_passate(out)]; H,W=A[0].shape[:2]; w=np.full((H,W,1),float(c.get('spp',16)),'f4')
    for r in rit:
        f,b,n=r.split(':'); b=[float(v) for v in b.split(',')]; R=AS.leggi_passate(f); h,l=R[0].shape[:2]; X,Y=int(b[0]*W),H-int(b[3]*H); X,Y=min(max(X,0),W-l),min(max(Y,0),H-h); best=min((float(np.abs(A[1][y:y+h:3,x:x+l:3]-R[1][::3,::3]).mean()),y,x) for y in range(max(0,Y-2),min(H-h,Y+2)+1) for x in range(max(0,X-2),min(W-l,X+2)+1)); e,y,x=best
        print('ritaglio',f,(l,h),'messo a',(x,y),'previsto',(X,Y),'errore',round(e,4)); m=sfuma(h,l,y>0,y+h<H,x>0,x+l<W); s=(slice(y,y+h),slice(x,x+l))
        if n=='s': [A[i].__setitem__(s,A[i][s]*(1-m)+R[i]*m) for i in range(3)]
        else: k=float(n)*m; [A[i].__setitem__(s,(A[i][s]*w[s]+R[i]*k)/(w[s]+k)) for i in range(3)]; w[s]=w[s]+k
    return A
if __name__=='__main__':
    S=scena(); out,us=sys.argv[1:3]; c=dict(FOTO); c.update(json.loads(sys.argv[3])); A=unisci(out,c,sys.argv[4:]); AS.leggi_passate=lambda o:A; sviluppa_foto(us,c,None); print('fatto',us)
