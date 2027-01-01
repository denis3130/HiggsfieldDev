# Ciocche e fili messi a mano: si disegnano in pixel sull'inquadratura (1290x1995), si appoggiano sulla superficie che c'e' sotto (viso, maglione, chioma) e diventano capelli 3D.
import tracce_locali as TL                                               # ricalchi della foto: solo sulla macchina, vedi LEGGIMI
from ciocche import *; from ciocche import _urti
def assi(c):
    """camera del ritratto: posizione, assi, scala"""
    a=math.radians(c['ang']); V=lambda v: np.array([v[0]*math.cos(a)+v[2]*math.sin(a),v[1],-v[0]*math.sin(a)+v[2]*math.cos(a)]); ru=math.radians(c['su']); f=V((c['cx'],0,60.))+[0,c['cy'],0]; cam=f+V((0,math.sin(ru),math.cos(ru)))*c['dist']; w=(f-cam)/np.linalg.norm(f-cam); r=np.cross(w,[0,1.,0]); r/=np.linalg.norm(r); return dict(cam=cam,w=w,r=r,u=np.cross(r,w),g=math.radians(c['rollio']),k=1995/c['alt'],d=float(np.linalg.norm(f-cam)))
def in_px(P,A):
    q=P-A['cam']; z=q@A['w']; x,y=(q@A['r'])*A['d']/z,(q@A['u'])*A['d']/z; cg,sg=math.cos(A['g']),math.sin(A['g']); return 645+(x*cg+y*sg)*A['k'],997.5-(y*cg-x*sg)*A['k'],z
def in_3d(px,py,z,A):
    X,Y=(np.asarray(px)-645)/A['k'],(997.5-np.asarray(py))/A['k']; cg,sg=math.cos(A['g']),math.sin(A['g']); x,y=X*cg-Y*sg,X*sg+Y*cg; return A['cam']+np.asarray(z)[...,None]*(A['w']+A['r']*(x/A['d'])[...,None]+A['u']*(y/A['d'])[...,None])
def fitto(V,F,m=4):
    """punti fitti su una superficie (triangoli o quadrati)"""
    q=[V[F[:,i]] for i in range(F.shape[1])]; q=q if len(q)==4 else q+[q[2]]; a=(np.arange(m)+.5)/m; return np.concatenate([(1-u)*(1-v)*q[0]+u*(1-v)*q[1]+u*v*q[2]+(1-u)*v*q[3] for u in a for v in a])
