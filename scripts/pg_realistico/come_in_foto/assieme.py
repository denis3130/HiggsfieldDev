# Tutto il personaggio in scena: testa, maglione, capelli (jeans, mani e scarpe per la figura intera). Le guide dei capelli si tengono su disco.
import os
import sys; from trucco import *; from tramonto import *; from sviluppa import sviluppa; import ciocche as K, pickle, hashlib; from ciocche import *
import vestito as VE; from lanamag import costruisci_maglione,maglione,MAG; from vestito import *
CONF=dict(giro=13.,nc=45000,mel=.97,ross=.08,onda=14.,lam=150.,nbig=210,nmed=1500,stretta=.84,mossa=.30,sfase=.45,seme_guide=11,davS=100.,davD=74.,riga=2.2,libero=1.,fly=.07,frizz=.24)
CIUFFI=[(-1,52,72,225,22,.30,1.),(-1,62,62,170,10,.18,-1.),(1,50,74,215,20,.28,-1.),(1,62,60,165,10,.18,1.)]
def viso_libero(P,T,D,xl=(-160,-120,-90,-40,-14,15,40,56),wl=(40,54,62,66,66,60,49,32),m=4.,quota=.0,seme=3):
    """i capelli che attraversano il viso si spostano di lato: il viso resta libero, incorniciato"""
    q=(P-D['t'])@D['R']; lato=np.sign(q[:,:1,0]-RIGA(np.clip(q[:,:1,2],-60,90))); lato[lato==0]=1; x=q[...,0]*lato; L=np.interp(q[...,1],xl,wl); w=ss(34,54,q[...,2])*ss(60,30,q[...,1])*ss(0,.12,np.linspace(0,1,P.shape[1]))[None]; z=(x-L)/m; xn=L+m*np.logaddexp(0,np.clip(z,-60,60)); d=(xn-x)*w
    from scipy.ndimage import gaussian_filter1d as g1
    d=np.maximum(d,g1(np.maximum.accumulate(d,1)*.9,2,axis=1)); q=q.copy(); q[...,0]=(x+d)*lato; return (q@D['R'].T+D['t']).astype('f4'),d.max(1)
def sul_viso(P,D,xl=(-160,-90,-40,-14,15,40,56,72,84),wl=(36,56,61,63,62,56,46,30,14)):
    """quanto un capello entra davanti al viso (mm dentro il bordo del viso libero)"""
    q=(P-D['t'])@D['R']; x=np.abs(q[...,0]); L=np.interp(q[...,1],xl,wl); ok=(q[...,2]>38)&(q[...,1]<84)&(q[...,1]>-120); return np.where(ok,L-x,-99).max(1)
def dietro_raccolto(P,x0=104.,y0=-60.,y1=-190.,z1=6.):
    """le ciocche che dietro le spalle si allargano di lato (viste da davanti sembrano un ciuffo staccato) rientrano verso la schiena"""
    x=np.abs(P[...,0]); w=ss(z1+18,z1-10,P[...,2])*ss(y0+25,y0-15,P[...,1]); e=np.maximum(x-x0,0); d=e*.82*w; k=int((d.max(1)>4).sum()); from scipy.ndimage import gaussian_filter1d as g1
    d=g1(d.astype('f4'),2.2,axis=1,mode='nearest'); P=P.copy(); P[...,0]-=np.sign(P[...,0])*d; return P,k
