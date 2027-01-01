# Figura intera sul sentiero: figura_intera.py W H spp out angolo cx,cy alt [json] [bordo]
from figura import POSA
from assieme import *; from mani import *; import json, campo_grano as CG, frangia as FR, denim as DE; from foto import nero,TRUCCO,PELLE_F,TONO,chiudi_labbra,scurisci,collo_tono,palpebra_ombra,lustro,iride_luce,angolo_occhi; import assieme as AS, trucco as TC, pickle, glob
FIG=dict(CONF,giro=16.,nc=1,capelli_da='capelli_figura.pkl',spalla=(5.,-10.,0.),spalla_d=(-2.,-4.,0.),col=(.50,.41,.315),dist=5400.,quota_cam=-330.,fstop=2.4,esp=.45,capi=1,np_=12,pelo=.6,chiave=2.0,densita=1.,grano=1,sole_capelli=.25)
import dita as DI, lunghe as LU
MANO=dict(R=dict(dorso=(-.62,.08,.78),piega=-5.,avanza=4.,dita={**DI.RIPOSO,'indice':[(78,6,None),(44,11,None),(25,2,None)],'medio':[(54,-7,None),(27,-4,None)],'pollice':32.},modello=dict(n='manoB',k=110.,polso=None,asse=None,su=None,specchio=True,largo=.86)),L=dict(dorso=(.52,0,.85),piega=0.,avanza=-10.,rollio=0.,dita=DI.RIPOSO))
def tessuto(nome,cart,j,alfa=False,ruv=.85,sheen=.12,nor=.8,lum=1.,sat=1.,spec=.25,traslucido=False,base=None):
    m=bpy.data.materials.new(nome); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; N=nt.nodes.new; L=nt.links.new; t=N('ShaderNodeTexImage'); t.image=bpy.data.images.load(base or f'{Q_}/abiti/{cart}/img{j["base"]}.png'); h=N('ShaderNodeHueSaturation'); h.inputs['Value'].default_value=lum; h.inputs['Saturation'].default_value=sat; L(t.outputs[0],h.inputs['Color']); L(h.outputs[0],b.inputs['Base Color'])
    if alfa: L(t.outputs[1],b.inputs['Alpha'])
    if j['nor'] is not None: n=N('ShaderNodeTexImage'); n.image=bpy.data.images.load(f'{Q_}/abiti/{cart}/img{j["nor"]}.png'); n.image.colorspace_settings.name='Non-Color'; q=N('ShaderNodeNormalMap'); q.inputs['Strength'].default_value=nor; L(n.outputs[0],q.inputs['Color']); L(q.outputs[0],b.inputs['Normal'])
    b.inputs['Roughness'].default_value=ruv; b.inputs['Sheen Weight'].default_value=sheen; b.inputs['Specular IOR Level'].default_value=spec; return m