class Fondo:
    """quanto e' lontana dalla camera la prima cosa che si vede in ogni punto (celle di 4 pixel)"""
    def __init__(s,A,superfici,capelli,cella=4,perc=.12):
        from scipy.ndimage import distance_transform_edt as edt, minimum_filter as mf, gaussian_filter as gf
        s.A,s.c=A,cella; nx,ny=1500//cella,2300//cella; Z=np.full((ny,nx),np.inf)
        def celle(P): x,y,z=in_px(P,A); i,j=((y+150)//cella).astype(int),((x+105)//cella).astype(int); m=(i>=0)&(i<ny)&(j>=0)&(j<nx); return i[m],j[m],z[m]
        for P in superfici: i,j,z=celle(P); np.minimum.at(Z,(i,j),z)
        for P in capelli:
            i,j,z=celle(P.reshape(-1,3).astype('f8')); k=i*nx+j; o=np.lexsort((z,k)); k,z=k[o],z[o]; u,ini,cn=np.unique(k,return_index=True,return_counts=True); ok=cn>=6; q=z[ini+np.minimum((cn*perc).astype(int),cn-1)]; Z.ravel()[u[ok]]=np.minimum(Z.ravel()[u[ok]],q[ok])
        b=np.isinf(Z); I=edt(b,return_distances=False,return_indices=True); Z=Z[tuple(I)]; s.Z=gf(mf(Z,3),1.2)
    def z(s,px,py):
        from scipy.ndimage import map_coordinates as mc
        return mc(s.Z,[(np.asarray(py)+150)/s.c-.5,(np.asarray(px)+105)/s.c-.5],order=1,mode='nearest')
# macchie di sole sui capelli, nelle posizioni della foto: centro x,y (px), raggi, inclinazione (gradi), forza
MACCHIE=TL.ciocche_mano__MACCHIE
def gobo(F,pos,X,Y,Z,D,mez=(330.,430.),cella=1.6,macchie=MACCHIE,nitide=1.6):
    """sagoma del sole (immagine sul piano a distanza D dalla lampada) che illumina i capelli solo dentro le macchie disegnate sulla foto. X,Y,Z = assi della lampada (Blender)"""
    ny,nx=F.Z.shape; i,j=np.mgrid[0:ny,0:nx]; px,py=(j.ravel()+.5)*F.c-105,(i.ravel()+.5)*F.c-150; P=in_3d(px,py,F.Z.ravel(),F.A); m=np.zeros(len(px))
    for cx,cy,rx,ry,an,fo in macchie: a=math.radians(an); u,v=px-cx,py-cy; r=((u*math.cos(a)+v*math.sin(a))/rx)**2+((-u*math.sin(a)+v*math.cos(a))/ry)**2; m=np.maximum(m,fo*np.exp(-r**nitide*.7))
    w=B(P)-B(pos); z=np.abs(w@Z); u,v=w@X/z*D,w@Y/z*D; W,H=int(2*mez[0]/cella),int(2*mez[1]/cella); a,b=((u+mez[0])/cella).astype(int),((v+mez[1])/cella).astype(int); k=(a>=0)&(a<W)&(b>=0)&(b<H); S=np.zeros((H,W)); N=np.zeros((H,W)); np.add.at(S,(b[k],a[k]),m[k]); np.add.at(N,(b[k],a[k]),1.); I=G(S,1.3)/np.maximum(G(N,1.3),.02); return np.clip(I,0,1).astype('f4')          # riga 0 = v piu' basso
def lungo(pts,K):
    """curva morbida per i punti dati (px), K punti a passo costante"""
    a=np.array(pts,float); s=np.r_[0,np.cumsum(np.hypot(*np.diff(a,axis=0).T))]; t=np.linspace(0,s[-1],K); return np.stack([PC(s,a[:,0])(t),PC(s,a[:,1])(t)],1) if len(a)>2 else np.stack([np.interp(t,s,a[:,i]) for i in (0,1)],1)
def ciocca(F,pts,n,larg,alza=(2.,2.),fini=.40,seme=0,K=70,raggio=(.036,.050),fascio=7,spess=.35,ondul=1.,campo=None):
    """n capelli attorno alla linea pts (px). larg = mezza larghezza in mm lungo la ciocca; alza = quanto sta sopra la superficie (mm, inizio e fine); fini = quanto si sfila la punta"""
    from scipy.ndimage import gaussian_filter1d as g1, minimum_filter1d as m1
    rg=np.random.default_rng(100+seme); A=F.A; L=lungo(pts,K); z=F.z(L[:,0],L[:,1]); z=g1(m1(z,5,mode='nearest'),3.,mode='nearest'); t=np.linspace(0,1,K); z=z-np.interp(t,np.linspace(0,1,len(alza)),alza); C=in_3d(L[:,0],L[:,1],z,A)
    tg=norm(np.gradient(C,axis=0)); vi=norm(A['cam']-C); la=norm(np.cross(tg,vi)); W=np.interp(t,np.linspace(0,1,len(larg)),larg); nf=max(1,n//fascio); b=rg.integers(0,nf,n); o=np.stack([np.clip(rg.normal(0,.5,nf),-1.1,1.1),rg.normal(0,.5,nf)],1)[b]; ds=float(np.linalg.norm(np.diff(C,axis=0),axis=1).mean()); ap=ss(0,.10,t)
    P=C[None]+(o[:,:1]*W[None])[...,None]*la[None]+(o[:,1:]*W[None]*spess)[...,None]*vi[None]
    P=P+rg.normal(0,.13,n)[:,None,None]*la[None]+rg.normal(0,.13,n)[:,None,None]*vi[None]; P+=(liscio1(nf,K,rg,80,ds)[b]*(1.1*ondul)+liscio1(nf,K,rg,34,ds)[b]*(.22*ondul)+liscio1(n,K,rg,60,ds)*(.22*ondul))*ap[None,:,None]
    f=1-fini*(.65*rg.random(nf)[b]**1.3+.35*rg.random(n)**1.6); P=accorcia(P.astype('f4'),np.clip(f,.2,1.)); P=accorcia(P[:,::-1],1-.16*rg.random(n)*(alza[0]<0))[:,::-1].copy(); 
    if campo is not None: _urti(P,campo.f,campo.o.astype('f8'),campo.h,(.8+1.2*rg.random(n)).astype('f4'),2)
    R=(rg.uniform(*raggio,n)[:,None]*(1-.82*ss(.74,1.,t))[None]).astype('f4'); return P,R,np.clip(.5+.18*rg.standard_normal(n),0,1).astype('f4')
# fili isolati che prendono il sole, letti dalla foto a uno a uno (px): sono quelli che fanno sembrare veri i capelli sopra la fronte
FILI=TL.ciocche_mano__FILI
FORZE=TL.ciocche_mano__FORZE
TOLTI=TL.ciocche_mano__TOLTI                                           # questi li disegna gia' lo strato letto dalla foto
def fili_luce(F,seme=3,K=60):
    """-> P,R,luce: ogni filo della foto, con un compagno ogni tanto"""
    rg=np.random.default_rng(seme); P=[];R=[];l=[]; t=np.linspace(0,1,K)
    for i,(pt,fo) in enumerate(zip(FILI,FORZE)):
        if i in TOLTI: continue
        for j in range(1+int(rg.random()<.20)):
            q=np.array(pt,float)+(rg.normal(0,2.2,2) if j else 0); p,_,_=ciocca(F,q,1,(0,0),alza=(2.6,3.4),fini=.0 if not j else .3,seme=400+i*7+j,K=K,ondul=.35); P.append(p); R.append((.022*(1-.2*j)*(1-.6*ss(.8,1.,t))*(.6+.4*ss(0,.15,t)))[None].astype('f4')); l.append(fo*(1 if not j else .5))
    return np.concatenate(P),np.concatenate(R),np.array(l,'f4')
def materiale_fili(forza=1.):
    """filo nero colpito dal sole: luccica a tratti lungo il capello"""
    m=bpy.data.materials.new('fili_luce'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes.new; L=nt.links.new; o=N('ShaderNodeOutputMaterial'); h=N('ShaderNodeBsdfHairPrincipled'); h.model='CHIANG'; h.parametrization='ABSORPTION'; h.inputs['Absorption Coefficient'].default_value=(3.,3.4,3.6); h.inputs['Roughness'].default_value=.12; h.inputs['Radial Roughness'].default_value=.26; e=N('ShaderNodeEmission'); e.inputs[0].default_value=(.90,.93,1.,1); ad=N('ShaderNodeAddShader')
    hi=N('ShaderNodeHairInfo'); cv=N('ShaderNodeCombineXYZ'); L(ma(nt,'MULTIPLY',hi.outputs['Intercept'],1.),cv.inputs[0]); L(ma(nt,'MULTIPLY',hi.outputs['Random'],57.),cv.inputs[1]); n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=13.; n.inputs['Detail'].default_value=2.; L(cv.outputs[0],n.inputs['Vector']); mr=N('ShaderNodeMapRange'); mr.inputs[1].default_value=.40; mr.inputs[2].default_value=.62; mr.inputs[3].default_value=.08; mr.inputs[4].default_value=1.; L(n.outputs[0],mr.inputs[0])
    at=N('ShaderNodeAttribute'); at.attribute_name='luce'; at.attribute_type='GEOMETRY'; i_=hi.outputs['Intercept']; bo=ma(nt,'MULTIPLY',ma(nt,'MINIMUM',ma(nt,'MULTIPLY',i_,9.),1.),ma(nt,'MINIMUM',ma(nt,'MULTIPLY',ma(nt,'SUBTRACT',1.,i_),6.),1.)); L(ma(nt,'MULTIPLY',ma(nt,'MULTIPLY',ma(nt,'MULTIPLY',mr.outputs[0],at.outputs['Fac']),bo),forza),e.inputs[1]); L(h.outputs[0],ad.inputs[0]); L(e.outputs[0],ad.inputs[1]); L(ad.outputs[0],o.inputs[0]); return m
# ciocche attorno al viso, lette dalla foto (px): a sinistra una ciocca sottile attraversa la guancia fino al mento, a destra i capelli rientrano sotto la mandibola
CIOCCHE=TL.ciocche_mano__CIOCCHE
CIOCCHE.update(                                                       # le lunghezze sulle spalle, scalate e mosse come nella foto
 sx_spalla=dict(pts=[(236,780),(208,880),(165,960),(95,1012),(10,1050),(-60,1078)],n=430,larg=(10,10,9,6,3.5,2.),alza=(-9.,1.5,3.,3.,4.),fini=.50,seme=21),
 sx_c=dict(pts=[(440,760),(474,850),(477,925),(448,990),(392,1032)],n=300,larg=(6,7,6,4.5,2.),alza=(-9.,2.5,4.,5.),fini=.45,seme=22),
 sx_giu=dict(pts=[(330,800),(318,940),(300,1040),(262,1130),(190,1220),(90,1290),(-10,1335)],n=560,larg=(10,11,11,10,8,5,3),alza=(-9.,1.,3.,4.,4.),fini=.52,seme=23),
 sx_dentro=dict(pts=[(352,820),(345,980),(355,1080),(395,1170),(470,1235),(590,1262)],n=440,larg=(9,9,9,8,5.5,2.5),alza=(-9.,1.,3.,4.,4.),fini=.52,seme=24),
 sx_fuori=dict(pts=[(186,800),(152,930),(100,1030),(55,1140),(0,1220)],n=320,larg=(7,8,7,5,3),alza=(-9.,1.,3.,4.),fini=.50,seme=25),
 dx_dentro=dict(pts=[(690,790),(654,890),(641,980),(668,1075),(735,1150),(840,1225)],n=440,larg=(7,8,8,8,6,3),alza=(-9.,2.,4.,4.,4.),fini=.50,seme=26),
 dx_spalla=dict(pts=[(905,800),(960,920),(1030,1030),(1100,1150),(1190,1265),(1300,1350)],n=760,larg=(12,14,15,13,10,5),alza=(-9.,1.,3.,4.,4.),fini=.48,seme=28),
 dx_giu=dict(pts=[(820,840),(850,980),(905,1110),(985,1230),(1100,1330),(1230,1400)],n=760,larg=(12,14,15,13,10,5),alza=(-9.,1.,3.,4.,4.),fini=.48,seme=29),
 dx_mezzo=dict(pts=[(760,860),(765,1000),(800,1110),(870,1210),(980,1290),(1090,1330)],n=540,larg=(10,11,12,10,7,4),alza=(-9.,1.,3.,4.,4.),fini=.50,seme=30),
 dx_voli=dict(pts=[(930,810),(1005,890),(1080,950),(1160,965)],n=26,larg=(5,8,10,10),alza=(-3.,3.,8.,10.),fini=.60,seme=31))
def sfilate(v,rg,quante=5):
    """ciuffetti sottili che si staccano da una ciocca lunga e finiscono ognuno per conto suo: le punte vere non si chiudono in un uncino"""
    p=np.array(v['pts'],float); t=np.linspace(0,1,len(p)); d=np.gradient(p,axis=0); d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9; no=np.stack([-d[:,1],d[:,0]],1); out=[]
    for j in range(quante):
        a=rg.normal(0,1)*34; b=rg.normal(0,1)*13; q=p+no*(a*t**1.7+b*np.sin(np.pi*t))[:,None]; f=rg.uniform(.72,1.10); q=np.stack([np.interp(np.linspace(0,f,len(p)),t,q[:,k],right=q[-1,k]+(q[-1,k]-q[-2,k])*(f-1)*(len(p)-1)) for k in (0,1)],1) if f<=1 else np.vstack([q,q[-1]+(q[-1]-q[-2])*(f-1)*3])
        w=rg.uniform(.7,1.); out.append(dict(pts=[tuple(x) for x in q],n=int(rg.integers(10,34)),larg=(2.6*w,2.8*w,2.6*w,2.4*w,2.0*w,1.6*w),alza=(-5.,2.2,3.8,4.6,5.),fini=.62,seme=int(rg.integers(1000,99999)),ondul=1.5))
    return out
def ciocche_viso(F,campo=None,quali=None):
    rg=np.random.default_rng(61); L=[]
    for k,v in CIOCCHE.items():
        if quali is not None and k not in quali: continue
        if v['seme']>=21 and v['n']>100: v=dict(v,larg=tuple(np.array(v['larg'])*np.interp(np.linspace(0,1,len(v['larg'])),[0,.5,1],[1.,1.05,1.7])),fini=.66,n=int(v['n']*.95)); L+=sfilate(v,rg)
        L.append(v)
    out=[ciocca(F,campo=campo,**v) for v in L]; return tuple(np.concatenate([o[i] for o in out]) for i in range(3))
