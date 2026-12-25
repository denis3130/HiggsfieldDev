# unisce corpo e testa, trova cappuccio e cordini, guarda la forma degli occhi
import sys,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from glb import *; from vedi import *; from pieghe import *; from mostra import corpo,Pd; from scheletro import *; from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
t=time.time(); a=np.load('gioco_corpo0.npz'); b=np.load('gioco_testa0.npz'); na=len(a['P']); P=np.r_[a['P'],b['P']]; N=np.r_[a['N'],b['N']]; U=np.r_[a['U'],b['U']]; Z=np.r_[a['Z'],b['Z']]; L=[np.r_[a[f'L{k}'],b[f'L{k}']+na] for k in range(3)]; nt=[len(a[f'L{k}']) for k in range(3)]; N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
print(len(P),[len(x) for x in L]); c=corpo(); print('rig',round(time.time()-t,1))
# pesi dal corpo montato
W0=np.zeros((len(c.v),len(OSSA)),np.float32); np.add.at(W0,(np.arange(len(c.v))[:,None].repeat(4,1),c.J),c.W.astype(np.float32)); n0=c.n/np.maximum(np.linalg.norm(c.n,axis=1,keepdims=True),1e-9); d,j=cKDTree(np.c_[c.v,n0*.022]).query(np.c_[P[:na],N[:na]*.022],k=10,workers=4); w=np.exp(-(d/.009)**2)+1e-12; Wc=(W0[j]*w[...,None]).sum(1)/w.sum(1)[:,None]; print('pesi',round(time.time()-t,1),'dist max mm',round(d[:,0].max()*1000,1))
x,y,z=P[:na].T; ca=(Z[:na]==1)&(y>1.33)&(np.abs(x)<.16); print('zona cappuccio, pesi medi:',{o:round(float(Wc[ca][:,k].mean()),3) for k,o in enumerate(OSSA) if Wc[ca][:,k].mean()>.01})
# cappuccio e cordini: crescita che si ferma nelle pieghe
I0=L[0][:nt[0]]; ct=P[I0].mean(1); m=(ct[:,1]>1.12)&(np.abs(ct[:,0])<.23); ti,G,sn,cc=regione(P[:na],I0,m,2); q=(np.abs(cc[:,0])<.05)&(cc[:,1]>1.27)&(cc[:,1]<1.34); zz=cc[q,2].min(); s=np.where(q&(cc[:,2]<zz+.012))[0]; k1=cresci(G,sn,cc,s,2.2,7.,.5,.6); print('cappuccio semi',len(s),'z',round(float(zz),3),round(time.time()-t,1))
q=(np.abs(np.abs(cc[:,0])-.046)<.012)&(cc[:,1]>1.165)&(cc[:,1]<1.20)&(cc[:,2]>0); print('punta cordini',cc[q].min(0).round(3),cc[q].max(0).round(3))
C=np.tile(np.array([.75,.75,.78],np.float32),(len(I0),1)); ok=np.isfinite(k1); v=np.clip(k1[ok]/2.2,0,1)[:,None]; C[ti[ok]]=np.array([1,.3,.1])*(1-v)+np.array([.1,.4,1])*v; np.savez('gioco_capp.npz',ti=ti,k1=k1)
V=Vedi(P[:na],I0,N[:na],None,None,C); foglio([[V.foto(g,h,(0,1.33,0),.62,(620,520),'zona') for g,h in((180,5),(120,20),(0,10))]],'cappuccio.jpg')
# occhi: profilo z(y) al centro dell'iride
pz=P[na:]; zt=Z[na:]
for lato,cx in((1,.0394),(-1,-.0394)):
    q=(zt==8)&(np.sign(pz[:,0])==lato); e=pz[q]; print('occhio',lato,e.min(0).round(4),e.max(0).round(4)); f=e[np.abs(e[:,0]-cx)<.003]; o=np.argsort(f[:,1]); print('  y,z mm',[(round((a_[1]-1.59)*1000,1),round(a_[2]*1000,1)) for a_ in f[o][::max(1,len(o)//9)]])
    A=np.c_[2*e,np.ones(len(e))]; s_=np.linalg.lstsq(A,(e**2).sum(1),rcond=None)[0]; print('  sfera centro',s_[:3].round(4),'raggio',round(float(np.sqrt(s_[3]+(s_[:3]**2).sum())),4))
np.savez('gioco_unito.npz',P=P,N=N,U=U,Z=Z,L0=L[0],L1=L[1],L2=L[2],nt=nt,na=na,Wc=Wc); print(round(time.time()-t,1))