def posa_sulle_spalle(L,V,F,cel=8.,strato=2.5):
    """le punte che nel ritratto (visto dall'alto) sembrano posate sulla spalla, di fronte restavano sospese: tutta la ciocca scende finche' la sua parte bassa tocca la maglia, senza schiacciarsi"""
    from scipy.ndimage import gaussian_filter as G, grey_dilation as gd; o=np.array([-320.,-200.]); n=(int(640/cel),int(400/cel)); q=np.concatenate([V[F].mean(1),V[np.unique(F)]]); q=q[q[:,1]>-330]; i=((q[:,[0,2]]-o)/cel).astype(int); k=((i>=0)&(i<np.array(n))).all(1); H=np.full(n,-1e4); np.maximum.at(H,(i[k,0],i[k,1]),q[k,1]); H=np.where(H<-9e3,gd(H,size=(3,3)),H); e=H>-9e3
    P=np.concatenate([a[1].reshape(-1,3) for a in L if a[0] in ('strato','ciocche','volanti')]).astype(float); j=((P[:,[0,2]]-o)/cel).astype(int); k=((j>=0)&(j<np.array(n))).all(1); P,j=P[k],j[k]; g=P[:,1]-H[j[:,0],j[:,1]]; k=(g>-8)&(g<75)&e[j[:,0],j[:,1]]; c=j[k,0]*n[1]+j[k,1]; g=g[k]; r=np.argsort(c,kind='stable'); c,g=c[r],g[r]; u,a,m=np.unique(c,return_index=True,return_counts=True); M=np.full(n,np.nan)
    for x,y,z in zip(u,a,m):
        if z>=12: M[x//n[1],x%n[1]]=np.percentile(g[y:y+z],6)
    ok=np.isfinite(M); d=np.where(ok,np.maximum(np.nan_to_num(M)-strato,0)*ss(70,35,np.nan_to_num(M)),0.); w=G(ok.astype(float),1.6); d=G(d,1.6)/np.maximum(w,.15); d=np.where(w>.05,d,0.)*ss(-20,-45,o[0]+(np.arange(n[0])+.5)*cel)[:,None]; from scipy.ndimage import map_coordinates as mc; print('spalle: celle',int(ok.sum()),'calo medio',round(float(d[ok].mean()),1),'massimo',round(float(d.max()),1)); out=[]
    for a in L:
        Pp=a[1].astype(float); f=((Pp[...,[0,2]]-o)/cel-.5); y=mc(d,[f[...,0],f[...,1]],order=1,mode='constant'); h=mc(np.where(e,H,-400.),[f[...,0],f[...,1]],order=1,mode='constant',cval=-400.); y=y*ss(95,60,Pp[...,1]-h)*(Pp[...,1]<-40); r_=np.asarray(a[2],float); r_=r_[:,None]*np.ones(Pp.shape[1]) if r_.ndim==1 else r_; ul=Pp.shape[1]-1-(r_[:,::-1]>1e-4).argmax(1); pi=np.arange(len(Pp)); y=y*ss(-172,-150,Pp[pi,ul,1])[:,None]; Pp[...,1]-=y; out.append((a[0],Pp.astype('f4'),*a[2:]))
    return out
def infoltisci(L,seme=6):
    """da lontano un capello e' molto piu' sottile di un pixel: sotto la mascella e in cima la chioma si infittisce, e una ciocca chiude il varco accanto al collo"""
    out=[]; rg=np.random.default_rng(seme)
    for a in L:
        P,R=a[1],np.asarray(a[2],float); y=P[...,1]; R=np.repeat(R[:,None],P.shape[1],1) if R.ndim==1 else R; k=1+.9*ss(-55,-105,y) if a[0] in ('strato','ciocche') else (1.35 if a[0] in ('corona','ripiena','ripiena_b') else 1.); 
        if a[0] not in ('corona','ripiena','ripiena_b'): t_=np.gradient(P.astype(float),axis=1); t_/=np.maximum(np.linalg.norm(t_,axis=-1,keepdims=True),1e-6); k=k*(1-ss(.84,.94,np.abs(t_@np.array([.104,.05,.993])))*ss(55,80,y))          # in cima un capello visto di punta diventa bianco: si nasconde, dietro c'e' la calotta
        out.append((a[0],P,(R*k).astype('f4'),*a[3:]))
        if a[0]=='strato':
            m=((np.abs(P[...,0]+54)<8)&(y<-42)&(y>-88)).sum(1)>5; i=np.flatnonzero(m); i=i[rg.permutation(len(i))[:900]]; Q=P[i].astype(float).copy(); t=ss(-30,-60,Q[...,1])*rg.uniform(.55,1.25,(len(i),1)); Q[...,0]+=11.*t; Q[...,2]+=3.*t; out.append(('strato_b',Q.astype('f4'),(R*k)[i].astype('f4'),*[v[i] if hasattr(v,'__len__') and len(v)==len(P) else v for v in a[3:]])); print('ciocca accanto al collo',len(i))
    return out
def dietro_spalla(n=3000,seme=17,K=40):
    """le lunghezze che scendono dietro la spalla (a sinistra nell'immagine): tra i capelli e la spalla restava un buco col cielo, sembravano tagliati"""
    rg=np.random.default_rng(seme); u=rg.beta(1.1,1.25,n); s=np.linspace(0,1,K)[None]; y=-22-(150+rg.normal(0,14,n))[:,None]*s; q=ss(-40,-118,y); x0,x1=-94+46*u,-134+68*u+rg.normal(0,1.5,n); x=x0[:,None]*(1-q)+x1[:,None]*q+(rg.normal(0,1.2,n)[:,None]*np.sin(3*s+rg.uniform(0,6,n)[:,None])); z=-18-46*ss(-45,-125,y)-30*ss(-120,-175,y)+rg.normal(0,7,n)[:,None]
    r=np.full((n,K),.056)*np.minimum(1,(K-1-np.arange(K))[None]/6.); return ('dietro',np.stack([x,y,z],-1).astype('f4'),r.astype('f4'),rg.random(n).astype('f4'))
def senza_lembi(J,F):
    """i pezzetti delle tasche che sui fianchi sporgono sotto l'orlo del maglione si tolgono: sotto c'e' gia' la gamba intera"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc; e=np.concatenate([F[:,[0,1]],F[:,[1,2]]]); n,l=cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(J),len(J))),directed=False); us=np.unique(F); via=[k for k in np.unique(l[us]) if (lambda q:len(q)<150 and q[:,1].min()>-760 and q[:,1].max()>-715 and np.abs(q[:,0]).max()>140)(J[us[l[us]==k]])]; print('lembi tolti',len(via)); return F[~np.isin(l[F[:,0]],via)]
def ammorbidisci_righe(f,dove,quanto=.92):
    """le righe chiare stampate sul denim (graffi incrociati) si attenuano: resta la trama fine e lo scolorito largo"""
    if os.path.exists(dove): return dove
    from PIL import Image; from scipy.ndimage import gaussian_filter as G; I=Image.open(f); A=np.asarray(I.convert('RGBA')).astype('f4')/255; a=A[...,:3]; k=a.shape[0]/4096; al=(A[...,3]>.6)&(a.max(2)-a.min(2)>.02); w=al.astype('f4'); f_=lambda s: np.stack([G(a[...,i]*w,s) for i in range(3)],2)/np.maximum(G(w,s),1e-3)[...,None]; fi,la=f_(1.3*k),f_(70*k); b=fi-la; q=quanto; o=np.where(al[...,None],np.clip(a-b*q,0,1),a); A[...,:3]=o; Image.fromarray((A*255+.5).astype('u1')).save(dove); return dove
def salda_maglione(V,F,U,c):
    """giro manica e fianchi: il solco della cucitura si riempie; in cima alla spalla la manica continua il contorno invece di fare uno scalino"""
    import saldature as SA; gm=lambda p: (p[:,0]==0)&(p[:,1]==1); fi=lambda p: (p[:,0]==0)&(p[:,1]==0)
    return SA.salda(V,F,U,[(lambda v,p: gm(p)&(v[:,1]>c.get('cima_spalla',-205.)),c.get('salda_cima',17.),c.get('salda_tesa',.06)),(lambda v,p: gm(p)&(v[:,1]<=c.get('cima_spalla',-205.)),c.get('salda_giro',9.),.015),(lambda v,p: fi(p)&(v[:,1]<-290),c.get('salda_fianchi',10.))])
def vesti(c,visibile=None,filo_vero=True):
    """maglione, jeans caduti sul passo, stivaletti e mani -> V,F,U,normali del maglione"""
    import passo as PA; gi=c['giro']; MAG['giro']=gi; MAG['alto']=c.get('alto',-86.); MAG['gomiti']=c.get('gomiti',GOMITI); J,FJ,CJ,R_=PA.jeans_passo(c.get('passo','passo5.pkl'),gi,c.get('pieghe_piu',.9)); V,F,Fi,U=maglione(); V=stringi_polsi(V,F,U,c.get('polsi',.76)); V=PA.busto(PA.fascia(V,U,gi,R_['rip']),U,gi); V=PA.allarga_fascia(V,U,F,J); V=PA.sgonfia(V,U,c.get('sgonfia',17.)); V=PA.spiana(V,F,c.get('spiana',SPIANA),giri=c.get('spiana_giri',70)) if c.get('spiana',SPIANA) else V; V=salda_maglione(V,F,U,c) if c.get('salda',1) else V; J,FJ,CJ=PA.sotto_orlo(J,FJ,CJ,V,U,F); Nv=normali(V,F); R=ry(gi); pm=c['_pelle'] if '_pelle' in c else pelle_media()
    if filo_vero:
        costruisci_maglione(V,F,U,visibile,np_=c['np_'],capi=c['capi'],pelo=c['pelo'],col=tuple(c['col']))
        if c.get('giromanica',0): import cuciture as CU_; from maglia import curve_var; curve_var('giromanica',[q_[0] for q_ in CU_.giromanica(V,F,U)],c.get('giro_r',1.15),bpy.data.materials['lana'])
    else: mesh('mag',V,F,{},mat('m',Base_Color=(.8,.735,.63),Roughness=.9))
    CO=[V[::3],J[::4]]; jm=dict(json.load(open(f'{Q_}/abiti/completo/info.json'))['materiali'][2]); md=stoffa_jeans(c,jm,R_); q_=DE.punti(J,FJ,CJ); curve('filo_jeans',q_.astype('f4'),np.full(q_.shape[:2],c.get('filo_r',.45),'f4'),mat('filo_ocra',Base_Color=c.get('filo_col',(.40,.235,.10)),Roughness=.7)); mesh('jeans',J,FJ,{},md,uv=CJ)
    pg=mat('pelle_gambe',Base_Color=tuple(np.array(pm)*.9),Roughness=.5); [mesh('gamba',P_,f[(P_[f][...,1]<-1230).all(1)],{},pg) for P_,f in [(PA.al_mondo(P,gi),f) for k,(P,f) in R_['GA'].items() if k in c.get('gambe_nude',())]]    # le gambe sono tutte sotto la stoffa e dentro gli stivaletti: la pelle spuntava dalle pieghe
    q,r_,t_=PA.frangia_orlo(J,FJ); mf=mat('fili_orlo',Base_Color=(.52,.54,.56),Roughness=.9); curve('fili_orlo',q.astype('f4'),r_.astype('f4'),mf,attrs={'tinta':t_.astype('f4')})
    sm=json.load(open(f'{Q_}/abiti/stivali/info.json'))['materiali']; ms=stivale_pelle(c); c['_suole']=[]
    so_=np.isin(VE.capo('stivali')[4],(0,1)); mg=suola_gomma(c)
    for l,(W,FW,UW,h,lu_) in zip('LR',PA.scarpe(gi)): CO.append(W[::3]); vi_=(h[FW]<(c.get('gambale',92.) if l=='L' else 1e9)).all(1); at_={'quota':h.astype('f4'),'lungo':lu_.astype('f4')}; mesh('stivale',W,FW[~so_&vi_],at_,ms,uv=UW[FW[~so_&vi_]]); mesh('suola',W,FW[so_],at_,mg,uv=UW[FW[so_]]); c['_suole'].append(W[(h<9.)&(W[:,1]<TERRA+9)])
    MN={}
    for l in 'LR':
        cen,a,r,h=polsino(V,F,U,l); tab=raggio_manica(V,F,U,l,cen,a); q={**MANO[l],**c.get('mano'+l,{})}; W,FW,UW,n=mano(l,cen,a,R@np.array(q['dorso'],float),d=q.get('modello'),avanza=q['avanza'],piega=q['piega'],rollio=q.get('rollio',0.),dita=q.get('dita')); W=dentro_manica(W,cen,a,tab,c.get('polso_aria',3.)); mm_=materiale_mano(n,pm*np.array(c.get('tono_mani',dict(R=(.90,.875,.80),L=(1.06,1.07,1.08)))[l],float)); mm_.node_tree.nodes['Principled BSDF'].inputs['Subsurface Scale'].default_value=c.get('mano_sss',dict(R=.24,L=.13))[l]; mm_.node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value=c.get('mano_raggio',(1.9,.95,.60)); mesh('mano'+l,W,FW,{},mm_,uv=UW[FW]); MN[l]=W; print('mano',l,W.min(0).round(),W.max(0).round())
    c['_corpo']=np.concatenate(CO); c['_mani']=np.concatenate([MN['L'],MN['R']]); c['_manoL'],c['_manoR']=MN['L'],MN['R']; d=MN['R']; c['_mano']=d[d[:,1]<np.percentile(d[:,1],45)].mean(0); return V,F,U,Nv
SPIANA=[((188,-540,-20),(190,-604,-20),62.),((187,-222,-70),(187,-252,-70),36.)]              # il fianco sopra la fascia e l'attacco della manica: si distendono
GOMITI=dict(L=(14.,0.),R=(26.,4.))
def stoffa_jeans(c,jm,R_):
    """denim senza strappi stampati, con le cuciture e un rilievo in millimetri (denim.py)"""
    DE.prepara(f'{Q_}/abiti/completo/img{jm["base"]}.png',R_['F1'],R_['C1'],R_['X'],f'{Q_}/denim_base.png',f'{Q_}/denim_rilievo.exr',righe=c.get('righe',.45),chiari=c.get('graffi',.86)); m=tessuto('denim','completo',{**jm,'nor':None},alfa=True,ruv=.93,spec=c.get('jeans_spec',.22),sheen=c.get('jeans_sheen',0.),lum=c.get('jeans_lum',.66),sat=c.get('jeans_sat',.82),base=f'{Q_}/denim_base.png'); nt=m.node_tree; t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f'{Q_}/denim_rilievo.exr'); t.image.colorspace_settings.name='Non-Color'; b=nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=1.; b.inputs['Distance'].default_value=c.get('jeans_rilievo',1.); nt.links.new(t.outputs[0],b.inputs['Height']); nt.links.new(b.outputs[0],nt.nodes['Principled BSDF'].inputs['Normal']); return m
def stivale_pelle(c):
    """pelle marrone scuro: grana fine, pieghe dove il piede si flette, lucentezza irregolare, un velo di polvere solo in basso"""
    m=bpy.data.materials.new('pelle_stivali'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; N=nt.nodes.new; L=nt.links.new; at=lambda n: (lambda q:(setattr(q,'attribute_name',n),q.outputs['Fac'])[1])(N('ShaderNodeAttribute'))
    def rum(sc,det=4.): t=N('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=sc; t.inputs['Detail'].default_value=det; L(tc.outputs['Object'],t.inputs['Vector']); return t.outputs[0]
    def mat_(op,a,b_,c_=None):
        q=N('ShaderNodeMath'); q.operation=op
        for i,v in enumerate((a,b_,c_)):
            if v is None: continue
            (setattr(q.inputs[i],'default_value',v) if isinstance(v,(int,float)) else L(v,q.inputs[i]))
        return q.outputs[0]
    def fra(x,a,b_,c_,d): r=N('ShaderNodeMapRange'); r.interpolation_type='SMOOTHSTEP'; L(x,r.inputs[0]); [setattr(r.inputs[k+1],'default_value',v) for k,v in enumerate((a,b_,c_,d))]; return r.outputs[0]
    tc=N('ShaderNodeTexCoord'); u=c.get('stiv_scala',.001); q,lu=at('quota'),at('lungo'); gr,la=rum(900.*u,3.),rum(22.*u,5.); pi=mat_('SINE',mat_('MULTIPLY_ADD',lu,.62,mat_('MULTIPLY',la,9.)),0.); fl=mat_('MULTIPLY',mat_('MULTIPLY',fra(lu,48.,66.,0.,1.),fra(lu,122.,98.,0.,1.)),fra(q,16.,32.,0.,1.)); h=mat_('ADD',mat_('MULTIPLY',gr,.22),mat_('MULTIPLY',mat_('MULTIPLY',pi,fl),.95))
    xy=N('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'],xy.inputs[0]); riga=lambda x,c_,w_: fra(mat_('ABSOLUTE',mat_('SUBTRACT',x,c_),0.),w_*.45,w_,1.,0.); tratto=lambda x,pa: fra(mat_('SINE',mat_('MULTIPLY',x,6.283/pa),0.),-.15,.35,0.,1.)      # cucitura: solco scuro e punti chiari accanto
    me_=rum(95.*u,4.); cur=mat_('MULTIPLY_ADD',q,.34,mat_('MULTIPLY_ADD',la,7.,lu)); al=fra(q,9.,13.,0.,1.); so1=mat_('MAXIMUM',riga(q,10.5,1.5),mat_('MULTIPLY',riga(cur,103.,1.7),al)); pu=mat_('MAXIMUM',mat_('MULTIPLY',riga(q,13.6,1.0),tratto(xy.outputs[0],4.2)),mat_('MULTIPLY',mat_('MULTIPLY',mat_('MAXIMUM',riga(cur,99.6,.9),riga(cur,97.0,.9)),al),tratto(mat_('ADD',xy.outputs[0],mat_('MULTIPLY',xy.outputs[2],.6)),4.)))
    h=mat_('ADD',mat_('ADD',h,mat_('MULTIPLY',me_,1.1)),mat_('SUBTRACT',mat_('MULTIPLY',pu,.5),mat_('MULTIPLY',so1,1.3)))
    bu=N('ShaderNodeBump'); bu.inputs['Strength'].default_value=1.; bu.inputs['Distance'].default_value=c.get('stiv_rilievo',1.); L(h,bu.inputs['Height']); L(bu.outputs[0],b.inputs['Normal']); po=mat_('MULTIPLY',fra(q,4.,42.,1.,0.),fra(la,.42,.66,.10,c.get('polvere',.72))); mx=N('ShaderNodeMix'); mx.data_type='RGBA'; L(fra(la,.35,.7,0.,1.),mx.inputs[0]); mx.inputs[6].default_value=(*c.get('stiv_scuro',(.020,.0095,.0055)),1); mx.inputs[7].default_value=(*c.get('stiv_chiaro',(.052,.025,.0135)),1); m2=N('ShaderNodeMix'); m2.data_type='RGBA'; L(po,m2.inputs[0]); L(mx.outputs[2],m2.inputs[6]); m2.inputs[7].default_value=(.24,.165,.105,1); m3=N('ShaderNodeMix'); m3.data_type='RGBA'; L(mat_('MULTIPLY',so1,.85),m3.inputs[0]); L(m2.outputs[2],m3.inputs[6]); m3.inputs[7].default_value=(.006,.004,.003,1); m4=N('ShaderNodeMix'); m4.data_type='RGBA'; L(mat_('MULTIPLY',pu,.75),m4.inputs[0]); L(m3.outputs[2],m4.inputs[6]); m4.inputs[7].default_value=(.20,.125,.065,1); L(m4.outputs[2],b.inputs['Base Color'])
    L(mat_('MINIMUM',mat_('ADD',mat_('MULTIPLY_ADD',gr,.16,mat_('ADD',fra(la,.35,.7,.40,.58),fra(me_,.35,.65,-.07,.10))),mat_('MULTIPLY',po,.7)),.95),b.inputs['Roughness']); b.inputs['Specular IOR Level'].default_value=.45; return m
def suola_gomma(c):
    m=bpy.data.materials.new('suola'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; t=nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=.06; t.inputs['Detail'].default_value=6.; tc=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'],t.inputs['Vector']); r=nt.nodes.new('ShaderNodeMapRange'); [setattr(r.inputs[k+1],'default_value',v) for k,v in enumerate((.45,.72,0.,.55))]; nt.links.new(t.outputs[0],r.inputs[0]); x=nt.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; nt.links.new(r.outputs[0],x.inputs[0]); x.inputs[6].default_value=(.011,.009,.008,1); x.inputs[7].default_value=(.16,.11,.07,1); nt.links.new(x.outputs[2],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.75; b.inputs['Specular IOR Level'].default_value=.3; return m
def luce(c,ang):
    """sole basso e caldo da dietro, cielo morbido, un pannello di lato che fa leggere le pieghe"""
    import tramonto as TR_; q=TR_.PRESET['campo_dorato']; q['pannello']['T']=c.get('pannello_T',4800); q['sole'].update(T=c.get('sole_T',3400),el=c.get('sole_el',12),az=c.get('sole_az',120)); p=tramonto('campo_dorato',ang,chiave=c['chiave'],scala=1.6,contro=c.get('contro',1.25),dove=tuple(c.get('pannello_dove',(1.45,-1.05,.55))))
    if c.get('rimbalzo',1.): a=math.radians(ang); o=area('rimbalzo',(260*math.cos(a)+2600*math.sin(a),-760,2600*math.cos(a)-260*math.sin(a)),(0,-130,40),1700,900,c.get('rimbalzo',1.)*3.4e6,(1.,.85,.70)); o.visible_camera=False                       # il sentiero chiaro rimanda luce dal basso: schiarisce il sotto del mento e il collo
    return p
def luce_mani(c,ang):
    """le due mani devono sembrare della stessa persona: quella lontana dal pannello prende un riempimento morbido solo suo, quella vicina riceve meno sole (le macchie di sole tra le spighe venivano bianche)"""
    a=math.radians(ang); d=np.array([math.sin(a),0,math.cos(a)]); r=np.array([math.cos(a),0,-math.sin(a)]); S=bpy.context.scene; L_,R_=S.objects.get('manoL'),S.objects.get('manoR'); q=lambda n,ob: (lambda co: (co.objects.link(ob),co)[1])(bpy.data.collections.new(n))
    if L_ is not None and c.get('mano_W',4.)>0:
        m=c['_manoL'].mean(0); o=area('riempi_mano',tuple(m+r*c.get('mano_lato',700)+d*1500+np.array([0,350,0])),tuple(m),c.get('mano_dim',620),c.get('mano_dim',620),c.get('mano_W',4.)*5e5,(1.,.95,.88)); o.visible_camera=False; o.light_linking.receiver_collection=q('solo_manoL',L_)
    su=S.objects.get('controluce'); k=c.get('sole_mano',.20)
    if su is not None and R_ is not None and k<1:
        no=su.light_linking.receiver_collection
        if no is None: no=bpy.data.collections.new('senza_mano'); su.light_linking.receiver_collection=no
        [no.objects.link(x) for x in (R_,L_) if x is not None]
        for x in no.collection_objects: x.light_linking.link_state='EXCLUDE'
        for n_,ob,k_,tin in (('controluce_mano',R_,k,(1.,1.,1.)),('controluce_manoL',L_,c.get('sole_manoL',.34),c.get('sole_manoL_col',(1.,1.25,1.9)))):      # la mano lontana ha il sole tra le dita: meno forte e meno arancione, senno' sembrano accese da dentro
            if ob is None: continue
            s2=su.copy(); s2.data=su.data.copy(); s2.name=n_; S.collection.objects.link(s2); s2.data.energy*=k_; s2.data.color=[x*y for x,y in zip(su.data.color,tin)]; s2.light_linking.receiver_collection=q('sole_'+n_,ob)
def ciglia_angolo(via=dict(s=6.,d=2.5)):
    """all'angolo verso il naso le ciglia puntano dritte verso di noi e da lontano sembrano spunzoni: li' si tolgono. via: mm dall'angolo, occhio a sinistra e a destra nell'immagine"""
    for o in list(bpy.data.objects):
        if not o.name.startswith('ciglia') or not hasattr(o.data,'attributes') or 'radius' not in o.data.attributes: continue
        n=len(o.data.points); k=n//len(o.data.curves); v=np.empty(n*3,'f4'); o.data.attributes['position'].data.foreach_get('vector',v); v=v.reshape(-1,k,3); r=np.empty(n,'f4'); o.data.attributes['radius'].data.foreach_get('value',r); r=r.reshape(-1,k); x=v[:,0,0]; tot=0
        for m,f,q in ((x<8,np.max,via['s']),(x>=8,np.min,via['d'])):
            if not m.any(): continue
            a=v[m][np.argmax(x[m]) if f is np.max else np.argmin(x[m]),0]; t=m&(np.linalg.norm(v[:,0]-a,axis=1)<q); r[t]=0; tot+=int(t.sum())
        o.data.attributes['radius'].data.foreach_set('value',r.ravel()); o.data.update_tag(); print('ciglia tolte all\'angolo',o.name,tot,'di',len(v))
PELLE_=('pelle','peluria','ciglia','sopracciglia','lacrima','caruncola','denti','gengive','cavo','occhioL_sclera','occhioR_sclera','occhioL_iride','occhioR_iride')
def puntini(bordo=None,forza=3.2,larg=1400,alt=2100,sposta=(-1.6,-1.85),grande=(.42,.52)):
    """dove cade il riflesso della luce nei due occhi: centro e larghezza in frazioni dell'immagine (o del ritaglio)"""
    o=[]; D=math.hypot(FIG['dist'],690+FIG['quota_cam']); ca,sa=FIG['dist']/D,(690+FIG['quota_cam'])/D; b=bordo or (0,1,0,1); lx,ly=(b[1]-b[0])*larg,(b[3]-b[2])*alt      # la camera guarda un po' in giu'
    for x,y in OCCHI: v,z=y-FIG['quota_cam'],FIG['dist']-95.; p=z*ca-v*sa; px,py=larg/2+x/p*D/2050*alt+sposta[0],alt/2-(v*ca+z*sa)/p*D/2050*alt+sposta[1]; o.append(((px-b[0]*larg)/lx,(py-(1-b[3])*alt)/ly,grande[0]/lx,grande[1]/ly,forza))
    return o
def occhi_limpidi(c):
    """a figura intera l'occhio e' largo una dozzina di pixel: il cielo specchiato nella cornea copriva la pupilla con un velo grigio. Meta' del riflesso diffuso si toglie, il puntino di luce resta"""
    k=c.get('velo_cornea',.04)
    for m in bpy.data.materials:
        if m.name.split('.')[0]!='cornea' or not m.use_nodes or m.get('limpida'): continue
        nt=m.node_tree; g=[n for n in nt.nodes if n.type=='BSDF_GLASS']
        for n in g:
            r=nt.nodes.new('ShaderNodeBsdfRefraction'); r.inputs['IOR'].default_value=n.inputs['IOR'].default_value; r.inputs['Roughness'].default_value=n.inputs['Roughness'].default_value; r.inputs['Color'].default_value=(1,1,1,1); x=nt.nodes.new('ShaderNodeMixShader'); x.inputs[0].default_value=k; d=[l.to_socket for l in n.outputs[0].links]; nt.links.new(r.outputs[0],x.inputs[1]); nt.links.new(n.outputs[0],x.inputs[2]); [nt.links.new(x.outputs[0],t) for t in d]
        m['limpida']=1
def luce_figura(c,ang):
    """due luci solo per lei: un riempimento grande davanti al viso (il controluce del campo lo lasciava piu' scuro della montagna) e il sole basso da dietro che le disegna un bordo caldo su spalla, manica e fianco"""
    a=math.radians(ang); d=np.array([math.sin(a),0,math.cos(a)]); r=np.array([math.cos(a),0,-math.sin(a)]); S=bpy.context.scene
    def solo(n,f): co=bpy.data.collections.new(n); [co.objects.link(o) for o in S.objects if f(o.name.split('.')[0])]; return co
    viso=solo('solo_viso',lambda n: n in PELLE_)
    for n,p,t,dim,w,col in (('riempi_viso',d*2300-r*520+np.array([0,420,0]),(0,10,60),1100,c.get('viso_W',1.)*2.1e7,(1.,.93,.86)),('riempi_collo',d*1500+np.array([0,-780,0]),(0,-70,30),900,c.get('collo_W',1.)*5e6,(1.,.90,.80))):
        if w>0: o=area(n,tuple(p),t,dim,dim,w,col); o.visible_camera=False; o.light_linking.receiver_collection=viso
    su=S.objects.get('controluce')
    for n,k,tin,f in (('maglione',c.get('bordo_sole',3.4),(1.,.80,.56),lambda n: n.startswith(('mag','filo','cuciture','rovescio','pelo')) and n not in ('filo_jeans','fili_orlo')),('jeans',c.get('bordo_jeans',.8),(1.,.88,.72),lambda n: n.startswith(('jeans','filo_jeans','fili_orlo','stivale','suola')))):
        if su is None or k<=0: continue
        s2=su.copy(); s2.data=su.data.copy(); s2.name='controluce_'+n; S.collection.objects.link(s2); s2.data.energy=su.data.energy*k; s2.data.color=[x*y for x,y in zip(su.data.color,tin)]; e,q=math.radians(c.get('bordo_el',16)),math.radians(c.get('bordo_az',130)+ang); s2.rotation_euler=Vector((math.cos(e)*math.cos(q),math.cos(e)*math.sin(q),math.sin(e))).to_track_quat('Z','Y').to_euler(); s2.light_linking.receiver_collection=solo('solo_'+n,f)
def chioma_dietro(c):
    """dietro il collo i capelli ci sono ma non si vedono: qui c'e' solo la loro ombra, senno' il sole da dietro accende di arancione la mascella"""
    t=np.radians(np.linspace(68,292,41)); y=np.linspace(-6,-190,12); X=np.stack([np.stack([4+92*np.sin(t),np.full(len(t),h),-14-88*-np.cos(t)*1.],1) for h in y]); n=len(t); i=np.arange(n-1); F=np.concatenate([np.stack([k*n+i,k*n+i+1,(k+1)*n+i+1,(k+1)*n+i],1) for k in range(len(y)-1)]); o=mesh('ombra_chioma',X.reshape(-1,3),np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]),{},mat('ombra_chioma',Base_Color=(.01,.01,.01),Roughness=1.)); o.visible_camera=o.visible_diffuse=o.visible_glossy=o.visible_transmission=False; return o
