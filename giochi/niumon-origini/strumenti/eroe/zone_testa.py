# testa: 0 pelle 1 capelli 2 occhio 3 ciglia e sopracciglia
import sys,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from glb import *; from vedi import *; from pieghe import *; from zone_corpo import grafo,lisciatore; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
t=time.time(); b=np.load('testa_ok.npz'); P,N,U,I=b['P'],b['N'],b['U'],b['I']; im=Image.open('prove3d/testa/col.png').convert('RGB'); lo=np.asarray(im.resize((2048,2048),Image.BOX)).astype(np.float32)/255; c=lo[np.clip((U[:,1]%1*2048).astype(int),0,2047),np.clip((U[:,0]%1*2048).astype(int),0,2047)]
W,ns,e=grafo(P,I,100000); k=np.bincount(W,minlength=ns); cv=np.stack([np.bincount(W,c[:,i],ns)/k for i in range(3)],1).astype(np.float32); pv=np.zeros((ns,3),np.float32); pv[W]=P; lum=cv.mean(1); rb=cv[:,0]-cv[:,2]; S=lisciatore(e,ns); ct=P[I].mean(1)
Q=np.zeros((ns,2),np.float32); Q[:,1]=(lum<.24)&(rb<.10); Q[:,0]=1-Q[:,1]
for _ in range(4): Q=.4*Q+.6*(S@Q)
z=(Q[:,1]>.5).astype(np.uint8); z[pv[:,1]<1.47]=0
# occhi: crescita dalle iridi fino alle palpebre
m=(ct[:,1]>1.56)&(ct[:,1]<1.63)&(np.abs(ct[:,0])<.085)&(ct[:,2]>.055); ti,G,sn,cc=regione(P,I,m,3); oc=np.zeros(ns,bool); CE=np.array([[.0394,1.5916],[-.0394,1.5903]]); info=[]
for i,(x0,y0) in enumerate(CE):
    d=np.hypot(cc[:,0]-x0,cc[:,1]-y0); s=np.where((d<.0055)&(sn[:,2]>.5))[0]; zf=np.median(cc[s,2]); s=s[np.abs(cc[s,2]-zf)<.006]; q=cresci(G,sn,cc,s,1.6,7.,1.2,.25); ok=np.isfinite(q)&(q<1.05)&(d<.026); oc[W[I[ti[ok]]].ravel()]=True; info.append((zf,ok.sum(),cc[ok].min(0).round(4),cc[ok].max(0).round(4)))
print(info,round(time.time()-t,1))
# isole scure separate dai capelli = ciglia e sopracciglia
ko=(z[e[:,0]]==1)&(z[e[:,1]]==1); cp=connected_components(coo_matrix((np.ones(ko.sum(),np.int8),(e[ko,0],e[ko,1])),shape=(ns,ns)),directed=False)[1]; n_=np.bincount(cp[z==1]); g=np.argsort(-n_)[:14]
for a in g: q=(cp==a)&(z==1); print('scuro',n_[a],pv[q].min(0).round(3),pv[q].max(0).round(3))
np.savez('zone_testa0.npz',z=z,W=W,oc=oc,cp=cp); C=np.full((len(I),3),(1,.65,.5),np.float32); w0=W[I[:,0]]; C[z[w0]==1]=(.25,.25,.3); C[oc[w0]]=(.3,.9,.4)
for j,a in enumerate(g[1:9]): C[(cp[w0]==a)&(z[w0]==1)]=[(.9,.2,.2),(.2,.4,1),(1,.9,.1),(.8,.2,.9),(.1,.8,.8),(1,.5,0),(.5,.3,1),(.4,1,.2)][j]
v=Vedi(P,I,N,None,None,C); foglio([[v.foto(0,0,(0,1.592,.1),.17,(1500,620),'zona')],[v.foto(0,0,(0,1.60,.0),.30,(750,620),'zona'),v.foto(120,10,(0,1.60,.0),.30,(750,620),'zona')]],'zone_testa.jpg'); print(round(time.time()-t,1))
