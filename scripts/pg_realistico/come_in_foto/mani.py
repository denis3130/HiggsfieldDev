# Mani vere (scansioni CC-BY) con la pelle del viso: la destra sfiora le spighe, la sinistra e' rilassata lungo il fianco.
from vestito import *; import ricette as RI, json
from PIL import Image
def polsino(V,F,U,lato):
    """anello finale della manica: centro, asse che esce (dai due orli del polsino, lungo v), raggio"""
    k=np.unique(F); u,v=U[k].T; v0,v1=(.4075,.4500) if lato=='L' else (.4710,.5143); m=(u>.765)&(u<.945)&(v>v0-.001)&(v<v1+.001); q=V[k[m]]; t=(v[m]-v0)/(v1-v0); a_=q[t<.18]; b_=q[t>.82]; ang=lambda X: (X.max(0)+X.min(0))/2; ci,cf=a_.mean(0),b_.mean(0)
    for _ in range(2):
        n=np.linalg.svd(b_-b_.mean(0),full_matrices=False)[2][2]; d=norm(cf-ci); n=n*np.sign(n@d); a=norm(n+d*.6); e1=norm(np.cross(a,[0,0,1.])); e2=np.cross(a,e1)
        cen=lambda X:(lambda q:e1*(q[:,0].max()+q[:,0].min())/2+e2*(q[:,1].max()+q[:,1].min())/2+a*(X@a).mean())(np.stack([X@e1,X@e2],1)); ci,cf=cen(a_),cen(b_)
    r=np.linalg.norm((b_-cf)-((b_-cf)@a)[:,None]*a,axis=1); return cf,a,float(np.median(r)),float(np.linalg.norm(cf-ci))
def raggio_manica(V,F,U,lato,c,a,giu=-90,su=6,nt=16,na=24):
    """raggio interno della manica attorno all'asse del polsino: tabella (t,angolo)"""
    u_,v_=U.T; m=((((u_>.48)&(u_<.79))&(v_<.50))|((u_>=.765)&(v_<.46))) if lato=='L' else ((((u_>.48)&(u_<.79))&(v_>.53))|((u_>=.765)&(v_>.46)&(v_<.53))); k=np.unique(F); k=k[m[k]]; d=V[k]-c; t=d@a; e1=norm(np.cross(a,[0,0,1.])); e2=np.cross(a,e1); x,y=d@e1,d@e2; r=np.hypot(x,y); th=np.arctan2(y,x); ok=(t>giu-10)&(t<su+6)&(r<95); t,r,th=t[ok],r[ok],th[ok]; T_=np.linspace(giu,su,nt); A_=np.linspace(-np.pi,np.pi,na,endpoint=False); R=np.full((nt,na),np.nan)
    for i,ti in enumerate(T_):
        for j,aj in enumerate(A_): q=(np.abs(t-ti)<6)&(np.abs((th-aj+np.pi)%(2*np.pi)-np.pi)<.22); R[i,j]=np.percentile(r[q],12) if q.sum()>2 else np.nan
    R=np.where(np.isnan(R),np.nanmedian(R),R); return T_,A_,R,e1,e2
def dentro_manica(W,c,a,tab,aria=2.6):
    """polso e avambraccio restano dentro la manica"""
    T_,A_,R,e1,e2=tab; d=W-c; t=d@a; x,y=d@e1,d@e2; r=np.hypot(x,y); th=np.arctan2(y,x); R2=np.concatenate([R,R[:,:1]],1); i=(np.clip(t,T_[0],T_[-1])-T_[0])/(T_[1]-T_[0]); j=(th+np.pi)/(2*np.pi)*R.shape[1]; m=map_coordinates(R2,[i,np.clip(j,0,R.shape[1])],order=1,mode='nearest')-aria; f=np.where(r>m,m/np.maximum(r,1e-6),1); w=ss(13,1,t); f=1+(f-1)*w; return c+t[:,None]*a+(x*f)[:,None]*e1+(y*f)[:,None]*e2
