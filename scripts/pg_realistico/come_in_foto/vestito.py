# Vestiti, mani e scarpe nel sistema del personaggio (mm, x sua sinistra, y su, z avanti). Pavimento a y=TERRA.
from uvcap import *
import scipy.sparse as sp, scipy.sparse.linalg as spl, scipy.sparse.csgraph
TERRA0=-1572.; TERRA=TERRA0+26.; Q_=os.path.dirname(os.path.abspath(__file__)); COLLO=np.array([0.,0.,-3.])                  # asse del collo: attorno a questo gira il corpo
def ry(g): a=math.radians(g); c,s=math.cos(a),math.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def rx(g): a=math.radians(g); c,s=math.cos(a),math.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def rz(g): a=math.radians(g); c,s=math.cos(a),math.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1]])
def capo(nome): z=np.load(f'{Q_}/abiti/{nome}/mesh.npz'); return z['V'].astype(float)*1000,z['F'].astype('i8'),z['U'].astype(float),z['M'],z['O'],[str(s) for s in z['nomi']]
def compatta(V,F,*a): u,i=np.unique(F,return_inverse=True); return (V[u],i.reshape(F.shape))+tuple(x[u] for x in a)
def segno_uv(F,U): a,b,c=U[F[:,0]],U[F[:,1]],U[F[:,2]]; return np.sign((b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(b[:,1]-a[:,1]))
def laplaciano(V,F):
    i=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); i=np.concatenate([i,i[:,::-1]]); w=1/np.maximum(np.linalg.norm(V[i[:,0]]-V[i[:,1]],axis=1),.2); A=sp.coo_matrix((w,(i[:,0],i[:,1])),shape=(len(V),)*2).tocsr(); return sp.diags(np.asarray(A.sum(1)).ravel())-A
def cuci(V,tol=.9,gia=None):
    """coppie di vertici di due pezzi accostati (cuciture): non si fondono, si legano. Fonderli a catena riduceva tutto il giro manica a un punto solo, e la stoffa si strappava quando il braccio girava"""
    return cKDTree(V).query_pairs(tol,output_type='ndarray')
def armoniche_cucite(V,F,uno,zero,pr,forza=40.):
    """come armoniche(), con i pezzi tenuti insieme dalle coppie pr"""
    L=laplaciano(V,F).tocsr(); n=len(V); k=forza*np.abs(L.diagonal()).mean()*np.sign(np.median(L.diagonal()[L.diagonal()!=0])); w=np.full(len(pr),k); S=sp.coo_matrix((np.r_[-w,-w],(np.r_[pr[:,0],pr[:,1]],np.r_[pr[:,1],pr[:,0]])),shape=(n,n)).tocsr(); L=L+S-sp.diags(np.asarray(S.sum(1)).ravel())
    usa=np.zeros(n,bool); usa[np.unique(F)]=True; usa[pr.ravel()]=True; fix=uno|zero|~usa; x=uno.astype(float); li=~fix; x[li]=spl.spsolve(L[li][:,li].tocsc(),-(L[li][:,fix]@x[fix])); return np.clip(np.nan_to_num(x),0,1)
def armoniche(V,F,uno,zero):
    """pesi lisci sulla superficie: 1 dove uno, 0 dove zero"""
    L=laplaciano(V,F); fix=uno|zero; x=uno.astype(float); li=~fix; x[li]=spl.spsolve(L[li][:,li].tocsc(),-(L[li][:,fix]@x[fix])); return np.clip(x,0,1)
def unisci(V,tol):
    """vertici piu' vicini di tol -> uno solo (cuciture tra i pezzi): prima i doppi esatti, poi le coppie vicine"""
    i,inv=salda(V,.02); v=V[i]; pr=cKDTree(v).query_pairs(tol,output_type='ndarray'); n,lab=sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(pr)),(pr[:,0],pr[:,1])),shape=(len(v),)*2),directed=False); _,j=np.unique(lab,return_index=True); return i[j],lab[inv]