def chioma_completa(T,campo,D,c,grana=None):
    n=c['nc']; grana=grana or (80000/n)**.5; mt=K.materiale(mel=c['mel'],ross=c['ross']); kw={k:c[k] for k in ('onda','lam','nbig','nmed','stretta','mossa','sfase','fly','frizz')}
    ra=K.radici
    if c['riga']:                                                                                          # piu' fitti lungo la riga: si vede solo un filo di cute
        q=D['inv'](T.co); dr=np.abs(q[:,0]-RIGA(np.clip(q[:,2],-60,90)))*(q[:,1]>40)+99*(q[:,1]<=40); w=1+c['riga']*np.exp(-(dr/6.)**2); K.radici=lambda T,n,rg,rada=None: ra(T,n,rg,w)
    P,R_,ti,s=capelli(T,D,campo,n,grana=grana,**kw); K.radici=ra
    if c.get('dietro',1): P,k_=dietro_raccolto(P); print('capelli raccolti dietro',k_,flush=True)
    if c['libero']: P,d=viso_libero(P,T,D); print('capelli spostati dal viso',int((d>3).sum()),flush=True)
    if c['libero']: m=sul_viso(P,D)<c.get('margine',5.); print('capelli tolti dal viso',int((~m).sum()),flush=True); P,R_,ti=P[m],R_[m],ti[m]
    if os.environ.get('SALVA_CAP'): np.savez(os.environ['SALVA_CAP'],P=P.astype('f4'),R=np.asarray(R_,'f4'),t=np.asarray(ti,'f4'))
    curve('capelli',P,R_,mt,attrs={'tinta':ti}); S=bpy.context.scene; S.cycles_curves.shape='RIBBONS'; S.cycles_curves.subdivisions=3
    for i,(q,r) in enumerate([(q[k],r[k]) for q,r in corti(T,D,campo,grana=grana) for k in [(sul_viso(q,D)<9)|(np.linalg.norm(q[:,-1]-q[:,0],axis=1)<13)]]+[(q[k],r[k]) for q,r in ciuffi(T,D,campo,grana=grana,dis=c.get('ciuffi',CIUFFI)) for k in [sul_viso(q,D)<c.get('margine_c',11.)]]): curve('corti%d'%i,q,r,mt,attrs={'tinta':np.full(len(q),.75)})
    return P
CUTE=dict(f=.50)                                                        # quanto e' scura la cute sotto i capelli (capelli neri: quasi nera)
def cute(mp,T0_=None,f=None):
    """cuoio capelluto piu' scuro nelle mappe: tra i capelli la pelle resta in ombra"""
    f=CUTE['f'] if f is None else f; P=mp['posizioni']*10.; k=np.isfinite(P).all(-1); ph=np.degrees(np.arctan2(np.abs(P[...,0]),P[...,2]-15)); from testa import HL; sc=P[...,1]-HL(np.clip(ph,0,180)); w=(ss(0,12,sc)*k).astype('f4'); from scipy.ndimage import zoom; r=mp['base'].shape[0]/w.shape[0]; w=zoom(w,r,order=1,grid_mode=True,mode='nearest') if r!=1 else w; mp['base']=mp['base']*(1-f*w[...,None]*np.array([.80,.9,.95],'f4')) if f<.9 else mp['base']*(1-w[...,None])+w[...,None]*np.array([.014,.012,.013],'f4'); return mp
def corpo_campo(T,V,F,U,Nv,seme=2,n=110000):
    k=np.unique(F); k=np.random.default_rng(seme).permutation(k)[:n]; return K.prepara(T,capsule=(),corpo=(V[k]+Nv[k]*2.2,Nv[k]))
def guide_di(T,campo,c,mg,V):
    h=hashlib.md5(repr((c['giro'],c['seme_guide'],c['davS'],c['davD'],sorted((k,str(v)) for k,v in mg.items()),float(np.abs(T.P[:9409]).sum().round(1)))).encode()).hexdigest()[:10]; f=f'{QUI}/guide_{h}.pkl'
    if os.path.exists(f): D=pickle.load(open(f,'rb'))
    else: D=guide(T,campo,seme=c['seme_guide'],davS=c['davS'],davD=c['davD']); D.pop('inv'); pickle.dump(D,open(f,'wb'))
    R_,t_=D['R'],D['t']; D['inv']=lambda q:(q-t_)@R_; return D