def stringi_polsi(V,F,U,quanto=.82):
    """polsini aderenti: si stringono attorno all'asse della manica, sfumando verso il gomito"""
    V=V.copy()
    for l in 'LR':
        c,a,r,h=polsino(V,F,U,l); d=V-c; t=d@a; rad=d-t[:,None]*a; w=ss(-105,-28,t)*(np.linalg.norm(rad,axis=1)<95)*(t<30)*(t>-110); u_,v_=U.T; sn=(u_>.48)&(u_<.79); m=(((sn&(v_<.50))|((u_>=.765)&(v_<.46))) if l=='L' else ((sn&(v_>.53))|((u_>=.765)&(v_>.46)&(v_<.53)))); w=w*m; V-=rad*((1-quanto)*w)[:,None]
    return V
def pelle_media():
    m=np.load(f'{Q_}/mappe3_4096_7.npz'); b=m['base'][1700:2300:7,1200:2900:7].reshape(-1,3).astype(float); b=b[b.sum(1)>.1]; return np.median(b,0)
def texture_mano(nome,pelle,forza=.62,nome2=None):
    """i dettagli della scansione (vene, nocche, unghie) portati sul colore della pelle del viso"""
    f=f'{Q_}/abiti/{nome}/pelle.npy'
    im=np.asarray(Image.open(f'{Q_}/abiti/{nome}/img0.png').convert('RGB').resize((2048,2048),Image.LANCZOS),'f4')/255; li=np.where(im<=.04045,im/12.92,((im+.055)/1.055)**2.4); ok=li.sum(2)>.03; med=np.median(li[ok][::97],0); o=np.clip(pelle*np.clip(li/med,.05,6)**forza,0,1); return o.astype('f4')
def immagine(nome,a,colore=False):
    h,w,_=a.shape; im=bpy.data.images.new(nome,w,h,float_buffer=True,alpha=False); im.colorspace_settings.name='Non-Color'; b=np.ones((h,w,4),'f4'); b[...,:3]=a[::-1]; im.pixels.foreach_set(b.ravel()); im.update(); im.pack(); return im
def materiale_mano(nome,pelle):
    j=json.load(open(f'{Q_}/abiti/{nome}/info.json'))['materiali'][0]; m=bpy.data.materials.new('pelle_'+nome); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; N=nt.nodes.new; L=nt.links.new; t=N('ShaderNodeTexImage'); t.image=immagine('col_'+nome,texture_mano(nome,pelle)); L(t.outputs[0],b.inputs['Base Color'])
    n=N('ShaderNodeTexImage'); n.image=bpy.data.images.load(f'{Q_}/abiti/{nome}/img{j["nor"]}.png'); n.image.colorspace_settings.name='Non-Color'; q=N('ShaderNodeNormalMap'); q.inputs['Strength'].default_value=.8; L(n.outputs[0],q.inputs['Color']); L(q.outputs[0],b.inputs['Normal'])
    b.inputs['Roughness'].default_value=.46; b.inputs['Specular IOR Level'].default_value=.45; b.inputs['Subsurface Weight'].default_value=1.; b.inputs['Subsurface Radius'].default_value=(3.0,1.05,.55); b.inputs['Subsurface Scale'].default_value=.62; b.subsurface_method='RANDOM_WALK'; return m
MANI=dict(R=dict(n='manoA',k=130.,polso=np.array([0,0,-.33]),asse=np.array([0,0,1.]),su=np.array([0,1.,0]),specchio=True,largo=.87),L=dict(n='manoB',k=110.,polso=None,asse=None,su=None,specchio=False,largo=.86))
def assi_mano(d,V,F):
    """-> centro del polso, asse avambraccio->mano, dorso (unita' del modello)"""
    if d['n']=='manoA': return d['polso'],d['asse'],d['su']
    i,inv=salda(V*1000,.02); f=inv[F]; v=V[i]; e=np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1); u,c=np.unique(e,axis=0,return_counts=True); b=v[np.unique(u[c==1])]; c0=b.mean(0); _,_,vt=np.linalg.svd(b-c0); a=vt[2]; a=a*np.sign((v.mean(0)-c0)@a); t=(v-c0)@a; W=[]
    for x in np.arange(.15,1.1,.05): q=v[np.abs(t-x)<.03]; W.append((np.ptp(q[:,2]),x,q.mean(0)))
    w=min(W); return w[2],a,np.array([1.,0,0])
