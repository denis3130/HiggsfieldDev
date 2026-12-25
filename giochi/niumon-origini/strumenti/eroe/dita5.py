# pose vere delle dita (aperta, tesa, pugno, presa): ogni falange si ferma dove tocca palmo, manico o altre dita -> dita.json
import sys,json,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from posa2 import *; from rig import m2q; from scipy.optimize import minimize; from numba import njit; import trimesh; from trimesh.ray.ray_pyembree import RayMeshIntersector
Pn=np.load(B+'riposo_gioco.npy',allow_pickle=True).item(); g=np.load(B+'gioco_unito.npz'); hh=np.load(B+'gioco_pesi2.npz'); PV,NV,o_,w_=g['P'].astype(float),hh['N'].astype(float),hh['o'],hh['ww']; I0=g['L0'][:g['nt'][0]]
def peso(n): return (w_*(o_==KT[n])).sum(1)
@njit(cache=True)
def dseg(a,b,c,d):
    u_=b-a; v=d-c; w=a-c; A=(u_*u_).sum(); B_=(u_*v).sum(); C=(v*v).sum(); D=(u_*w).sum(); E=(v*w).sum(); de=A*C-B_*B_; s=min(max((B_*E-C*D)/de,0.),1.) if de>1e-14 else 0.; t=(B_*s+E)/C
    if t<0: t=0.; s=min(max(-D/A,0.),1.)
    elif t>1: t=1.; s=min(max((B_-D)/A,0.),1.)
    q=w+u_*s-v*t; return np.sqrt((q*q).sum())
@njit(cache=True)
def rr(a,th): c=np.cos(th); s=np.sin(th); X=np.array([[0.,-a[2],a[1]],[a[2],0.,-a[0]],[-a[1],a[0],0.]]); return np.eye(3)+s*X+(1-c)*(X@X)
@njit(cache=True)
def cat(J,A0,A1,A2): G=A0; p=np.empty((4,3)); p[0]=J[0]; p[1]=p[0]+G@(J[1]-J[0]); G=G@A1; p[2]=p[1]+G@(J[2]-J[1]); G=G@A2; p[3]=p[2]+G@(J[3]-J[2]); return p
@njit(cache=True)
def alt(p,h0,h,o,av,fi,pa):   # altezza sopra il palmo
    x=((p-o)*av).sum()/.002; y=((p-o)*fi).sum()/.002; i=min(max(int(round(x))+20,0),h.shape[0]-1); j=min(max(int(round(y))+40,0),h.shape[1]-1); return ((p-o)*pa).sum()-h[i,j]
def mano(s):
    H=np.array(Pn[s+'Hand']); J={d:np.array([Pn[f'{s}Hand{d}{i}'] for i in(1,2,3,4)],float) for d in DITA}; av=u(J['Middle'][0]-H); fia=u(J['Index'][0]-J['Pinky'][0]); fia=u(fia-av*(fia@av)); pal=np.cross(av,fia); pal=pal if (J['Thumb'][2]-J['Index'][0])@pal>0 else -pal; AX={}
    for d in DITA:
        x=[u(J[d][i+1]-J[d][i]) for i in range(3)]
        if d=='Thumb': ob=u(J['Pinky'][0]*.5+J['Ring'][1]*.5+pal*.015-J['Thumb'][1]); AX[d]=np.array([u(np.cross(y,ob)) for y in x])
        else: AX[d]=np.array([u(np.cross(y,pal)) for y in x])
    r={}
    for d in DITA:
        for i in(3,2,1):
            q=peso(f'{s}Hand{d}{i}')>.5; a,b=J[d][i-1],J[d][i]; e=u(b-a); L=np.linalg.norm(b-a); x=PV[q]-a; t=x@e; k=(t>L*.2)&(t<L*(.95 if i<3 else .7)); r[d,i]=float(np.median(np.linalg.norm(x[k]-t[k,None]*e,axis=1))) if k.sum()>4 else .009
        if d!='Thumb': r[d,1]=min(r[d,1],r[d,2]*1.12)
    # rilievo del palmo visto da fuori (senza dita ne' pollice)
    m_=peso(s+'Hand')>.62; F=I0[m_[I0].all(1)]; ry=RayMeshIntersector(trimesh.Trimesh(PV,F,process=False)); gx,gy=np.arange(-20,80),np.arange(-40,41); O=(H+gx[:,None,None]*.002*av+gy[None,:,None]*.002*fia+pal*.12).reshape(-1,3); loc,ri,_=ry.intersects_location(O,np.tile(-pal,(len(O),1)),multiple_hits=False); h=np.full(len(O),-9.); h[ri]=(loc-H)@pal; h=h.reshape(100,81); return dict(s=s,H=H,J=J,pal=pal,av=av,fia=fia,AX=AX,r=r,h=h)