CHIOMA=('capelli','frangia','strato','ciocche','volanti','corona','ripiena','ripiena_b','strato_b','dietro','lunghe','pelucchi','ponte','profilo','cima','lato_sx','lato_dx','fili','scappati','orlo')
OCCHI=((-22.9,31.7),(37.7,24.3))                                            # pupille viste di fronte (mm): la frangia si ferma appena sopra
def chioma_intera(LC,testa,d,c):
    """LC: lunghezze e capelli del ritratto. Sopra ci va la parte alta a ciocche vere (cima.py); quelli di prima restano sotto, spenti, e fanno da fondo scuro"""
    import lunghe as LU,cima as CI; S=bpy.context.scene; S.cycles_curves.shape='RIBBONS'; S.cycles_curves.subdivisions=3; mt=nero(c.get('nero',1.7),ruv=c.get('capello_ruv',.30),rad=.27,caso=.35); LC=LC+([LU.ponte(LC)] if c.get('ponte',1) else []); nuovi=[]; fo=vi=None
    if c.get('cima',1): LC,nuovi,fo,vi=CI.parte_alta(LC,testa,c.get('occhi_xy',OCCHI),ang=c.get('ang_cima',6.),**(c['cima'] if isinstance(c.get('cima'),dict) else {}))
    LC=LC+[LU.profilo(LC,n=c.get('n_profilo',3200),forma=fo,vista=vi)]; np_m=mat('nero_piano',Base_Color=(.0085,.0072,.0070),Roughness=.40); np_m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=c.get('spec_cima',.10)
    for k,q in enumerate(LC):
        l=LU.lucidi_lunghe(q[1],9+k,c.get('lunghe_luce',.45),c.get('lunghe_base',-.35) if q[1].shape[1]>50 else c.get('dietro_base',-2.2)) if q[0]=='lunghe' else q[4] if len(q)>4 else LU.lucidi(q[1],5,c.get('ciocche_luce',.55)); l=np.asarray(l); l=l if l.ndim==2 else np.repeat(l[:,None],q[1].shape[1],1)
        if nuovi and q[0] not in ('lunghe','profilo'): w=ss(c.get('spento_da',-30.),c.get('spento_a',45.),q[1][...,1]); l=l*(1-w)+c.get('spento',1.12)*w
        curve(q[0],q[1],q[2],np_m if q[0] in ('ripiena','ripiena_b') else mt,attrs={'tinta':q[3],'lustro':LU.lustro_punti(q[1],l,d,y=tuple(c.get('cima_y',(58.,96.))) if q[0]=='corona' else (92.,140.))})
    rl=np.random.default_rng(17)
    for q in nuovi:
        n_=len(q[1]); mi=np.repeat(np.clip(c.get('cima_minimo',1.085)+.060*(.55*rl.standard_normal(n_)+.75*LU.rumore1(np.arange(n_),24.,rl)+.75*LU.rumore1(np.arange(n_),95.,rl)),1.015,1.24),q[1].shape[1]).reshape(n_,-1)                # in cima ogni ciocca ha la sua lucentezza, senno' e' una fascia di raso
        l=LU.lustro_punti(q[1],q[4],d,y=tuple(c.get('cima_spegni',(112.,148.))),t=(.45,.92),minimo=mi).reshape(n_,-1)
        if q[0] in ('lato_sx','lato_dx'): l=LU.lustro_punti(q[1],l,d,y=(20.,-20.),t=tuple(c.get('verso_noi',(.30,.60))),minimo=1.10)
        curve(q[0],q[1],q[2],mt,attrs={'tinta':q[3],'lustro':np.asarray(l).ravel()})
    return LC+nuovi