PELLE=dict(lentiggini=620,forza_lent=1.9,chiazze=.95,nei=0)
NEVI=[(-47.,-20.,.45,.55),(-13.,-20.5,.42,.50),(22.,63.,.40,.45)]
def nevi(mp,lista=NEVI):
    """piccoli nei scelti a mano: (x,y canonici mm, raggio mm, forza)"""
    P=mp['posizioni']*10.; b=mp['base'].astype('f4'); r=b.shape[0]/P.shape[0]; from scipy.ndimage import map_coordinates as mc
    for i,(x,y,ra,f) in enumerate(lista):
        d=np.hypot(P[...,0]-x,P[...,1]-y)+99*(P[...,2]<60)+99*~np.isfinite(P).all(-1); c=np.unravel_index(np.argmin(d),d.shape); k=int(4*ra*b.shape[0]/308.)+3; cy,cx=int(c[0]*r),int(c[1]*r); Y,X=np.mgrid[cy-k:cy+k+1,cx-k:cx+k+1]; a=np.arctan2(Y-cy,X-cx); e=np.hypot(X-cx,(Y-cy)*1.12)*308./b.shape[0]/ra*(1+.10*np.sin(2*a+i)+.06*np.sin(3*a+2*i)); w=(f/(1+np.exp((e-1)/.13)))[...,None]; b[cy-k:cy+k+1,cx-k:cx+k+1]*=1-w*np.array([.62,.74,.80],'f4')
    mp['base']=b; return mp
def testa_sola(P,cam,lu,mp=None,tr={},sop={},cig={},pelle={},tono=None,forza=1.):
    m=nevi(cute(trucco_mappe(mappe(**{**PELLE,**pelle}) if mp is None else mp,**tr)))
    if tono is not None: m['base']=np.clip(m['base']*np.array(tono,'f4'),0,1)
    return volto(collo_dentro(P),cam,lu,colore='castano_scuro',mp=m,matv=materiale_volto,forza=forza,peli=lambda T,mp,ax:(sopracciglia(T,mp,ax,**{**dict(mel=.80,spess=.95),**sop}),ciglia(T,mp,ax,**{**dict(sopra=230,lung=1.2,spess=1.9),**cig})))
def sviluppo(x,out,p,esp,grana=.006,**k):
    im=bpy.data.images.load(x); w,h_=im.size; b=np.empty(w*h_*im.channels,'f4'); im.pixels.foreach_get(b); b=b.reshape(h_,w,-1)[::-1,:,:3]; np.save(out[:-4]+'.npy',b); sviluppa(b,out,p['wb'],esp,grana=grana,**k)
def scatta(S,out,spp,bordo=None):
    RI.campionamento(S,spp); S.view_settings.view_transform='Raw'; q=S.render.image_settings; q.file_format='OPEN_EXR'; q.color_depth='32'; q.color_mode='RGB'; S.cycles.use_denoising=True; S.cycles.denoising_prefilter='ACCURATE'
    if bordo: S.render.use_border=S.render.use_crop_to_border=True; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=bordo
    x=out[:-4]+'.exr'; S.render.filepath=x; t=time.time(); bpy.ops.render.render(write_still=True); print('render',round(time.time()-t,1),flush=True); return x
def scatta_passate(S,out,spp,n,bordo=None,primo=0):
    """n passate da spp campioni con semi diversi, ognuna salvata subito (colore, albedo, normali): il lavoro fatto non si perde mai"""
    RI.campionamento(S,spp); S.view_settings.view_transform='Raw'; q=S.render.image_settings; q.media_type='MULTI_LAYER_IMAGE'; q.file_format='OPEN_EXR_MULTILAYER'; q.color_depth='16'; q.exr_codec='ZIP'; S.render.use_persistent_data=True
    if bordo: S.render.use_border=S.render.use_crop_to_border=True; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=bordo
    for k in range(primo,primo+n):
        f=f'{out[:-4]}_p{k}.exr'
        if os.path.exists(f): continue
        S.cycles.seed=k*101+7; S.render.filepath=f[:-4]+'.tmp.exr'; t=time.time(); bpy.ops.render.render(write_still=True); os.replace(f[:-4]+'.tmp.exr',f); print('passata',k,round(time.time()-t,1),flush=True)
