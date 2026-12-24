from fuoco_mis import *
from chiavi import _frazione
M=guardia(.2).istante(0); R,P=M.mondo(); RP=(R['Spine']@RB['Spine'].T)[0]; O=P['Spine'][0]+RP@(OP-PB['Spine']); inv=lambda V:((V-O)@RP)*FL
W=mondo_v(M,0); F=inv(stoppino(M,3)[0]+np.array([0,.012,0])); m0=(R['Head']@RB['Head'].T)[0]; H0=P['Head'][0]; n0=(R['neck']@RB['neck'].T)[0]; N0=P['neck'][0]
g=lambda *k: np.concatenate([v for n,v in W.items() if n.startswith(k)])
loc=(g('elm_coppo','elm_visiera','elm_bottone')-H0)@m0; hoff=(H0-N0)@n0; cor=inv(g('bus_petto','bus_bretella','bus_farsetto')); cam=inv(g('elm_camaglio')); sh=np.array([.18,.15,.03])
rng=np.random.default_rng(1); D=nz(rng.normal(size=(9000,3))); D=D[(D[:,0]<.1)&(D[:,1]>.1)&(D[:,2]<-.2)]
best=[]
for yaw in (-28,-36,-44):
  for inc in (-22,-14,-6,4):
    for rol in (10,18,26):
        H=Rang(np.array([[yaw,inc,rol]],float)); Hn=RP@_frazione(H,.42)[0]; Hw=RP@H[0]; E=inv(N0+Hn@hoff+loc@Hw.T); r_=[]; tot=0
        for s in (.20,.27,.40,.60,.90):
            b=(-1e9,)
            for d in D[::3]:
                h=F-d*s; r=np.linalg.norm(h-sh)
                if r>.60 or r<.25 or h[2]<.05: continue
                k=np.linalg.norm(E-h,axis=1).min()
                if k<.03: continue
                cl=seg(E,h+d*BASE,h+d*TIP).min(); ce=seg(cam,h+d*BASE,h+d*TIP).min(); cc=min(np.linalg.norm(cor-h,axis=1).min(),np.linalg.norm(cam-h,axis=1).min())
                m=min(cl-.045,k-.065,ce-.025,cc-.055); sc=min(m,.0)*100-.8*d[0]
                if sc>b[0]: b=(sc,m,d,h,cl,k)
            if len(b)>1: tot+=b[0]; r_.append((s,round(100*b[1],1),b[2].round(2).tolist(),b[3].round(2).tolist(),round(100*b[4],1),round(100*b[5],1)))
            else: tot-=20
        best.append((tot,(yaw,inc,rol),r_))
best.sort(key=lambda x:-x[0])
for b in best[:5]: print(round(b[0],1),b[1]); [print('    ',x) for x in b[2]]