def luci_capelli(c,chioma):
    """cielo alto dietro, cielo davanti e una finestra di luce di lato: solo per i capelli, come un controluce vero su capelli neri. Il sole pieno arriva solo ai capelli del contorno: sulla massa liscia faceva una chiazza color ottone"""
    if not c.get('luce_capelli',1.): return
    S=bpy.context.scene; q=lambda n: bpy.data.collections.get(n) or bpy.data.collections.new(n); co=q('solo_capelli'); [co.objects.link(o) for o in chioma if o.name not in co.objects]
    for n_,ps,en,dim,col in (('cielo_dietro',(-1500,1500,-1700),c.get('luce_capelli_W',.7e7),1500,(1.,.86,.70)),('cielo_davanti',(900,1900,1300),c.get('davanti_W',9.5e6),1800,(1.,.98,.95)),('lato_capelli',(-2100,c.get('lato_y',20),1500),c.get('lato_W',1.3e7),c.get('lato_dim',520),c.get('lato_col',(1.,.95,.88)))):
        o=area(n_,ps,(0,60,0),dim,dim,en*c.get('luce_capelli',1.),tuple(col)); o.light_linking.receiver_collection=co; o.visible_camera=False
    su=bpy.data.objects.get('controluce')
    if su is None: return
    no=q('senza_capelli'); gia=set(o.name for o in no.objects); [no.objects.link(o) for o in list(co.objects)+[o for o in S.objects if o.name.startswith('calotta')] if o.name not in gia]; su.light_linking.receiver_collection=no
    for q_ in no.collection_objects: q_.light_linking.link_state='EXCLUDE'
    for n_,k,f in (('controluce_capelli',c.get('sole_capelli',.25),lambda n: n not in ('scappati','orlo')),('controluce_contorno',c.get('sole_contorno',4.4),lambda n: n in ('scappati','orlo'))):
        cc=q('sole_'+n_); [cc.objects.link(o) for o in chioma if f(o.name.split('.')[0]) and o.name not in cc.objects]; s2=su.copy(); s2.data=su.data.copy(); s2.name=n_; S.collection.objects.link(s2); s2.data.energy=su.data.energy*k; s2.light_linking.receiver_collection=cc
