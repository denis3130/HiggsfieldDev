# pesi definitivi: vestiti, collo, torsioni, ciocche, cappuccio, cordini, palpebre, ombra nelle pieghe
import sys,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from glb import *; from vedi import *; from pieghe import *; from scheletro import *; from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
Pd=np.load('riposo_tripo.npy',allow_pickle=True).item(); EX=['LeftArmTwist','RightArmTwist','LeftForeArmTwist','RightForeArmTwist','CapF','CapS','CapD','CapR','CapT','Cappuccio','CordS','CordD']; TUTTE=OSSA+EX; KT={n:i for i,n in enumerate(TUTTE)}
def ss(a,b,x): u=np.clip((x-a)/(b-a),0,1); return u*u*(3-2*u)
if __name__=='__main__':
    t=time.time(); g=np.load('gioco_unito.npz'); P,N,Z,na,nt=g['P'],g['N'],g['Z'],int(g['na']),g['nt']; L0=g['L0']; W=np.zeros((len(P),len(TUTTE)),np.float32); W[:na,:52]=g['Wc']; x,y,z=P.T
    _,w=np.unique(np.round(P*20000).astype(np.int64),axis=0,return_inverse=True); w=w.reshape(-1); ns=w.max()+1; J=w[L0]; e=np.unique(np.sort(np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]),1),axis=0); e=e[e[:,0]!=e[:,1]]; A=coo_matrix((np.ones(2*len(e),np.float32),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(ns,ns)).tocsr(); dg=np.maximum(np.asarray(A.sum(1)).ravel(),1); cn=np.bincount(w,minlength=ns)
    def salda(X): return np.stack([np.bincount(w,X[:,k],ns)/cn for k in range(X.shape[1])],1).astype(np.float32)
    # pezzi staccati
    cc=connected_components(A,directed=False)[1]; m=np.bincount(cc); q=np.argsort(-m)[:8]; pr=np.zeros((ns,3),np.float32); pr[w]=P
    for a in q: print('pezzo',m[a],pr[cc==a].min(0).round(3),pr[cc==a].max(0).round(3))
    # cappuccio = tutto quello che sta sopra la piega e non si raggiunge dal busto
    I0=L0[:nt[0]]; ct=P[I0].mean(1); zt=Z[I0[:,0]]; m=(ct[:,1]>1.10)&(np.abs(ct[:,0])<.25)&(zt==1); ti,G,sn,c3=regione(P[:na],I0,m,2); s=np.where((c3[:,1]<1.18)&(np.abs(c3[:,0])<.12))[0]; kb=cresci(G,sn,c3,s,3.2,7.,.35,.4); k1=np.load('gioco_capp.npz'); cap=np.zeros(na,bool); r=~np.isfinite(kb)&(c3[:,1]>1.33)&(np.abs(c3[:,0])<.135); cap[I0[ti[r]].ravel()]=True; cap[I0[k1['ti'][np.isfinite(k1['k1'])]].ravel()]=True; cord=np.zeros(na,bool)
    print('cappuccio',cap.sum(),P[:na][cap].min(0).round(3),P[:na][cap].max(0).round(3)); cap=np.r_[cap,np.zeros(len(P)-na,bool)]
    # busto alto: niente testa sui vestiti
    B=np.arange(len(P))<na; ve=B&(y>1.05)&(np.abs(x)<.30); mv=W[ve,KT['Head']]+W[ve,KT['Neck']]*.75; W[ve,KT['Head']]=0; W[ve,KT['Neck']]*=.25; W[ve,KT['Spine2']]+=mv
    for s in('Left','Right'): k=KT[s+'Shoulder']; W[cap,KT['Spine2']]+=W[cap,k]*.6; W[cap,k]*=.4
    co=B&(Z==3)&(y>1.25); W[co]=0; W[co,KT['Spine2']]=.9; W[co,KT['Neck']]=.1
    pc=B&(Z==0)&(y>1.30); W[pc]=0; W[pc,KT['Spine2']]=1
    # testa e collo
    T=~B; s_=(y-1.4813)+.55*(z+.03); h=np.where(Z==0,ss(-.030,.034,s_),1); CG=np.load('collo_griglia.npz'); AX=CG['AX']; yc=np.interp(np.arctan2(x-AX[0],z-AX[1]),CG['TH'],CG['yb']+.0075,period=2*np.pi); lo=1-ss(yc+.004,yc+.055,y); W[T]=0; W[T,KT['Head']]=h[T]; W[T,KT['Spine2']]=(1-h[T])*lo[T]; W[T,KT['Neck']]=(1-h[T])*(1-lo[T])
    # ammorbidisco i pesi del corpo
    S=salda(W[:, :52]); fx=salda((T|co|pc)[:,None].astype(np.float32))[:,0]>.5
    for _ in range(6): S1=.5*S+.5*(A@S)/dg[:,None]; S1[fx]=S[fx]; S=S1
    pr=np.zeros((ns,3),np.float32); pr[w]=P; da=np.minimum(*[np.linalg.norm(pr-(np.array(Pd[s+'Arm'])+[0,-.055,0]),axis=1) for s in('Left','Right')]); lam=(ss(.17,.10,da)*.65*(~fx))[:,None].astype(np.float32); q=np.where(lam[:,0]>0)[0]; Aq=A[q]; 
    for _ in range(60): S[q]=(1-lam[q])*S[q]+lam[q]*(Aq@S)/dg[q,None]
    W[:,:52]=S[w]
    # bracciale: un pezzo rigido
    br=Z==6; W[br]=W[br].mean(0)
    # torsioni
    for s in('Left','Right'):
        a,b,c=Pd[s+'Arm'],Pd[s+'ForeArm'],Pd[s+'Hand']
        for o,tw,p,q,r0,r1 in((s+'Arm',s+'ArmTwist',a,b,.12,.80),(s+'ForeArm',s+'ForeArmTwist',b,c,.05,.90)):
            d=(q-p)/np.linalg.norm(q-p); tt=((P-p)@d)/np.linalg.norm(q-p); f=ss(r0,r1,tt); f=np.where(br,f[br].mean() if br.any() else 0,f); k=W[:,KT[o]].copy(); W[:,KT[tw]]=k*f; W[:,KT[o]]=k*(1-f)
    # ciocche
    H=Z==7; fi=np.arctan2(x,z-.005); bump=lambda c,l:np.maximum(np.cos(np.clip((np.abs((fi-c+np.pi)%(2*np.pi)-np.pi))/l,0,1)*np.pi/2),0)**2; D={'CapF':bump(0,1.05)*ss(1.685,1.590,y),'CapS':bump(1.45,1.25)*ss(1.675,1.545,y),'CapD':bump(-1.45,1.25)*ss(1.675,1.545,y),'CapR':bump(np.pi,1.35)*ss(1.640,1.500,y)*.85}; tot=sum(bump(c,l) for c,l in((0,1.05),(1.45,1.25),(-1.45,1.25),(np.pi,1.35)))+1e-6
    for k,v in D.items(): v=.92*v/np.maximum(tot,1)*H; W[:,KT[k]]=v; W[:,KT['Head']]-=v
    tp=ss(1.724,1.744,y)*H*.95; W[:,KT['CapT']]=tp*W[:,KT['Head']]; W[:,KT['Head']]*=1-tp
    # cappuccio che dondola: fermo al collo, libero in fondo dietro
    v=ss(-.075,-.150,z)*ss(1.42,1.27,y)*.85*cap; W[:,KT['Cappuccio']]=v; W[:,:52]*=(1-v)[:,None]
    W=np.maximum(W,0); W[W<.004]=0; o=np.argsort(-W,1)[:,:4]; ww=np.take_along_axis(W,o,1); ww/=ww.sum(1,keepdims=True); print('persi',round(float(1-(np.sort(W,1)[:,-4:].sum(1)/W.sum(1)).min()),3),round(time.time()-t,1))
    # palpebre: quanto si muove ogni punto quando l'occhio si chiude
    pal=np.zeros(len(P),np.float32); OC={}
    for la,ce in((1,(.0323,1.5965,.0685,.028)),(-1,(-.0309,1.5956,.0679,.0282))):
        q=T&(Z==8)&(np.sign(x)==la); xs=np.linspace(np.abs(x[q]).min(),np.abs(x[q]).max(),25); xa=np.abs(x); up=[];dn=[]
        for k in xs: f=q&(np.abs(xa-k)<.0016); up.append(y[f].max()); dn.append(y[f].min())
        up,dn=np.array(up),np.array(dn); hh=np.maximum(up-dn,0); ku=np.polyfit(xs,up,4); kd=np.polyfit(xs,dn,4); hm=hh.max(); xe=np.clip(xa,xs[0],xs[-1]); yu=np.polyval(ku,xe); yd=np.polyval(kd,xe); hr=np.clip((yu-yd)/hm,0,1); co_=np.maximum(ss(xs[0]-.006,xs[0]+.004,xa),0); fu=np.where(xa>xs[-1],np.maximum(hr,.22)*ss(.078,xs[-1],xa),np.maximum(hr,.22*ss(xs[-1]-.012,xs[-1],xa)))*co_
        lat=T&(np.sign(x)==la)&(z>.05)&(Z!=7)&(Z!=8); su=lat&(y>yu-.0022-.2*np.maximum(xa-xs[-1],0)); pal[su]=(fu*ss(.0105,.0015,y-yu))[su]; gi=lat&(y<yd+.0008)&(xa<xs[-1]+.002); pal[gi]=-(.16*hr*ss(.007,.0,yd-y))[gi]; OC[la]=dict(c=ce,ap=float(hm),xs=(float(xs[0]),float(xs[-1]))); print('occhio',la,'apre mm',round(hm*1000,1),'angolo',round(float(np.degrees(hm/ce[3])),1))
    print('palpebre',(np.abs(pal)>.01).sum(),round(time.time()-t,1))
    # ombra nelle pieghe (raggi corti)
    from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
    sc=rs.EmbreeScene(); TriangleMesh(sc,P[L0].astype(np.float32)); nr=40; k=np.arange(nr)+.5; f1=np.pi*(1+5**.5)*k; r_=np.sqrt(k/nr); hz=np.sqrt(1-k/nr); dd=np.stack([r_*np.cos(f1),r_*np.sin(f1),hz],1); n=N; a_=np.where(np.abs(n[:,1:2])<.9,np.array([[0,1,0.]]),np.array([[1,0,0.]])); tx=np.cross(a_,n); tx/=np.linalg.norm(tx,axis=1,keepdims=True); ty=np.cross(n,tx); R=np.where(T,.045,.11).astype(np.float32); ao=np.zeros(len(P),np.float32); O=(P+n*.0012).astype(np.float32)
    for q in dd: v=(tx*q[0]+ty*q[1]+n*q[2]).astype(np.float32); di=sc.run(O,v,query='DISTANCE'); ao+=np.where(di<R,(1-di/R)**.8,0)
    ao=1-ao/nr; Q=salda(ao[:,None]); 
    for _ in range(2): Q=.5*Q+.5*(A@Q)/dg[:,None]
    ao=Q[w,0]; print('ombra',np.percentile(ao,[1,10,50,90]).round(2),round(time.time()-t,1))
    nb=T&(y<yc+.022)&(Z==0); Nw=salda(N.astype(np.float32)); nn=np.zeros(ns,bool); nn[w[nb]]=1; q=np.where(nn)[0]; Aq=A[q]
    for _ in range(40): Nw[q]=.3*Nw[q]+.7*(Aq@Nw)/dg[q,None]; Nw[q]/=np.linalg.norm(Nw[q],axis=1,keepdims=True)
    N2=N.copy(); N2[nb]=Nw[w[nb]]; np.savez('gioco_pesi.npz',N=N2,o=o.astype(np.uint8),ww=ww.astype(np.float32),pal=pal,ao=ao,cap=cap,w=w); import json; json.dump({str(k):v for k,v in OC.items()},open('gioco_occhi.json','w'))
