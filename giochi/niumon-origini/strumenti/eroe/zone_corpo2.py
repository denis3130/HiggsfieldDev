import sys,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from bordi import *; from scheletro import K
t=time.time(); P,N,I,c=dati(); b=np.load('corpo_ok.npz'); st=b['striscia']; I0=b['I']; z=np.load('zone_corpo.npz'); Z,W=z['Z'].copy(),z['W']; ns=W.max()+1; ct=P[I].mean(1); cl=c[I].mean(1); lum=cl.mean(1); sat=cl.max(1)-cl.min(1); x,y,zz=ct.T; J0=np.load('riposo_tripo.npy',allow_pickle=True); J0=J0.item() if J0.dtype==object and J0.shape==() else J0
E=np.zeros(len(I),np.int8)-1   # zona decisa per triangolo
def gara(m,semi,kl=.5,giri=5):
    ti,G,sn,cc=regione(P,I,m,giri); C=np.stack([cresci(G,sn,cc,np.where(s[ti])[0],6.,6.,.25,kl) for s in semi]); return ti,C.argmin(0),C.min(0)
def isole(zv,mn=400):   # niente macchioline: le isole piccole prendono la zona attorno
    from scipy.sparse.csgraph import connected_components
    from scipy.sparse import coo_matrix
    J=W[I0]; e=np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]); 
    for _ in range(3):
        k=zv[e[:,0]]==zv[e[:,1]]; cc=connected_components(coo_matrix((np.ones(k.sum(),np.int8),(e[k,0],e[k,1])),shape=(ns,ns)),directed=False)[1]; g=np.bincount(cc); p_=g[cc]<mn; o=~k; a_,b_=np.r_[e[o,0],e[o,1]],np.r_[e[o,1],e[o,0]]; q=p_[a_]&~p_[b_]; V=np.zeros((g.shape[0],7),np.int32); np.add.at(V,(cc[a_[q]],zv[b_[q]]),1); ok=p_&(V[cc].sum(1)>0); zv=zv.copy(); zv[ok]=V[cc[ok]].argmax(1).astype(zv.dtype); print('isole',int(ok.sum()))
    return zv
def liscia(zv,giri=5):
    from zone_corpo import lisciatore
    J=W[I0]; e=np.unique(np.sort(np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]),1),axis=0); S=lisciatore(e,ns); Q=np.eye(7,dtype=np.float32)[zv]
    for _ in range(giri): Q=.35*Q+.65*(S@Q)
    return Q.argmax(1).astype(zv.dtype)
# orlo
m=(np.abs(x)<.21)&(y>.72)&(y<.97); an=((np.arctan2(x,zz)+np.pi)/(2*np.pi)*180).astype(int)%180; bi=m&(lum>.62)&(sat<.12); ym=np.full(180,np.nan)
for i in range(180):
    q=bi&(an==i)
    if q.sum()>30: ym[i]=np.median(y[q])
g=np.isfinite(ym); ym=np.interp(np.arange(180),np.where(g)[0],ym[g],period=180); ym=np.array([np.median(np.take(ym,range(i-4,i+5),mode='wrap')) for i in range(180)]); dy=y-ym[an]; ti,a,_=gara(m,[(np.abs(dy)<.004)&bi,(dy>.055)&(lum<.3),(dy<-.028)&(lum<.3)],kl=.06); E[ti]=np.array([3,1,2])[a]; print('orlo',np.bincount(a),round(time.time()-t,1))
# maniche, pelle, benda: gara a tre
rb=cl[:,0]-cl[:,2]; pel=(rb>.10)&(lum>.22); nav=(rb<.015)&(lum<.22); ben=(np.abs(rb)<.05)&(lum>.36)
def dentro(a,altri,d): q=np.where(a)[0]; w=np.zeros(len(I),bool); w[q[cKDTree(ct[altri]).query(ct[q],workers=4,distance_upper_bound=.03)[0]>d]]=True; return w
D_=x<-.2; S_=x>.2; mD=D_&(y<1.14); mS=S_&(y<1.14); ti,a,_=gara(mD,[dentro(mD&nav&(y>.98),mD&~nav,.005),dentro(mD&pel,mD&~pel,.004),dentro(mD&ben,mD&~ben,.004)],kl=.06); E[ti]=np.array([1,0,5])[a]; print('destra',np.bincount(a),round(time.time()-t,1))
ti,a,_=gara(mS,[dentro(mS&nav&(y>1.0),mS&~nav,.005),dentro(mS&pel,mS&~pel,.004)],kl=.06); E[ti]=np.array([1,0])[a]; print('sinistra',np.bincount(a),round(time.time()-t,1))
bb=np.load('bordo_benda.npz'); w=np.isfinite(bb['cost'])&(bb['cost']<1.2)&(y[bb['ti']]<.92); E[bb['ti'][w]]=5; w=~w&(y[bb['ti']]<.92); E[bb['ti'][w]]=0; mP=(y<.24)&(y>.045); bia=(lum>.5)&(sat<.12); ti,a,_=gara(mP,[dentro(mP&bia&(y<.12),mP&~bia,.005),dentro(mP&(lum<.2)&(y>.10),mP&(lum>.3),.006)],kl=.06); E[ti]=np.array([4,2])[a]; print('scarpe',np.bincount(a),round(time.time()-t,1)); E[(np.abs(x)<.2)&(y>.97)&(y<=1.30)]=1
# bracciale: anelli piu' alti del braccio
A,B=np.asarray(J0['LeftForeArm'],float),np.asarray(J0['LeftHand'],float); u=(B-A)/np.linalg.norm(B-A); L=np.linalg.norm(B-A); d=ct-A; s_=d@u; rr=np.linalg.norm(d-s_[:,None]*u,axis=1); m=(x>.2)&(s_>.45*L)&(s_<L+.05)&(rr<.06); e1=np.cross(u,[0,0,1.]); e1/=np.linalg.norm(e1); e2=np.cross(u,e1); th=np.arctan2(d@e2,d@e1); ab=((th+np.pi)/(2*np.pi)*48).astype(int)%48
scu=m&(lum<.12)&(s_>.80*L); c0=np.median(ct[scu],0); scu&=np.linalg.norm(ct-c0,axis=1)<.055
for _ in range(4):
    q=ct[scu]; c0=q.mean(0); nn=np.linalg.svd(q[::9]-c0,full_matrices=False)[2][2]; nn=nn*np.sign(nn@u); tt=(ct-c0)@nn; scu&=np.abs(tt)<.012
