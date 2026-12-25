# clavicole vere in tutte le mosse: gioco/*.npz -> gioco2/*.npz    python spalle.py [nome ...]
# L'errore: i movimenti arrivano da scheletri che a riposo tengono le braccia aperte (clavicola alta) e i loro abbassamenti venivano sommati
# a un modello che le ha gia' abbassate: spalle a -48 gradi e indietro di 33, cioe' strette e cadenti. Qui la clavicola segue il braccio
# (ritmo della scapola) e del movimento d'origine resta solo lo scarto: respiro, contraccolpi. Il braccio tiene il suo verso nel mondo.
import sys,glob,os,json; from piedi import *; from scipy.interpolate import PchipInterpolator as Pc
DA='/tmp/claude-0/s/894799763055/scratchpad/eroe/mosse_n/gioco/'; A_='/tmp/claude-0/s/894799763055/scratchpad/eroe/mosse_n/gioco2/'
SU_=Pc([-90,-60,-30,0,30,60,90],[-2.5,-.5,3.5,10,18,26,32])                      # quanto sale la clavicola col braccio (gradi)
def verso(e,z,g): e,z=rad(e),rad(z); return np.stack([np.cos(e)*np.cos(z)*g,np.sin(e),np.cos(e)*np.sin(z)],-1)
def avanti(o,su,av): return 15*np.clip(av,0,1)**1.15+13*np.clip(-o,0,1)*np.clip(av+.4,0,1)+15*np.clip(av,-1,0)*np.clip(1-np.maximum(su,0),0,1)-7*np.clip(su,0,1)
def scarto(x,m,per,lim): # quello che il movimento fa in piu' rispetto alla regola, senza la parte fissa
    X=np.stack([m-m.mean(),np.ones(len(m))],1); s=(X[:,0]@(x-x.mean())+40)/(X[:,0]@X[:,0]+40); r=x-x.mean()-s*(m-m.mean()); r=gau(r,1.,per); return lim*np.tanh(.6*r/lim)
def giu(th): # braccia a riposo: erano aperte perche' le spalle erano strette; ora possono scendere
    return Pc([-90,-80,-72,-64,-56,-46,-36,90],[0,-1.5,-4.5,-8.,-7.,-3.,0,0])(th)
def ik(p,g,h,l1,l2,polo): # gomito per spalla p, mano h, lunghezze l1 l2, verso del gomito attuale
    d=h-p; L=np.linalg.norm(d,axis=-1,keepdims=True); d=d/L; L=np.minimum(L,(l1+l2)*.999); a=(l1*l1-l2*l2+L*L)/(2*L); r=np.sqrt(np.maximum(l1*l1-a*a,1e-8)); n=polo-d*(polo*d).sum(-1,keepdims=True); return p+d*a+u(n)*r,p+d*L
