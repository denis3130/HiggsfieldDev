# corpo vero in posa, foto veloci con linea di terra e spada (modulo dei movimenti)
import sys,os,time; D='/tmp/claude-0/s/894799763055/scratchpad/eroe/mosse_n/dati/'; sys.path.insert(0,D); import numpy as np
from scheletro import *; from rig import _pelle,m2q,q2m,slerp; from vedi import *; from PIL import Image,ImageDraw,ImageFont; from multiprocessing import Pool
Pd=np.load(D+'riposo_tripo.npy',allow_pickle=True).item(); EX=['LeftArmTwist','RightArmTwist','LeftForeArmTwist','RightForeArmTwist','CapF','CapS','CapD','CapR','CapT','Cappuccio','CordS','CordD']; TUTTE=OSSA+EX; KT={n:i for i,n in enumerate(TUTTE)}
CO=[o for o in OSSA if not any(d in o for d in DITA)]; IC=np.array([K[o] for o in CO]); KC={o:i for i,o in enumerate(CO)}; PC=np.array([KC[PADRE[o]] if PADRE[o] else -1 for o in CO]); QC=np.stack([Pd[o] for o in CO]); CAN='/tmp/claude-0/s/894799763055/scratchpad/eroe/moss/canon/'; _g={}
def rotv(a,th): c,s=np.cos(th),np.sin(th); X=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); return np.eye(3)+s*X+(1-c)*X@X
def torsione(R,a): q=m2q(R[None])[0]; return ((2*np.arctan2(q[:3]@a,q[3])+np.pi)%(2*np.pi))-np.pi
def dati():
    if not _g:
        g=np.load(D+'gioco_unito.npz'); h=np.load(D+'gioco_pesi.npz'); na=int(g['na']); U=g['U'].copy()%1.0000001; U[:,0]=U[:,0]*.5+np.where(np.arange(len(U))<na,0,.5); T=np.concatenate([np.asarray(Image.open(D+n)) for n in('corpo_col.png','testa_col.png')],1); _g.update(P=g['P'].astype(np.float32),N=h['N'].astype(np.float32),U=U,T=T,I=[g['L0'],g['L1'],g['L2']],o=h['o'].astype(np.int32),w=h['ww'],Z=g['Z'],na=na)
    return _g
def matrici(R,X): # R [52,3,3]
    n=len(TUTTE); M=np.zeros((n,4,4)); M[:,3,3]=1; RR=np.zeros((n,3,3)); PO=np.zeros((n,3)); XX=np.zeros((n,3)); RR[:52]=R; XX[:52]=X; PO[:52]=np.stack([Pd[o] for o in OSSA])
    for s in('Left','Right'):
        A,F,H,S=[K[s+k] for k in('Arm','ForeArm','Hand','Shoulder')]; a=u(Pd[s+'ForeArm']-Pd[s+'Arm']); b=u(Pd[s+'Hand']-Pd[s+'ForeArm']); tA=torsione(R[S].T@R[A],a); tF=torsione(R[A].T@R[F],b); tH=torsione(R[F].T@R[H],b)
        RR[A]=R[A]@rotv(a,-.6*tA); k=KT[s+'ArmTwist']; RR[k]=R[A]; PO[k]=Pd[s+'Arm']; XX[k]=X[A]; RR[F]=R[F]@rotv(b,-.75*tF); k=KT[s+'ForeArmTwist']; RR[k]=R[F]@rotv(b,.5*tH); PO[k]=Pd[s+'ForeArm']; XX[k]=X[F]
    for m in('CapF','CapS','CapD','CapR','CapT'): k=KT[m]; RR[k]=R[K['Head']]; PO[k]=Pd['Head']; XX[k]=X[K['Head']]
    for m in('Cappuccio','CordS','CordD'): k=KT[m]; RR[k]=R[K['Spine2']]; PO[k]=Pd['Spine2']; XX[k]=X[K['Spine2']]
    M[:,:3,:3]=RR; M[:,:3,3]=XX-np.einsum('bij,bj->bi',RR,PO); return M
def pelle(R,H):
    d=dati(); X=diretta(R[None],H[None],Pd)[0]; p=np.empty(d['P'].shape,np.float32); n=np.empty_like(p); _pelle(d['P'].astype(float),d['N'].astype(float),d['o'],d['w'].astype(float),matrici(R,X),p,n); return p,n,X
def pugno(R,s,c=1.): # dita chiuse: rotazione semplice attorno all'asse delle nocche (solo per le foto)
    H=R[K[s+'Hand']]; t=terna(Pd,s); ax=t[:,1]*(1 if s=='Left' else 1); mid=t[:,0]; giu=t[:,2]
    for d in DITA:
        for i in(1,2,3):
            k=K[f'{s}Hand{d}{i}']; R[k]=H
    return R
def spada(R,X,s='Right',l=.95): # asse della lama: dalla nocca del mignolo a quella dell'indice
    a,b=X[K[s+'HandPinky1']],X[K[s+'HandIndex1']]; m=(X[K[s+'HandMiddle1']]+X[K[s+'HandRing1']])/2; v=u(b-a); return m-v*.10,m+v*l
F_=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',15)
def foto(a): # a=(R52,H,giro,alza,larghezza,px,liv,modo,testo,armato,cy,centro)
    R,H,giro,alza,w,px,liv,modo,testo,arm,cy,cen=a; d=dati(); p,n,X=pelle(R,H); v=Vedi(p,d['I'][liv],n,d['U'],d['T']); c=np.array([cen[0],cy,cen[1]]); im=Image.fromarray(v.foto(giro,alza,tuple(c),w,px,modo,1)); g=ImageDraw.Draw(im); W,Hh=px
    ga,e=np.radians(giro),np.radians(alza); dd=np.array([np.sin(ga)*np.cos(e),np.sin(e),np.cos(ga)*np.cos(e)]); r=np.array([np.cos(ga),0,-np.sin(ga)]); uu=np.cross(dd,r); pr=lambda q:(((q-c)@r/w+.5)*W,(.5-((q-c)@uu)/(w*Hh/W))*Hh)
    o=np.array([X[0,0],0,X[0,2]]); y=pr(o)[1]; g.line([(0,y),(W,y)],fill=(200,60,40))
    if arm: s0,s1=spada(R,X); g.line([pr(s0),pr(s1)],fill=(20,120,255),width=3)
    g.text((4,3),testo,fill=(15,15,15),font=F_); return np.asarray(im)
def carica(k): d=np.load(CAN+k+'.npz'); return d['R'].astype(float),d['H'].astype(float)
if __name__=='__main__': # python corpo.py out.jpg colonne nome:giro:f0,f1,.. (o f0-f1-n) [:a armato]
    t=time.time(); out=sys.argv[1]; nc=int(sys.argv[2]); L=[]
    for s in sys.argv[3:]:
        q=s.split(':'); R,H=carica(q[0]); T=len(R)
        if '-' in q[2]: a,b,n=q[2].split('-'); b=T-1 if b=='e' else int(b); fr=np.linspace(int(a),b,int(n)).round().astype(int)
        else: fr=[int(x) for x in q[2].split(',')]
        for f in fr: L.append((R[f],H[f],float(q[1]),6,1.75,(200,230),2,'argilla',f'{q[0][:12]} {f}',len(q)>3,.86 if H[f,1]>.3 else .6,(H[f,0],H[f,2])))
    dati()
    with Pool(2) as p: I=p.map(foto,L,chunksize=4)
    while len(I)%nc: I.append(np.full_like(I[0],60))
    foglio([I[i:i+nc] for i in range(0,len(I),nc)],out); print(out,len(L),round(time.time()-t,1))
