# il modello da gioco in posa, con i suoi colori: serve a controllare pesi e movimenti prima del motore vero
import sys,os,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from scheletro import *; from rig import _pelle; from vedi import *; from gioco3 import TUTTE,KT; from PIL import Image,ImageDraw,ImageFont; from multiprocessing import Pool
B='/tmp/claude-0/s/894799763055/scratchpad/eroe/'; Pd=np.load(B+'riposo_tripo.npy',allow_pickle=True).item(); _g={}
def rot(a,th): c,s=np.cos(th),np.sin(th); X=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); return np.eye(3)+s*X+(1-c)*X@X
def giroasse(R,a): # torsione di R attorno ad a
    from rig import m2q
    q=m2q(R[None])[0]; return ((2*np.arctan2(q[:3]@a,q[3])+np.pi)%(2*np.pi))-np.pi
def dati(liv=0):
    if liv not in _g:
        g=np.load(B+'gioco_unito.npz'); h=np.load(B+'gioco_pesi.npz'); na=int(g['na']); U=g['U'].copy(); U=U%1.0000001; U[:,0]=U[:,0]*.5+np.where(np.arange(len(U))<na,0,.5); f=lambda n:np.asarray(Image.open(B+n).convert('RGB').resize((2048,2048),Image.BOX)); T=np.concatenate([f('corpo_col.png'),f('testa_col.png')],1); _g[liv]=dict(P=g['P'].astype(np.float32),N=h['N'].astype(np.float32),U=U,T=T,I=g[f'L{liv}'],o=h['o'].astype(np.int32),w=h['ww'],Z=g['Z'],ao=h['ao'],pal=h['pal'],na=na)
    return _g[liv]
def matrici(R,X):
    M=np.zeros((len(TUTTE),4,4)); M[:,3,3]=1; RR=np.zeros((len(TUTTE),3,3)); PO=np.zeros((len(TUTTE),3)); XX=np.zeros((len(TUTTE),3))
    for i,n in enumerate(OSSA): RR[i]=R[i]; PO[i]=Pd[n]; XX[i]=X[i]
    for s in('Left','Right'):
        A,F,H,S=[K[s+k] for k in('Arm','ForeArm','Hand','Shoulder')]; a=u(Pd[s+'ForeArm']-Pd[s+'Arm']); b=u(Pd[s+'Hand']-Pd[s+'ForeArm'])
        tA=giroasse(R[S].T@R[A],a); tF=giroasse(R[A].T@R[F],b); tH=giroasse(R[F].T@R[H],b)
        RR[A]=R[A]@rot(a,-.6*tA); k=KT[s+'ArmTwist']; RR[k]=R[A]; PO[k]=Pd[s+'Arm']; XX[k]=X[A]
        RR[F]=R[F]@rot(b,-.75*tF); k=KT[s+'ForeArmTwist']; RR[k]=R[F]@rot(b,.5*tH); PO[k]=Pd[s+'ForeArm']; XX[k]=X[F]
    for n in('CapF','CapS','CapD','CapR','CapT'): k=KT[n]; RR[k]=R[K['Head']]; PO[k]=Pd['Head']; XX[k]=X[K['Head']]
    for n in('Cappuccio','CordS','CordD'): k=KT[n]; RR[k]=R[K['Spine2']]; PO[k]=Pd['Spine2']; XX[k]=X[K['Spine2']]
    M[:,:3,:3]=RR; M[:,:3,3]=XX-np.einsum('bij,bj->bi',RR,PO); return M
def pelle(R,H,liv=0):
    d=dati(liv); X=diretta(R[None],H[None],Pd)[0]; p=np.empty(d['P'].shape,np.float32); n=np.empty_like(p); _pelle(d['P'].astype(float),d['N'].astype(float),d['o'],d['w'].astype(float),matrici(R,X),p,n); return p,n,X
F_=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20)
def carica(k): d=np.load(f'{B}moss/canon/{k}.npz'); return d['R'].astype(float),d['H'].astype(float),float(d['fps'])
def scatto(a):
    k,t,giro,alza,w,px,modo,dy=a; R,H,fps=carica(k); i=int(round(t*(len(R)-1))); p,n,X=pelle(R[i],H[i]); d=dati(); v=Vedi(p,d['I'],n,d['U'],d['T']); im=Image.fromarray(v.foto(giro,alza,(X[0,0],X[0,1]+dy,X[0,2]),w,px,modo)); ImageDraw.Draw(im).text((6,4),f'{k} {i}',fill=(20,20,20),font=F_); return np.asarray(im)
if __name__=='__main__':
    t=time.time(); L=[]
    for s in sys.argv[3:]: q=s.split(':'); L.append((q[0],float(q[1]),float(q[2]),float(q[3]) if len(q)>3 else 8,float(q[4]) if len(q)>4 else 1.75,(460,500),'colore',float(q[5]) if len(q)>5 else -.05))
    dati(); matrici(np.tile(np.eye(3),(52,1,1)),np.stack([Pd[n] for n in OSSA])); n=int(sys.argv[2])
    with Pool(4) as p: R=p.map(scatto,L,chunksize=1)
    foglio([R[i:i+n] for i in range(0,len(R),n)],sys.argv[1]); print(sys.argv[1],round(time.time()-t,1))