if __name__=='__main__':
    W,H,spp,out,ang=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4],float(sys.argv[5]); cx,cy=[float(v) for v in sys.argv[6].split(',')]; alt=float(sys.argv[7]); c=dict(FIG); c.update(json.loads(sys.argv[8]) if len(sys.argv)>8 else {}); bordo=[float(x) for x in sys.argv[9].split(',')] if len(sys.argv)>9 else None
    su_=int(c.get('sup',1)); W,H=W*su_,H*su_; import maglia as MA_; MA_.FILO_['strappo']=c.get('strappo',0) or None; import lanamag as LM_; LM_.TOPPE['soglia']=c.get('toppe',1.55); LM_.ROVESCIO['k']=c.get('rovescio',.86); LM_.SALTA['f']=lambda p:(p[:,1]>-592)&((p[:,1]<-150)|(np.abs(p[:,0])>95)); S=scena(); MAG['spalla'],MAG['spalla_d']=tuple(c['spalla']),tuple(c['spalla_d']); MAG['bracci']=dict(L=tuple(c.get('braccio_l',(-7.,8.))),R=tuple(c.get('braccio_r',(-5.,-8.)))); z=np.load(c.get('viso','viso_g1.npz')); POSA.update(zip(('rollio','giro','chino'),map(float,z['posa']))); P=chiudi_labbra(z['P'].astype(float)); a=math.radians(ang); d=np.array([math.sin(a),0,math.cos(a)]); f=np.array([cx,cy,0.]); cam=np.array([cx,c['quota_cam'],0])+d*c['dist']; lu=np.array([-.55,.25,.80]); AS.CUTE['f']=1.; TC.LUCIDO.update(dict(labbra=.24,ruv=.26)); to=c.get('tono',(.86,.77,.745))
    T=testa_sola(P,cam*[.96,1,1]+[0,20,0],lu,tr={**TRUCCO,**dict(alto=.15,contorno=.45,fronte=.25,spento=.25,ombra=1.0,fumo=1.05,occhi=1.05),**c.get('trucco',{})},sop=dict(mel=1.,ross=0.,spess=.86),cig=dict(sopra=240,sotto=110,lung=1.16,spess=2.3,giu=(1.15,.95)),pelle=PELLE_F,tono=to,forza=1.8); scurisci(T,c.get('iride',(.42,.37,.36)),c.get('sclera',(.62,.58,.57))); iride_luce(T,.5); angolo_occhi(); ciglia_angolo(c.get('ciglia_via',dict(s=8.5,d=3.2))); b_=T.mp['base']; k_=b_.shape[0]/4096.; b_=b_[int(1700*k_):int(2300*k_):7,int(1200*k_):int(2900*k_):7].reshape(-1,3).astype(float); c['_pelle']=np.median(b_[b_.sum(1)>.1],0)*c.get('mani_tono',1.); print('pelle',c['_pelle'].round(3)); collo_tono(T,tuple(np.array(to)*1.15)); palpebra_ombra(T,.62); print('volto',round(time.time()-T0,1),flush=True); V,F,U,Nv=vesti(c,filo_vero=bool(c.get('filo',1))); print('vestiti',round(time.time()-T0,1),flush=True)
    if c['nc']:                                                             # gli stessi capelli del ritratto, senza la luce letta dalla foto: qui li accende il sole vero
        LC=infoltisci(LU.allunga([q for q in pickle.load(open(c['capelli_da'],'rb')) if q[0]!='fili_luce'],V,F,**c.get('lunghe',{})))
        if c.get('salva'): pickle.dump(dict(LC=LC,d=d,testa=np.asarray(T.co,float),facce=np.asarray(T.fc)[:,:3]),open(c['salva']+'.pkl','wb'))
        chioma_intera(LC,np.asarray(T.co,float),d,c)
        from corona import cute; ct=np.asarray(T.co,float); fc=np.asarray(T.fc)[:,:3]; nn=np.zeros_like(ct); qn=np.cross(ct[fc[:,1]]-ct[fc[:,0]],ct[fc[:,2]]-ct[fc[:,0]]); [np.add.at(nn,fc[:,i],qn) for i in range(3)]; nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9); k_=((ct[:,1]>112)&(ct[:,2]<78)&(np.abs(ct[:,0])<92))[fc].all(1); us_=np.unique(fc[k_]); cv_=ct+nn*(5.4+3.0*ss(114,140,ct[:,1]))[:,None]; cv_[us_]=LU.calotta_piena(cv_[us_],c.get('margine_cima',4.5)); mesh('calotta',cv_,fc[k_],{},mat('calotta',Base_Color=(.006,.0055,.0055),Roughness=.75,Specular_IOR_Level=c.get('spec_calotta',0.)))
        kf=((ct[:,1]>110)&(ct[:,2]>=66)&(np.abs(ct[:,0])<80))[fc].all(1); mesh('calotta_fronte',ct+nn*1.4,fc[kf],{},bpy.data.materials['calotta']) if c.get('calotta_fronte',1) and kf.any() else None; print('attaccatura scura: facce',int(kf.sum()))
        if c.get('chioma_dietro',1): chioma_dietro(c)
        print('capelli',round(time.time()-T0,1),flush=True)
    piedi=[]
    r=np.array([math.cos(a),0,-math.sin(a)])
    for s_ in c['_suole']: p=s_.mean(0)*[1,0,1]; piedi.append((p@r/1000,-(p@d)/1000))
    CG.suole([np.stack([(s_*[1,0,1])@r/1000,-((s_*[1,0,1])@d)/1000],-1) for s_ in c['_suole']])
    if c['grano']:
        CG.terra(ang,piedi); CG.paglia(ang,piedi); CG.sassi(ang,piedi); n_=np.random.default_rng(3)
        def libero(x,y): r=np.abs(x-CG.centro(y)); b=.38+.09*np.sin(y*2.7)+.05*np.sin(y*7.1+1); return (r<b)|((np.abs(x)<.30)&(y<.25)&(y>-4))
        CG.grano(ang,piedi,libero,densita=c['densita'],corpo=c['_corpo'],mani=c['_mani'],mano=c['_mano'] if c.get('sfiora',0) else None,libera=(cam,d,r,[c['_manoL'],c['_manoR']]))
    print('scena',round(time.time()-T0,1),flush=True); luce_occhi(T,cam,dist=2600.,diam=c.get('occhi_diam',620.),rad=c.get('occhi_rad',60.),lato=c.get('occhi_lato',-1.3),su=c.get('occhi_su',1.15),chi=('cornea',)); p=luce(c,ang); camera(cam,f,alt,(W,H),fstop=c['fstop'],fuoco=(0,-300,40)); 
    S.cycles.filter_width=c.get('filtro',1.2)
    luci_capelli(c,[o for o in S.objects if o.name.split('.')[0] in CHIOMA])
    luce_mani(c,ang); luce_figura(c,ang); occhi_limpidi(c)
    if c.get('salva'):
        for m_ in bpy.data.materials: m_.use_fake_user=True
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(c['salva']+'.blend'),copy=True,compress=False); json.dump(dict(wb=np.asarray(c.get('wb',p['wb']),float).tolist(),c={k:v for k,v in c.items() if k[0]!='_' and isinstance(v,(int,float,str))}),open(c['salva']+'.json','w')); print('scena salvata',round(time.time()-T0,1)); raise SystemExit
    if c.get('elenco'): print('OGGETTI',sorted({o.name.split('.')[0] for o in S.objects}))
    if c.get('passate'): scatta_passate(S,out,spp,int(c['passate']),bordo,int(c.get('primo',0))); sviluppa_passate(out,dict(wb=c.get('wb',p['wb'])),c['esp'],c.get('rimetti',.15),riduci=su_,capelli_=c.get('capelli_',.15),nitido=c.get('nitido',.30),quota=c.get('quota',.014),puntino=puntini(bordo,c.get('puntino',2.8)) if abs(W/H-2/3)<.01 and alt==2050. and c.get('puntino',2.8) else None,capelli_neutri=c.get('neutri',(.5,(1.03,1.,.96),25,None if bordo else .345)))
    else: x=scatta(S,out,spp,bordo); sviluppo(x,out,p,c['esp'])
    print('tot',round(time.time()-T0,1))
