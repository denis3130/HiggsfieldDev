# Cuciture e bordi del maglione: un cordoncino di filo lungo il contorno di ogni pezzo
from vestito import *
def contorni(V,F,U,minimo=60.):
    """anelli di bordo di ogni pezzo del cartamodello (uv) -> liste di indici ordinate"""
    k=np.unique(F); q=np.c_[np.round(V[k]/.02),np.round(U[k]*2e4)].astype('i8'); _,i,inv=np.unique(q,axis=0,return_index=True,return_inverse=True); m=np.full(len(V),-1); m[k]=inv.ravel(); rap=k[i]; f=m[F]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
    e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); s=np.sort(e,1); u,ix,c=np.unique(s,axis=0,return_index=True,return_counts=True); b=e[ix[c==1]]; suc={}
    for x,y in b: suc.setdefault(x,[]).append(y)
    out=[]; usati=set()
    for x0 in list(suc):
        if x0 in usati: continue
        g=[x0]; usati.add(x0); x=x0
        while True:
            z=[y for y in suc.get(x,[]) if y not in usati]
            if not z: break
            x=z[0]; usati.add(x); g.append(x)
        P=V[rap[g]]; L=np.linalg.norm(np.diff(P,axis=0),axis=1).sum()
        if L>minimo: out.append(rap[np.array(g)])
    return out
def cordone(V,N,g,passo=3.7,A=1.25,su=.75,liscia=3.,ds=.45):
    from scipy.ndimage import gaussian_filter1d as g1
    P=V[g]; Q=N[g]; chiuso=np.linalg.norm(P[0]-P[-1])<12; 
    if chiuso: P=np.r_[P,P[:1]]; Q=np.r_[Q,Q[:1]]
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; k=np.r_[True,np.diff(d)>1e-6]; P,Q,d=P[k],Q[k],d[k]; s=np.arange(0,d[-1],ds); R=np.stack([np.interp(s,d,P[:,i]) for i in range(3)],1); M=np.stack([np.interp(s,d,Q[:,i]) for i in range(3)],1); md='wrap' if chiuso else 'nearest'; R=g1(R,liscia/ds,axis=0,mode=md); M=norm(g1(M,4*liscia/ds,axis=0,mode=md)); t=norm(np.gradient(R,axis=0)); b=norm(np.cross(M,t)); f=2*np.pi*s/passo
    return (R+b*(A*np.sin(f))[:,None]+M*(su+.45*np.cos(2*f))[:,None]).astype('f4'),M.astype('f4')
def giromanica(V,F,U,passo=7.,A=1.5,su=2.1,liscia=12.,ds=.4,fili=3,verso=(.1045,0,.9945),lati=(-1,),cerca=4.5,sotto=22.):
    """cordoncino di lana lungo la cucitura tra manica e corpo, dalla parte che si vede: una treccia pulita che copre la fessura dove la stoffa si ripiega dentro. Il bordo vero della cucitura sta qualche millimetro sotto: il cordoncino si appoggia sulla superficie che guarda la camera (verso) -> [(punti, normali)]"""
    from scipy.ndimage import gaussian_filter1d as g1; from scipy.spatial import cKDTree
    man=(U[:,0]>.485)&~((U[:,0]>.80)&(U[:,1]>.6)); G_=contorni(V,F,U); M=np.concatenate([g for g in G_ if man[g].mean()>.5]); C=np.concatenate([g for g in G_ if man[g].mean()<=.5]); d,_=cKDTree(V[C]).query(V[M]); M=M[(d<1.8)&(V[M][:,1]>-365)]; o=[]; vd=norm(np.array(verso,float)); ri=norm(np.cross([0,1.,0],vd)); piano=lambda P: np.stack([P@ri,P[:,1]],-1); b_=np.unique(F); S_=V[b_]; tk=cKDTree(piano(S_)); prof=S_@vd
    for sx in lati:
        P=V[M[V[M][:,0]*sx>60]]; c=P.mean(0); w=np.linalg.svd(P-c,full_matrices=False)[2]; t=np.arctan2((P-c)@w[1],(P-c)@w[0]); b=np.linspace(-np.pi,np.pi,241)[:-1]; k=np.stack([np.abs((t-x+np.pi)%(2*np.pi)-np.pi) for x in b]); W=np.exp(-(k/.035)**2)+1e-12; R=(W@P)/W.sum(1,keepdims=True); vuoto=k.min(1)>.10; R=np.r_[R,R[:1]]; l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(R,axis=0),axis=1))]; s_=np.arange(0,l[-1],ds); X=np.stack([g1(np.interp(s_,l,R[:,i]),liscia/ds,mode='wrap') for i in range(3)],1)
        q=tk.query_ball_point(piano(X[::5]),cerca); p0=X[::5]@vd; top=np.array([prof[j][prof[j]<h+sotto].max() if len(j) and (prof[j]<h+sotto).any() else h for j,h in zip(q,p0)]); copre=np.array([bool(len(j)) and prof[j].max()>=h+sotto for j,h in zip(q,p0)]); ok=~copre&(top-p0>-2)&(top-p0<sotto); al=g1(np.interp(np.arange(len(X)),np.arange(len(top))*5,top-p0),9./ds,mode='wrap'); X=X+vd*(al+su)[:,None]; buono=(np.interp(np.arange(len(X)),np.arange(len(ok))*5,ok.astype(float))>.5)&(np.interp(s_,l,np.r_[vuoto,vuoto[:1]].astype(float))<.5)&(X@vd>c@vd-10)
        from scipy.ndimage import binary_closing as bc; buono=bc(np.r_[buono,buono,buono],iterations=int(14/ds))[len(buono):2*len(buono)]; T=norm(np.gradient(X,axis=0)); B_=norm(np.cross(vd,T)); r=np.flatnonzero(np.diff(np.r_[0,buono.astype(int),0])); tr=[(a_,z_) for a_,z_ in zip(r[::2],r[1::2]) if (z_-a_)*ds>12]; print('giromanica',sx,'tratti mm',[round((z_-a_)*ds) for a_,z_ in tr],'sollevato mm',np.percentile(al[buono],[5,50,95]).round(1) if buono.any() else '')
        for h in range(fili):
            f=2*np.pi*(s_/passo+h/fili); p=(X+B_*(A*np.sin(f))[:,None]+vd*(.55*np.cos(2*f))[:,None]).astype('f4'); o+=[(p[a_:z_],np.broadcast_to(vd,(z_-a_,3)).astype('f4')) for a_,z_ in tr]
    return o
def cuciture(V,F,U,N,tieni=None,**k):
    o=[]
    for g in contorni(V,F,U):
        p,m=cordone(V,N,g,**k)
        if tieni is not None:
            q=tieni(p)
            if not q.any(): continue
            run=np.cumsum(~q); 
            for w in np.unique(run[q]): j=np.flatnonzero((run==w)&q); (len(j)>20) and o.append((p[j],m[j]))
        else: o.append((p,m))
    return o
if __name__=='__main__':
    V,F,Fi,U=maglione(); N=normali(V,F); t=time.time(); c=contorni(V,F,U); print('anelli',len(c),[ (len(g),round(np.linalg.norm(np.diff(V[g],axis=0),axis=1).sum()),V[g].mean(0).round().tolist(),round(np.linalg.norm(V[g[0]]-V[g[-1]]),1)) for g in c],round(time.time()-t,1))