def leggi_passate(out):
    """media delle passate: colore, albedo, normali"""
    import OpenEXR,glob; A=[]
    def prendi(c,nome):
        k=[x for x in c if nome in x and x.rsplit('.',1)[-1] in 'RGBXYZ']; o={x.rsplit('.',1)[-1]:x for x in k}; return np.stack([c[o[v]].pixels for v in ('RGB' if 'R' in o else 'XYZ')],-1).astype('f4')
    for f in sorted(glob.glob(out[:-4]+'_p*.exr')):
        if not f.endswith('.tmp.exr'): c={k:v for z in OpenEXR.File(f,separate_channels=True).parts for k,v in z.channels.items()}; A.append([prendi(c,n) for n in ('Noisy Image' if any('Noisy Image' in k for k in c) else 'Combined','Denoising Albedo','Denoising Normal')])
    print('passate',len(A),A[0][0].shape); return [np.mean([a[i] for a in A],0) for i in range(3)]
def capelli_neri(b,al,tieni=.5,tinta=(1.03,1.,.96),_=None,fine=None,scuro=.45):
    """toglie dai capelli le tinte prese in prestito (azzurro del cielo, marrone del sole che passa attraverso). I capelli si riconoscono dal colore proprio: scuro E grigio (la pelle, le iridi e i jeans hanno una tinta)"""
    A=np.stack([G(al[...,i],.8) for i in range(3)],-1); mx,mn=A.max(-1),A.min(-1); m=ss(.135,.095,A.mean(-1))*ss(.20,.10,(mx-mn)/np.maximum(mx,1e-3)); m=G(m,.7)
    if fine: m=m*ss(fine+.03,fine,np.arange(m.shape[0])/m.shape[0])[:,None]                     # sotto questa altezza ci sono jeans e stivaletti
    l=(b*np.array([.25,.60,.15],'f4')).sum(-1,keepdims=True); m=m[...,None]*(1-ss(.10,.30,l))        # il filo di sole sul bordo resta del suo colore, dorato
    S=lambda x:np.stack([G(x[...,i],2.2) for i in range(3)],-1); w=S(b*m)/np.maximum(G(m[...,0],2.2),1e-3)[...,None]; caldo=ss(1.35,2.3,w[...,:1]/np.maximum(w[...,2:],1e-4)); buio=ss(.16,.05,w.mean(-1,keepdims=True))
    k=tieni*(1-.75*caldo*buio); return (b*(1-m)+(l+(b-l)*k)*np.array(tinta,'f4')*(1-scuro*caldo*buio)*m).astype('f4')