def attorno(P,c,asse,ang,w):
    """ruota P attorno a c di ang gradi per il peso w"""
    asse=norm(np.array(asse,float)); a=np.radians(ang)*w; q=P-c; k=q@asse; r=np.cross(asse,q); return c+q*np.cos(a)[:,None]+r*np.sin(a)[:,None]+asse[None]*(k*(1-np.cos(a)))[:,None]
MAG=dict(c=np.array([-38.5,1519.,94.5]),alto=-100.,sc=(.97,1.,.90),pitch=2.2,bracci=dict(L=(-7.,0.),R=(-11.,4.)),giro=0.)
def maglione(k=MAG,strati=False):
    """-> V,F_esterno,F_interno,U  (due strati con le stesse uv)"""
    V,F,U,M,O,_=capo('maglione'); F=F[O<6]; V,F,U=compatta(V,F,U); s=segno_uv(F,U); N=normali(V,F[s>0]) if 0 else None
    V=(V-k['c'])*np.array(k['sc'])@rx(k['pitch']).T; i,inv=salda(V,.02); k['_uniti']=(i,inv); pr=cuci(V[i]); k['_cuci']=pr; f=inv[F]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]; Fe=F[s==ESTERNO]; Fi=F[s==-ESTERNO]; v=V[i]; sc=V-v[inv]; ma=(U[:,0]>.485); mm=np.zeros(len(i),bool); mm[inv[ma]]=True; cuf=(U[:,0]>.80)&(U[:,1]>.6); mc=np.zeros(len(i),bool); mc[inv[cuf]]=True; mm&=~mc
    for lato,sx in (('L',1),('R',-1)):
        gio=np.array([sx*168.,-62.,-4.]); w=armoniche_cucite(v,f,mm&(v[:,0]*sx>60)&(v[:,1]<-190),(~mm&((np.abs(v[:,0])<k.get('fianco',72))|(v[:,1]<-430)))|(v[:,0]*sx<30)|mc,pr); a,b=k['bracci'][lato]
        v=attorno(v,gio,(0,0,1),a,w); v=attorno(v,gio,(1,0,0),b,w)
        if k.get('gomiti'):                                                                              # gomito: avambraccio in avanti e in fuori (gradi), piega morbida a meta' manica
            av,fu=k['gomiti'][lato]; po=mm&(v[:,0]*sx>60)&(w>.9); fine=v[po][v[po][:,1]<np.percentile(v[po][:,1],6)].mean(0); L_=np.linalg.norm(fine-gio); ax=(fine-gio)/L_; t=((v-gio)@ax)/L_; ce=gio+ax*L_*.50; we=ss(.40,.62,t)*ss(.5,.95,w); v=attorno(v,ce,(1,0,0),-av,we); v=attorno(v,ce,(0,0,1),fu*sx,we)
    if k.get('spalla') is not None: v=v+(ss(45.,150.,v[:,0])*ss(-980.,-150.,v[:,1]))[:,None]*np.array(k['spalla'],float)          # spalla sinistra piu' alta e piu' larga (mm), sfumata verso il collo e verso il fianco
    if k.get('spalla_d') is not None: v=v+(ss(45.,150.,-v[:,0])*ss(-980.,-150.,v[:,1]))[:,None]*np.array(k['spalla_d'],float)
    V=v[inv]+sc; V=V@ry(k['giro']).T+COLLO+[0,k['alto'],0]; return V,Fe,Fi,U
ESTERNO=-1
JEANS=dict(giro=40.,k=.93,t=np.array([0.,TERRA0+14,16.]))
def orlo(V,F,U):
    """orlo in basso del maglione: per angolo attorno all'asse -> (quota piu' bassa, raggio)"""
    k=np.unique(F); k=k[(U[k,0]<.45)&(((U[k,1]>.935)&(U[k,1]<.99))|((U[k,1]>.87)&(U[k,1]<.93)))]; q=V[k]-ASSE; a=np.degrees(np.arctan2(q[:,0],q[:,2])); r=np.hypot(q[:,0],q[:,2]); g=np.arange(-180,181,5.); y=[];R=[]
    for b in g: j=np.abs((a-b+180)%360-180)<4; y.append(np.percentile(q[j,1],3)); R.append(np.percentile(r[j],20))
    return g,np.array(y),np.array(R)