lo,hi=np.percentile(tt[scu],[2,98]); s0=(c0-A)@u; print('bracciale spesso mm',(lo*1000).round(1),(hi*1000).round(1),'inclinato gradi',np.degrees(np.arccos(nn@u)).round(1)); alza=np.zeros(len(I)); vic=m&(np.abs(tt)<.035)
for i in range(48):
    k=vic&(ab==i); f=k&((tt<-.019)|(tt>.013))
    if f.sum()>20: co=np.polyfit(tt[f],rr[f],2); alza[k]=rr[k]-np.polyval(co,tt[k])
F_,ax_=None,None; h_=[(round(float(v),4),round(float(np.median(alza[vic&(np.abs(tt-v)<.0008)])*1000),2),round(float(np.median(lum[vic&(np.abs(tt-v)<.0008)])),2)) for v in np.arange(-.02,.016,.002)]; print(h_)
ti,a,_=gara(vic,[vic&(alza>.0017)&(tt>-.018)&(tt<.012),vic&((tt<-.022)|(tt>.014))],kl=.06,giri=3); E[ti]=np.array([6,0])[a]; print('bracciale',np.bincount(a),round(time.time()-t,1))
# maglietta a V: solo la forma; il resto in alto e' felpa
mi=np.load('maglia_costo.npz'); al=(y>1.30); E[al]=1; E[mi['ti'][np.isfinite(mi['cost'])]]=3
Q=np.zeros((ns,7),np.int32); k=E>=0; [np.add.at(Q,(W[I[k][:,r]],E[k]),1) for r in range(3)]; zv=np.zeros(ns,np.uint8); zv[W]=Z; h=Q.sum(1)>0; zv[h]=Q[h].argmax(1); zv=isole(zv); zv=liscia(zv); sv=np.zeros(ns,bool); sv[np.unique(W[I0[st]])]=1; pw=np.zeros((ns,3),np.float32); pw[W]=np.load('corpo_ok.npz')['P']; fu=~sv&((zv==1)|(zv==3)); qi=np.where(sv)[0]; zv[qi]=zv[np.where(fu)[0]][cKDTree(pw[fu]).query(pw[qi],workers=4)[1]]; print('striscia',np.bincount(zv[qi],minlength=7));  np.savez('zone_corpo2.npz',Z=zv[W],W=W); print(np.bincount(zv,minlength=7),round(time.time()-t,1))
pal=np.array([[1,.6,.45],[.2,.3,.9],[.3,.3,.3],[.95,.95,.95],[.9,.8,.2],[.3,.9,.6],[.9,.1,.6]],np.float32); C=pal[np.median(zv[W[I]],axis=1).astype(int)]; m1=(y>.70)&(y<1.02); v=Vedi(P,I[m1],N,None,None,C[m1]); q=(560,460); foglio([[v.foto(0,-10,(0,.84,0),.44,q,'zona'),v.foto(90,-10,(0,.84,0),.44,q,'zona'),v.foto(180,-10,(0,.84,0),.44,q,'zona')],[v.foto(-90,0,tuple(A+u*s0),.12,q,'zona'),v.foto(90,0,tuple(A+u*s0),.12,q,'zona'),v.foto(0,0,tuple(A+u*s0),.12,q,'zona')]],'zone2.jpg'); print(round(time.time()-t,1))