def mano(lato,cen,asse,dorso,d=None,avanza=0.,piega=0.,rollio=0.,dita=None):
    """mette la mano: polso in cen+avanza*asse, avambraccio lungo asse, dorso verso 'dorso'; piega = flessione del polso in gradi (+ verso il palmo)"""
    d=dict(MANI[lato],**(d or {})); z=np.load(f'{Q_}/abiti/{d["n"]}/mesh.npz'); V,F,U=z['V'].astype(float),z['F'].astype('i8'),z['U'].astype(float); c,a,s=assi_mano(d,V,F); s=norm(s-(s@a)*a); l=np.cross(s,a); X=np.stack([(V-c)@l,(V-c)@s,(V-c)@a],1)*d['k']; X[:,0]*=d['largo']; X[:,1]*=(1+d['largo'])/2
    if dita: import dita as DI; X=DI.posa(X,F,dita)
    if piega:                                                                                              # piega dolce al polso
        w=ss(-25,30,X[:,2]); X=attorno(X,np.zeros(3),(1,0,0),piega,w)
    g=np.arange(-90,1,6.); cc=np.array([(lambda q:(q.max(0)+q.min(0))[:2]/2 if len(q)>8 else np.zeros(2))(X[np.abs(X[:,2]-x)<4]) for x in g]); cc-=cc[-1]; [X.__setitem__((slice(None),k),X[:,k]-np.interp(X[:,2],g,cc[:,k])) for k in (0,1)]   # l'avambraccio torna sull'asse
    X[:,:2]*=(1-.22*ss(-8,-55,X[:,2]))[:,None]; q=(X[:,2]>-70)[F].all(1); F=F[q]; X,F,U=compatta(X,F,U)                     # nella manica l'avambraccio si assottiglia e si ferma
    if d['specchio']: X[:,0]*=-1; F=F[:,::-1]
    A=norm(np.array(asse,float)); D=norm(np.array(dorso,float)-(np.array(dorso,float)@A)*A); R=np.cross(D,A)
    if rollio: q=attorno(np.stack([D,R]),np.zeros(3),A,rollio,np.ones(2)); D,R=q
    return np.array(cen)+avanza*A+X[:,:1]*R+X[:,1:2]*D+X[:,2:]*A,F,U,d['n']
if __name__=='__main__':
    MAG['giro']=0.; V,F,Fi,U=maglione(); 
    for l in 'LR': print(l,[np.round(x,2) for x in polsino(V,F,U,l)])
    V=stringi_polsi(V,F,U); C={l:polsino(V,F,U,l) for l in 'LR'}; TAB={l:raggio_manica(V,F,U,l,C[l][0],C[l][1]) for l in 'LR'}; print({l:(C[l][0].round(),C[l][1].round(2),round(C[l][2],1)) for l in 'LR'}); pm=pelle_media(); print('pelle',pm.round(3))
    S=scena(); mesh('mag',V,F,{},mat('m',Base_Color=(.7,.66,.58),Roughness=.9)); J,FJ,UJ,MJ=jeans(orl=orlo(V,F,U)); mesh('jea',J,FJ,{},mat('j',Base_Color=(.2,.28,.42),Roughness=.9)); H={}
    par=dict(R=dict(dorso=(0,.6,1.),piega=-24.,avanza=-14.),L=dict(dorso=(1.,0,.25),piega=0.,avanza=-12.)); par={k:{**par[k],**json.loads(sys.argv[2] if len(sys.argv)>2 else '{}').get(k,{})} for k in par}
    for l in 'LR': W,FW,UW,n=mano(l,C[l][0],C[l][1],par[l]['dorso'],avanza=par[l]['avanza'],piega=par[l]['piega'],rollio=par[l].get('rollio',0.)); W=dentro_manica(W,C[l][0],C[l][1],TAB[l]); mesh('mano'+l,W,FW,{},materiale_mano(n,pm),uv=UW[FW]); H[l]=W.mean(0); print(l,W.min(0).round(),W.max(0).round())
    area('k',(1500,1400,2600),(0,-600,0),900,900,6e7,(1,.93,.85)); area('r',(-2000,600,-1500),(0,-500,0),1200,1200,4e7); mondo((.6,.65,.7),.6); I=[]
    for i,(l,a) in enumerate((('R',0),('R',-60),('L',0),('L',70))): r=math.radians(a); camera(H[l]+np.array([math.sin(r)*2500,250,math.cos(r)*2500]),H[l],330,(440,440)); rende(f'mn_{i}.png',12,0); I.append(np.array(Image.open(f'mn_{i}.png').convert('RGB')))
    Image.fromarray(np.vstack([np.hstack(I[:2]),np.hstack(I[2:])])).save(sys.argv[1])
