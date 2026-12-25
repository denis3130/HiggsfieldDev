# scrive il protagonista per il gioco: vertici compatti (i livelli lontani usano i primi vertici), indici, ossa, fogli colore pieni fino ai bordi
import sys,time,json,base64,zlib; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from glb import *; from scheletro import *; from pesi4 import TUTTE4 as TUTTE,KT,ss; from scipy.sparse import coo_matrix; from concurrent.futures import ThreadPoolExecutor
t=time.time(); g=np.load('gioco_unito.npz'); h={k:v for k,v in np.load('gioco_pesi4.npz').items()}; P,U,Z,na=g['P'].astype(np.float64),g['U']%1.0000001,g['Z'],int(g['na']); N=h['N'].astype(np.float64); L=[g['L0'],g['L1'],g['L2']]; ao=h['ao'].copy(); mo=g['mod']; N[mo]=g['N'][mo]; ao[mo]=g['ao2'][mo]; pal=h['pal']; w=h['w']; ns=w.max()+1; Pd=np.load('riposo_gioco.npy',allow_pickle=True).item()
# ascelle: la piega nascosta diventa liscia
J=w[L[0]]; e=np.unique(np.sort(np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]),1),axis=0); e=e[e[:,0]!=e[:,1]]; A=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(ns,ns)).tocsr(); dg=np.maximum(np.asarray(A.sum(1)).ravel(),1); pw=np.zeros((ns,3)); pw[w]=P; aw=np.zeros(ns); aw[w]=ao
da=np.minimum(*[np.linalg.norm(pw-(np.array(Pd[s+'Arm'])+[0,-.075,0]),axis=1) for s in('Left','Right')]); la=ss(.15,.11,da)*ss(.60,.35,aw)
for _ in range(3): la=.4*la+.6*(A@la)/dg
q=np.where(la>.01)[0]; Aq=A[q]; p0=pw.copy()
for _ in range(25): pw[q]+=la[q,None]*.6*((Aq@pw)/dg[q,None]-pw[q])
print('ascelle',len(q),'spostati max mm',round(np.linalg.norm(pw-p0,axis=1).max()*1000,1)); mv=np.linalg.norm(pw-p0,axis=1)[w]>1e-5; P=np.where(mv[:,None],pw[w],P)
fn=np.cross(P[L[0]][:,1]-P[L[0]][:,0],P[L[0]][:,2]-P[L[0]][:,0]); nw=np.zeros((ns,3)); [np.add.at(nw,J[:,k],fn) for k in range(3)]; nw/=np.maximum(np.linalg.norm(nw,axis=1,keepdims=True),1e-12); f=np.clip(la[w]*1.5,0,1)[:,None]; N=N*(1-f)+nw[w]*f; N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
# ordine: prima i vertici del livello lontano, poi medio, poi vicino
import meshoptimizer as mo
liv=np.full(len(P),3); [liv.__setitem__(np.unique(L[k]),k) for k in(0,1,2)]; 
def ottimizza(I): d=np.zeros(I.size,np.uint32); mo.optimize_vertex_cache(d,I.reshape(-1).astype(np.uint32),I.size,len(P)); return d.reshape(-1,3)
nt=g['nt']; I_=[np.r_[ottimizza(L[k][:nt[k]]),ottimizza(L[k][nt[k]:])] for k in range(3)]; pri=np.full(len(P),1<<40); 
for k in(0,1,2): f=I_[k].reshape(-1); u_,i_=np.unique(f,return_index=True); pri[u_]=np.where(liv[u_]==k,i_,pri[u_])
o=np.lexsort((pri,-liv)); o=o[liv[o]<3]; inv=np.full(len(P),-1,np.int64); inv[o]=np.arange(len(o)); I_=[inv[i].astype(np.uint32) for i in I_]; nl=[int((liv==2).sum()),int(((liv==1)|(liv==2)).sum()),len(o)]; print('vertici',nl,'triangoli',[len(i) for i in I_])
P,N,U,Z,ao,pal=P[o],N[o],U[o],Z[o],ao[o],pal[o]; si=h['o'][o]; ww=h['ww'][o]; te=(o>=na)
# tacco: la scarpa sotto la caviglia segue solo il piede
for lato_ in('Left','Right'):
    kL,kF=K[lato_+'Leg'],K[lato_+'Foot']; so=h['o'][o].copy() if 'so' not in dir() else so; f_=ss(.105,.060,P[:,1])*(Z==4); pl=np.where(so==kL,ww,0).sum(1)*f_; ha=(so==kF).any(1); q_=np.where((pl>1e-4)&ha)[0]; ww=ww.copy(); ww[q_]=np.where(so[q_]==kL,ww[q_]*(1-f_[q_,None]),ww[q_]); j_=np.argmax(so[q_]==kF,axis=1); ww[q_,j_]+=pl[q_]; print('tacco',lato_,len(q_),'senza piede',int(((pl>1e-4)&~ha).sum()))