def catena(M,d,A): return cat(M['J'][d],*[np.ascontiguousarray(a) for a in A])
def fle(M,d,a,lat=0): A=[rr(M['AX'][d][i],np.radians(a[i])) for i in(0,1,2)]; A[0]=rr(M['pal'],np.radians(lat))@A[0]; return A
def fuori(M,p,q,ra): return min(alt(p+(q-p)*t,0.,M['h'],M['H'],M['av'],M['fia'],M['pal']) for t in(.2,.5,.8,1.))-ra
def risolvi(s):
    M=mano(s); J,r,pal,av,fia,H=M['J'],M['r'],M['pal'],M['av'],M['fia'],M['H']; sg=1 if np.cross(pal,av)@fia>0 else -1; pose={'aperta':{},'tesa':{},'pugno':{},'presa':{}}; L=[s+' raggi mm '+str({f'{d[0]}{i}':round(v*1000,1) for (d,i),v in r.items()})]
    for d,a in {'Index':(7,12,7),'Middle':(11,16,9),'Ring':(14,20,11),'Pinky':(16,22,12),'Thumb':(3,8,8)}.items(): pose['aperta'][d]=fle(M,d,a)
    for d,a,l in(('Index',(-7,-1,0),2),('Middle',(-6,0,0),0),('Ring',(-5,1,0),-2),('Pinky',(-6,2,0),-5),('Thumb',(-10,-6,-8),0)): pose['tesa'][d]=fle(M,d,a,l*sg)
    giu=.0065 if s=='Left' else .0115
    for d,a0,c0_ in(('Index',86,84),('Middle',87,72),('Ring',88,72),('Pinky',88,68)):
        for b in np.arange(70,113,.5):
            c=c0_*min(1,b/95); p=catena(M,d,fle(M,d,(a0,b,c))); f3=fuori(M,p[2],p[3],r[d,3]); f1=dseg(p[2],p[3],p[0],p[1])-(r[d,3]+r[d,1])
            if f3<-giu or f1<-.006: break
        pose['pugno'][d]=fle(M,d,(a0,b,c)); L.append(f'  pugno {d} {a0} {b:.0f} {c:.0f} palmo mm {f3*1000:.1f} dito su dito mm {f1*1000:.1f}')
    rm=.0135; ax=u(fia+av*.30); m=(J['Index'][0]+J['Pinky'][0])/2+av*.002; hs=[alt(m+ax*t+e*av,0.,M['h'],H,av,fia,pal) for t in np.linspace(-.032,.032,9) for e in(-.006,0,.006)]; hs=np.array(hs); hs=hs[hs<1]; su_=-np.percentile(hs,30); h=su_+rm-.0025; ce=m+pal*h; c0,c1=ce-ax*.14,ce+ax*.14; L.append(f'  palmo sopra le nocche mm {su_*1000:.1f} manico alto mm {h*1000:.1f}')
    for d in('Index','Middle','Ring','Pinky'):
        def costo(a):
            p=catena(M,d,fle(M,d,a)); c=0
            for i in(1,2,3): x=dseg(p[i-1],p[i],c0,c1)-(rm+r[d,i]*.95); c+=min(x+.0006,0)**2*3e6+max(x,0)**2*(1e5,6e5,6e5)[i-1]
            f=fuori(M,p[2],p[3],r[d,3]); c+=min(f+.003,0)**2*1e6
            for x,lo,hi in zip(a,(15,20,12),(84,108,68)): c+=max(lo-x,0,x-hi)**2*.05
            return c+2e-4*(a[2]-.62*a[1])**2+1e-4*(a[0]-55)**2
        b=min((minimize(costo,x0,method='Nelder-Mead',options=dict(maxiter=300,xatol=.1,fatol=1e-4)) for x0 in((45,60,35),(65,75,45),(30,85,50))),key=lambda z:z.fun); p=catena(M,d,fle(M,d,b.x)); pose['presa'][d]=fle(M,d,b.x); L.append(f'  presa {d} {b.x.round().astype(int).tolist()} distanze mm {[round((dseg(p[i-1],p[i],c0,c1)-rm-r[d,i])*1000,1) for i in(1,2,3)]}')
    T_=J['Thumb']; lungo=u(T_[2]-T_[1])
    def pollice(x): n=np.linalg.norm(x[:3]); return [rr(x[:3]/n,n) if n>1e-9 else np.eye(3),rr(M['AX']['Thumb'][1],x[3])@rr(lungo,x[5]),rr(M['AX']['Thumb'][2],x[4])]
    for nome in('pugno','presa'):
        F={d:catena(M,d,pose[nome][d]) for d in DITA[1:]}
        if nome=='pugno': su=(F['Index'][1]*.35+F['Index'][2]*.65)*.4+(F['Middle'][1]*.35+F['Middle'][2]*.65)*.6; fu=u(np.cross(F['Middle'][2]-F['Middle'][1],fia)); fu=fu if fu@pal>0 else -fu; tg=su+fu*(r['Middle',2]+r['Thumb',3]*.95)
        else: su=(F['Index'][2]+F['Index'][3])*.25+(F['Middle'][2]+F['Middle'][3])*.25; fu=su-ce; fu=u(fu-ax*(fu@ax)); tg=su+fu*(r['Middle',3]+r['Thumb',3])*.95
        def costo(x):
            p=catena(M,'Thumb',pollice(x)); pad=(p[2]*.35+p[3]*.65); c=((pad-tg)**2).sum()*3e4
            for i in(1,2,3):
                for d in DITA[1:]:
                    for j in(1,2,3): e=dseg(p[i-1],p[i],F[d][j-1],F[d][j])-(r['Thumb',i]*(.6 if i==1 else .93)+r[d,j]*.93); c+=min(e,0)**2*(4e5 if i>1 else 4e4)
                if nome=='presa' and i>1: e=dseg(p[i-1],p[i],c0,c1)-(rm+r['Thumb',i]*.93); c+=min(e,0)**2*6e5
            return c+.35*(x[:3]**2).sum()+.10*(x[3]-.25)**2+.10*(x[4]-.35)**2+.5*x[5]**2+30*(max(np.linalg.norm(x[:3])-.85,0)**2+max(x[3]-.95,0,-.25-x[3])**2+max(x[4]-1.15,0,-.15-x[4])**2+max(abs(x[5])-.35,0)**2)
        b=min((minimize(costo,x0,method='Powell',options=dict(maxiter=25,xtol=3e-3,ftol=1e-3)) for x0 in(np.r_[pal*.3,.3,.4,0],np.r_[av*.4,.4,.5,0],np.r_[-av*.4,.4,.5,0],np.r_[fia*.3,.4,.5,0],np.r_[-fia*.3,.3,.4,0])),key=lambda z:z.fun); p=catena(M,'Thumb',pollice(b.x)); pose[nome]['Thumb']=pollice(b.x); pad=(p[2]*.35+p[3]*.65); L.append(f'  pollice {nome} costo {b.fun:.2f} dal punto mm {np.linalg.norm(pad-tg)*1000:.1f} gradi {np.degrees(b.x).round().astype(int).tolist()}')
    O={n:{d:[m2q(np.asarray(q_)[None])[0].round(5).tolist() for q_ in pose[n][d]] for d in DITA} for n in pose}; O['manico']=dict(centro=(ce-H).round(5).tolist(),asse=ax.round(5).tolist(),palmo=pal.round(5).tolist(),avanti=av.round(5).tolist(),raggio=rm); return s,O,'\n'.join(L)
if __name__=='__main__':
    t0=time.time(); 
    with Pool(2) as p: R=p.map(risolvi,('Left','Right'))
    for s,O,l in R: print(l)
    json.dump({s:O for s,O,_ in R},open(B+'dita.json','w')); print(round(time.time()-t0,1))