ASSE=np.array([-4.,0.,-6.])
def jeans(k=JEANS,giro=None,orl=None,pezzi=False):
    V,F,U,M,O,n=capo('completo'); s=[i for i,x in enumerate(n) if 'Denim_5.2OZ' in x and not x.startswith(('ClothPiece_73','ClothPiece_74'))]; f=np.isin(O,s); F=F[f]; M=M[f]; O=O[f]; V,F,U=compatta(V,F,U); V=V*k['k']@ry(k['giro']).T+k['t']
    g=MAG['giro'] if giro is None else giro; V=(V-COLLO)@ry(g).T+COLLO
    if orl is not None:                                                                                 # dentro l'orlo del maglione: raggio massimo per angolo, sfumato sotto l'orlo; sopra non serve
        G_,Y,R=orl; q=V-ASSE; a=np.degrees(np.arctan2(q[:,0],q[:,2])); r=np.hypot(q[:,0],q[:,2]); y=np.interp(a,G_,Y); m=np.interp(a,G_,R)-9; w=ss(-75,8,q[:,1]-y); f=np.where(r>m,m/r,1); f=1+(f-1)*w; q=q*np.stack([f,np.ones_like(f),f],1); V=q+ASSE; F_=q[:,1]-y<45; k=F_[F].any(1); F=F[k]; M=M[k]; O=O[k]; V,F,U=compatta(V,F,U)
    return (V,F,U,M,O) if pezzi else (V,F,U,M)
STIV=dict(giro=90.,k=1.35,t=np.array([92.,TERRA0,42.]))
def stivali(k=STIV,giro=None):
    """-> [(V,F,U) sinistro, destro]"""
    V,F,U,M,O,n=capo('stivali'); V=V*k['k']@ry(k['giro']).T; V[:,1]-=V[:,1].min(); g=MAG['giro'] if giro is None else giro; o=[]
    for sx in (1,-1): W=(V@ry(8.).T+k['t'])*[sx,1,1]; o.append(((W-COLLO)@ry(g).T+COLLO,F if sx>0 else F[:,::-1],U))
    return o
PASSO=dict(avanti=dict(L=9.,R=-7.),tallone=dict(L=0.,R=15.),anca=(88.,-742.,0.),esse=16.)
def gambe(V,F,giro,y0=-835.):
    """peso della gamba sinistra per vertice (1 sinistra, 0 destra), seguendo la stoffa: sotto il cavallo due tubi separati, sopra sfuma"""
    i,inv=unisci(V,.9); f=inv[F]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]; v=V[i]; q=(v-COLLO)@ry(giro); g=f[(q[f,1]<y0).all(1)]; e=np.concatenate([g[:,[0,1]],g[:,[1,2]]]); n,lab=sp.csgraph.connected_components(sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(v),)*2),directed=False)
    c=np.bincount(lab[np.unique(g)],minlength=n); big=np.argsort(-c)[:2]; m=[q[lab==b,0].mean() for b in big]; L,R=big[int(np.argmax(m))],big[int(np.argmin(m))]; print('gambe',c[big],np.round(m)); uno=lab==L; zero=lab==R; resto=~(uno|zero)
    usati=np.zeros(len(v),bool); usati[np.unique(f)]=True; altri=resto&(q[:,1]<y0); uno|=altri&(q[:,0]>0); zero|=altri&(q[:,0]<=0); zero|=~usati; return armoniche(v,f,uno,zero)[inv]