def sviluppa_passate(out,p,esp,rimetti=.22,grana=.006,capelli_=0.,riduci=1,**k):
    """capelli_ = quanto del dettaglio non ripulito tenere nelle zone nere (capelli, maglia): il filtro li impasta"""
    a,al,no=leggi_passate(out); rimetti=rimetti+(capelli_-rimetti)*ss(.135,.095,G(al.mean(-1),.8))[...,None] if capelli_ else rimetti; d=RI.denoise(np.minimum(a,60.),al,no,rimetti=0.); np.save(out[:-4]+'.npy',d.astype('f4')); y=np.maximum(a.mean(-1,keepdims=True),1e-4); fi=np.minimum(a,np.maximum(d*3.,.02)); e_=fi-d; lu_=(e_*np.array([.25,.60,.15],'f4')).sum(-1,keepdims=True)*d/np.maximum(d.mean(-1,keepdims=True),1e-4); b=np.maximum(d+rimetti*(.15*e_+.85*lu_),0.)
    pu_=k.pop('puntino',None)                                              # il puntino di luce nell'occhio e' piu' piccolo di un pixel e il filtro lo toglie: si rimette dove cade davvero il riflesso (misurato su un ingrandimento), un po' a sinistra e sopra la pupilla
    for cx,cy,sx,sy,f_ in pu_ or []: h_,w_=b.shape[:2]; yy,xx=np.ogrid[:h_,:w_]; b+=(f_*np.exp(-.5*((xx+.5-cx*w_)/(sx*w_))**2-.5*((yy+.5-cy*h_)/(sy*h_))**2))[...,None].astype('f4')*np.array([1.,.96,.90],'f4')
    ne_=k.pop('capelli_neutri',None)                                       # capelli neri al tramonto: il cielo ci si specchiava azzurro
    if ne_: b=capelli_neri(b,al,*ne_)
    if riduci>1: h,w=(np.array(b.shape[:2])//riduci); b=b[:h*riduci,:w*riduci].reshape(h,riduci,w,riduci,3).mean((1,3))
    ri_=k.pop('ritocchi',None)                                             # piccole toppe rifatte a mano, in luce lineare e prima della grana (ritocca.py)
    if ri_: b=ri_(b,al[:h*riduci,:w*riduci].reshape(h,riduci,w,riduci,3).mean((1,3)) if riduci>1 else al)
    sviluppa(b,out,p['wb'],esp,grana=grana,**k)
if __name__=='__main__':
    # ritratto: assieme.py W H spp out angolo cx,cy alt [json] [bordo]
    import json; W,H,spp,out,ang=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4],float(sys.argv[5]); cx,cy=[float(v) for v in sys.argv[6].split(',')]; alt=float(sys.argv[7]); c=dict(CONF); c.update(json.loads(sys.argv[8]) if len(sys.argv)>8 else {}); bordo=[float(x) for x in sys.argv[9].split(',')] if len(sys.argv)>9 else None
    S=scena(); P=np.load(c.get('viso','viso_n3.npz'))['P'].astype(float); a=math.radians(ang); f=np.array([cx,cy,60.]); cam=f+np.array([math.sin(a),.045,math.cos(a)])*1610; lu=np.array([-.55,.25,.80]); T=testa_sola(P,cam*[.96,1,1]+[0,20,0],lu,tr=c.get('trucco',{}),sop=c.get('sop',{}),cig=c.get('cig',{}),pelle=c.get('pelle',{})); print('volto',round(time.time()-T0,1),flush=True)
    MAG['giro']=c['giro']; V,F,Fi,U=maglione(); Nv=normali(V,F)
    if not c.get('senza_maglia'): costruisci_maglione(V,F,U,lambda p:p[:,1]>cy-alt/2-70,np_=c.get('np_',18))
    if c.get('cap'):
        z=np.load(c['cap']); curve('capelli',z['P'],z['R'],K.materiale(mel=c['mel'],ross=c['ross']),attrs={'tinta':z['t']}); S.cycles_curves.shape='RIBBONS'; S.cycles_curves.subdivisions=3
    elif c['nc']: C=corpo_campo(T,V,F,U,Nv); print('campo',round(time.time()-T0,1),flush=True); D=guide_di(T,C,c,MAG,V); print('guide',round(time.time()-T0,1),flush=True); chioma_completa(T,C,D,c); print('capelli',round(time.time()-T0,1),flush=True)
    if c.get('grano',1): import campo_grano as CG; CG.sfondo(ang,davanti=int(c.get('davanti',0)))
    luce_occhi(T,cam,rad=c.get('riflesso',80.),diam=370.,chi=('cornea','pupilla')); p=tramonto('campo_dorato',ang,chiave=c.get('chiave',1.6),contro=c.get('contro',1.)); camera(cam,f,alt,(W,H),fstop=c.get('fstop',2.8),fuoco=(-20,36,95)); 
    if c.get('passate'): scatta_passate(S,out,spp,int(c['passate']),bordo,int(c.get('primo',0))); sviluppa_passate(out,p,c.get('esp',.66),c.get('rimetti',.22))
    else: x=scatta(S,out,spp,bordo); sviluppo(x,out,p,c.get('esp',.66))
    print('tot',round(time.time()-T0,1))
