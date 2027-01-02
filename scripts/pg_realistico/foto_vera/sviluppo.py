# sviluppo.py IN.png OUT.png [grana=3.2] [finezza=1] [nitidezza=0] [verdi=1] [blu=1] : gli ultimi ritocchi da camera oscura, tutti col codice.
#  1) cielo: il modello lascia una trama regolare finissima nelle zone piatte -> si liscia solo li'   2) verdi verso l'oliva e blu verso l'indaco (via l'effetto filtro)
#  3) grana vera da pellicola: casuale, a grumi, piu' forte nei mezzi toni, quasi uguale nei tre colori
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
a=dict(x.split('=') for x in sys.argv[3:]); g=float(a.get('grana',3.2)); kv=float(a.get('verdi',1)); kb=float(a.get('blu',1)); sem=int(a.get('seme',5)); fin=float(a.get('finezza',1)); ni=float(a.get('nitidezza',0))
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; k=W/2048
def st(x,a,b): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
# 1) zone piatte: poca differenza locale a scala media
Y=I@np.array([.2126,.7152,.0722],np.float32); va=np.sqrt(np.maximum(G(Y*Y,14*k)-G(Y,14*k)**2,0)); pi=(1-st(G(va,6*k),.006,.016))*st(Y,.45,.6); pi=G(pi,5*k)[...,None]
li=np.stack([G(I[...,c],7*k) for c in range(3)],-1); I=I+(li-I)*pi; print('zone piatte %.1f%%'%(pi.mean()*100))
# 2) colori: lavora su tinta e saturazione
M=I.max(-1); m=I.min(-1); d=M-m+1e-6; r,gg,b=I[...,0],I[...,1],I[...,2]
h=np.where(M==r,((gg-b)/d)%6,np.where(M==gg,(b-r)/d+2,(r-gg)/d+4))*60; s=d/(M+1e-6)
def fascia(a0,a1,b1,b0): return st(h,a0,a1)*(1-st(h,b1,b0))
ve=fascia(85,105,172,186)*st(s,.08,.2)*kv; bl=fascia(180,195,235,250)*st(s,.12,.3)*kb; ve,bl=G(ve,1.5*k),G(bl,1.5*k)
h2=h-ve*np.clip((h-82)*.68,0,60)+bl*np.clip(214-h,0,18)*.55; s2=s*(1-.25*ve)*(1-.27*bl)
c=M*s2; x=c*(1-abs((h2/60)%2-1)); mm=M-c; z=np.zeros_like(c); q=(h2//60).astype(int)%6
R=np.choose(q,[c,x,z,z,x,c]); V=np.choose(q,[x,c,c,x,z,z]); B=np.choose(q,[z,z,x,c,c,x]); J=np.stack([R,V,B],-1)+mm[...,None]
if ni: Y=J@np.array([.2126,.7152,.0722],np.float32); J=J+(np.clip(Y-G(Y,1.1*k),-.03,.03)*ni*(1-pi[...,0]))[...,None] # un filo di nitidezza, non sul cielo
# 3) grana
rn=np.random.default_rng(sem); n=lambda sg: (lambda u:u/u.std())(G(rn.standard_normal((H,W)).astype(np.float32),sg))
gr=.72*n(.75*k*fin)+.45*n(1.5*k*fin); gr/=gr.std(); Y=J@np.array([.2126,.7152,.0722],np.float32); am=(.55+.9*np.sqrt(np.clip(4*Y*(1-Y),0,1)))*g/255
J=J+(gr*am)[...,None]+np.stack([n(.9*k*fin) for _ in range(3)],-1)*am[...,None]*.28
Image.fromarray((np.clip(J,0,1)*255+rn.random(J.shape)).clip(0,255).astype(np.uint8)).save(sys.argv[2]); print('ok',sys.argv[2])