# facce a cavallo di due stoffe: il gioco prende la stoffa dell'ultimo vertice; metto ultimo quello che va d'accordo con il colore
import re; from PIL import Image; Image.MAX_IMAGE_PIXELS=None; js=open('/home/user/HiggsfieldDev/giochi/niumon-origini/gioco/js/motore/attore.js').read(); riga=[x for x in js.split('\n') if 'GIU[11]' in x][0]; v3=lambda t:np.array([[float(y) for y in x.split(',')] for x in re.findall(r'vec3\(([\d., ]+)\)',t)]); GIU=v3(riga[riga.index('GIU[11]'):riga.index('SU[11]')]); SU=v3(riga[riga.index('SU[11]'):])[:11]; T_=(np.asarray(Image.open('gioco_file/eroe_c.webp').convert('RGB')).astype(np.float32)/255)**2.2
bar=np.array([[1/3,1/3,1/3],[.7,.15,.15],[.15,.7,.15],[.15,.15,.7],[.45,.45,.1],[.1,.45,.45],[.45,.1,.45]])
for l in range(3):
    I=I_[l]; mis=np.where((Z[I]!=Z[I][:,:1]).any(1)&~te[I].any(1))[0]; uv=np.einsum('bk,tkd->tbd',bar,U[I[mis]]); px=np.clip((uv%1*4096).astype(int),0,4095); col=T_[px[...,1],px[...,0]]; e=np.stack([(np.abs(np.clip(col,GIU[z][:,None],SU[z][:,None])**.4545-col**.4545)).sum((1,2)) for z in Z[I[mis]].T],1); e+=np.array([2e-4,1e-4,0]); m_=e.argmin(1); I[mis]=np.take_along_axis(I[mis],(m_[:,None]+np.array([1,2,3]))%3,1); print('a cavallo',l,len(mis),'girate',int((m_!=2).sum()))
q=np.floor(ww*255+.5).astype(int); q[:,0]+=255-q.sum(1); si=np.where(q>0,so,0)
mi=P.min(0)-.001; di=(P.max(0)+.001-mi); pos=np.c_[np.round((P-mi)/di*65535),np.round(np.clip(ao,0,1)*65535)].astype(np.uint16); nor=np.c_[np.round(N*32767),np.round(np.clip(pal,-1,1)*32767)].astype(np.int16); uv=np.round(np.clip(U,0,1)*65535).astype(np.uint16); tip=np.zeros(len(P)); 
for n in('CapF','CapS','CapD','CapR','CapT'): tip+=(ww*(h['o'][o]==KT[n])).sum(1)
k_=np.c_[Z,te*255,np.clip(tip,0,1)*255,np.zeros(len(P))].round().astype(np.uint8)
def pacco(a,passo):   # differenze dal vertice prima, un piano di byte alla volta, poi deflate
    a=a.reshape(len(a),-1); b=a.dtype.itemsize; x=a.view(np.uint8).reshape(len(a),-1) if b==1 else a; ty={1:np.uint8,2:np.uint16,4:np.uint32}[b]; x=x.astype(ty) if x.dtype!=np.int16 else x.view(np.uint16); d=x.copy(); d[1:]=x[1:]-x[:-1]
    if b==2: s=d.view(np.int16).astype(np.int32); d=((s<<1)^(s>>31)).astype(np.uint16)
    if b==4: s=d.view(np.int32).astype(np.int64); d=((s<<1)^(s>>63)).astype(np.uint32)
    pl=[((d[:,c]>>(8*k))&255).astype(np.uint8).tobytes() for c in range(d.shape[1]) for k in range(b)]; z=zlib.compressobj(9,zlib.DEFLATED,-15); r=z.compress(b''.join(pl))+z.flush(); return base64.b64encode(r).decode()
def fetta(a,n0,n1): return a[n0:n1]
def scrivi(nome,livelli,nv):
    f=[('pos',pos[:nv]),('nor',nor[:nv]),('uv',uv[:nv]),('si',si[:nv].astype(np.uint8)),('sw',q[:nv].astype(np.uint8)),('k',k_[:nv])]+[(f'i{j}',I_[l].reshape(-1,1).astype(np.uint32)) for j,l in enumerate(livelli)]
    with ThreadPoolExecutor(4) as ex: R=list(ex.map(lambda a:pacco(a[1],0),f))
    j=dict(v=2,id='eroe',n=int(nv),tri=[len(I_[l]) for l in livelli],min=mi.round(6).tolist(),dim=di.round(6).tolist(),ossa=TUTTE,padri=[int(x) for x in PA],riposo=[np.round(Pd[n],5).tolist() for n in OSSA],alto=float(P[:,1].max()),occhi=json.load(open('gioco_occhi.json')),dita=json.load(open('dita.json')),**{a[0]:r for a,r in zip(f,R)}); s=json.dumps(j,separators=(',',':')); open(f'gioco_file/{nome}.json','w').write(s); print(nome,round(len(s)/1e6,2),'MB',{a[0]:round(len(r)/1e6,2) for a,r in zip(f,R)})
scrivi('eroe',(0,1,2),nl[2]); scrivi('eroe_m',(1,2),nl[1]); print(round(time.time()-t,1))
np.savez('gioco_file/eroe.npz',P=P,N=N,U=U,Z=Z,ao=ao,pal=pal,si=si,w=q/255.,te=te,L0=I_[0],L1=I_[1],L2=I_[2])