def fai(nome):
    z=dict(np.load(DA+nome+'.npz',allow_pickle=True)); per=bool(z['giro']); T=len(z['Q']); R=Ro.from_quat(z['Q'].reshape(-1,4)).as_matrix().reshape(T,NB,3,3); H=z['bacino'].astype(float); X0=fk(R,H); R0=R.copy(); P2=R[:,KC['Spine2']]; inf={}
    for s,g in(('Left',1),('Right',-1)):
        S_,A,F,M=[KC[s+k] for k in('Shoulder','Arm','ForeArm','Hand')]; rc=u(Pd[s+'Arm']-Pd[s+'Shoulder']); ra=u(Pd[s+'ForeArm']-Pd[s+'Arm']); Pt=np.swapaxes(P2,1,2); a=np.einsum('tij,tj->ti',Pt,R[:,A]@ra); c=np.einsum('tij,tj->ti',Pt,R[:,S_]@rc)
        E0=np.degrees(np.arcsin(rc[1])); Z0=np.degrees(np.arctan2(rc[2],rc[0]*g)); th=np.degrees(np.arcsin(np.clip(a[:,1],-1,1))); e=np.degrees(np.arcsin(np.clip(c[:,1],-1,1))); az=np.degrees(np.unwrap(np.arctan2(c[:,2],c[:,0]*g)))
        # il braccio scende verso il corpo (solo se pende e sta di lato)
        lat=np.clip(a[:,0]*g/np.maximum(np.cos(rad(th)),.05),0,1); dg=gau(giu(th)*lat**1.5,1.,per); asse=np.stack([a[:,2]*0,a[:,2]*0,a[:,2]*0+1.],1); D=rm(np.einsum('tij,tj->ti',P2,asse)*rad(dg*g)[:,None])
        for b in(A,F,M): R[:,b]=D@R[:,b]
        a=np.einsum('tij,tj->ti',Pt,R[:,A]@ra); th=np.degrees(np.arcsin(np.clip(a[:,1],-1,1)))
        me=SU_(th); mz=avanti(a[:,0]*g,a[:,1],a[:,2]); E=E0+me+scarto(e,me,per,5.); Z=Z0+mz+scarto(az,mz,per,5.); E,Z=gau(E,1.2,per),gau(Z,1.2,per)
        R[:,S_]=P2@tras(np.broadcast_to(rc,(T,3)),verso(E,Z,g)); inf[s]=(round(float(e.mean())),round(float(E.mean())),round(float(az.mean())),round(float(Z.mean())),round(float(dg.min()),1))
    # mani a terra: restano dov'erano (la spalla nuova non deve sollevarle)
    X=fk(R,H); tocca=0
    for s in LATI:
        A,F,M=[KC[s+k] for k in('Arm','ForeArm','Hand')]; w=gau(ss(.24,.13,X0[:,M,1]),1.,per)
        if w.max()>.02:
            h=X[:,M]*(1-w[:,None])+X0[:,M]*w[:,None]; l1=np.linalg.norm(Pd[s+'ForeArm']-Pd[s+'Arm']); l2=np.linalg.norm(Pd[s+'Hand']-Pd[s+'ForeArm']); q,h2=ik(X[:,A],None,h,l1,l2,X[:,F]-X[:,A]); D1=tras(X[:,F]-X[:,A],q-X[:,A]); D2=tras(X[:,M]-X[:,F],h2-q); R[:,A]=D1@R[:,A]; R[:,F]=D2@R[:,F]; tocca=max(tocca,float(w.max()))
    z['Q']=quat(R).astype(np.float32); os.makedirs(A_,exist_ok=True); np.savez_compressed(A_+nome+'.npz',**z); X=fk(R,H)
    lar=lambda Y:float(np.linalg.norm(Y[:,KC['LeftArm']]-Y[:,KC['RightArm']],axis=1).mean()*100); m=lambda Y,s:Y[:,KC[s+'Hand']]
    sc=max(float(np.degrees(np.linalg.norm(rv(np.swapaxes(R[:-2,KC[s+'Shoulder']],-1,-2)@R[1:-1,KC[s+'Shoulder']])-rv(np.swapaxes(R[1:-1,KC[s+'Shoulder']],-1,-2)@R[2:,KC[s+'Shoulder']]),axis=1)).max()) for s in LATI) if T>3 else 0
    print(f"{nome:17s} S alza {inf['Left'][0]:4d}->{inf['Left'][1]:4d} avanti {inf['Left'][2]:4d}->{inf['Left'][3]:4d} | D {inf['Right'][0]:4d}->{inf['Right'][1]:4d} avanti {inf['Right'][2]:4d}->{inf['Right'][3]:4d} | larghe {lar(X0):.1f}->{lar(X):.1f} cm | mani spostate {100*max(np.linalg.norm(m(X,s)-m(X0,s),axis=1).max() for s in LATI):.0f} cm | giu' {inf['Left'][4]} {inf['Right'][4]} | a terra {tocca:.1f} | scatto {sc:.1f}")
if __name__=='__main__':
    for n in(sys.argv[1:] or sorted(os.path.basename(f)[:-4] for f in glob.glob(DA+'*.npz'))): fai(n)