def atteggia(P,giro,k=PASSO,lato=None,piede=False,wL=None):
    """un passo sul sentiero: gambe ruotate all'anca (sinistra avanti, destra indietro), tallone dietro sollevato, bacino spostato sulla gamba d'appoggio.
    lato 'L'/'R' con piede=True per le scarpe; wL (da gambe()) per i jeans; altrimenti solo lo spostamento del bacino"""
    R=ry(giro); Q=(P-COLLO)@R; out=Q.copy(); pesi=[] if wL is None and lato is None else [('L',wL),('R',1-wL)] if lato is None else [(lato,np.ones(len(Q)))]
    if pesi: out=np.zeros_like(Q)
    for l,w in pesi:
        sx=1 if l=='L' else -1; c=np.array([sx*k['anca'][0],k['anca'][1],k['anca'][2]]); W=Q.copy(); ta=k['tallone'][l]
        if ta: pu=np.array([c[0],TERRA+4,118.]); W=attorno(W,pu,(1,0,0),ta,np.ones(len(W)) if piede else ss(TERRA+520,TERRA+60,W[:,1])*.8)
        u=np.ones(len(W)) if piede else ss(k['anca'][1]+50,k['anca'][1]-210,Q[:,1]); W=attorno(W,c,(1,0,0),-k['avanti'][l],u); g=math.radians(k['avanti'][l]); zp=40.; H=(TERRA-c[1])*math.cos(g)+zp*math.sin(g)-(TERRA-c[1]); W[:,1]-=H*(np.ones(len(W)) if piede else ss(-800,-1450,Q[:,1])); out+=w[:,None]*W
    out[:,0]+=-k['esse']*ss(-190,-640,Q[:,1])*ss(TERRA+60,-760,Q[:,1]); return out@R.T+COLLO
def collo_dentro(P,y0=-106.,rx_=52.,rz_=41.,c=(0.,-6.)):
    """la base allargata del collo (la testa finisce li') rientra dentro il collo del maglione"""
    P=P.copy(); w=ss(y0,y0-14,P[:,1]); r=np.sqrt(((P[:,0]-c[0])/rx_)**2+((P[:,2]-c[1])/rz_)**2); f=np.where(r>1,1/np.maximum(r,1e-6),1); f=1+(f-1)*w; P[:,0]=c[0]+(P[:,0]-c[0])*f; P[:,2]=c[1]+(P[:,2]-c[1])*f; return P
if __name__=='__main__':
    MAG['giro']=float(sys.argv[2]) if len(sys.argv)>2 else 0.; t=time.time(); V,F,Fi,U=maglione(); print('maglione',len(V),len(F),V.min(0).round(),V.max(0).round(),round(time.time()-t,1)); N=normali(V,F); f=(U[:,0]<.48)&(U[:,1]>.5)&(U[:,1]<.8); print('davanti normale z',(N[np.unique(F)][f[np.unique(F)]])[:,2].mean()); e=np.linalg.norm(V[F[:,0]]-V[F[:,1]],axis=1); print('lato medio',e.mean()); from scipy.spatial import cKDTree; a=V[np.unique(F)]; b=V[np.unique(Fi)]; print('distanza strati',np.percentile(cKDTree(b).query(a[::7])[0],[5,50,95]).round(2))
    J,FJ,UJ,MJ=jeans(orl=orlo(V,F,U)); P=np.load('personaggio.npz')['P'].astype(float); H=collo_dentro(P[:11248])
    from testa import FV as TF
    S=scena(); g=lambda n,c: mat(n,Base_Color=c,Roughness=.8); q=TF[:11200]; q=q[(q<11248).all(1)&(q>=0).all(1)]
    mesh('testa',H,q,{},g('p',(.6,.42,.33))); mesh('mag',V,F,{},g('m',(.7,.66,.58))); mesh('jea',J,FJ,{},g('j',(.2,.28,.42)))
    for W,FW,UW in stivali(): mesh('st',W,FW,{},g('s',(.05,.05,.05)))
    if len(sys.argv)>3: camera((700,-1100,1500),(0,-1440,40),330,(900,640)); mondo((.6,.65,.7),.9); rende(sys.argv[3],12,0); sys.exit()
    area('k',(1500,1400,2600),(0,-600,0),1500,1500,6e7); area('r',(-2000,600,-1500),(0,-500,0),1200,1200,4e7); mondo((.6,.65,.7),.7); from PIL import Image; I=[]
    for i,a in enumerate((0,40,90,180,-60)): r=math.radians(a); camera((math.sin(r)*5200,-500,math.cos(r)*5200),(0,-690,0),1900,(330,640)); rende(f'vest_{i}.png',8,0); I.append(np.array(Image.open(f'vest_{i}.png').convert('RGB')))
    Image.fromarray(np.hstack(I)).save(sys.argv[1])
