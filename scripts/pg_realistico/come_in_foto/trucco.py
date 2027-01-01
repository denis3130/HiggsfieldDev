# Sopracciglia e ciglia curate da me (al posto di quelle di ricette): spazio canonico in cm, peli in mm
from pg4 import *
from scipy.interpolate import PchipInterpolator as PI
def _st(v,a,b): t=np.clip((v-a)/(b-a),0,1); return t*t*(3-2*t)
FORMA=dict(x=[1.15,2.2,3.3,4.45,5.55],y=[5.26,5.44,5.59,5.52,5.06],h=[.43,.46,.41,.27,.07])     # linea di mezzo e mezza altezza (cm): folte, quasi dritte, arco morbido verso l'esterno
def sopracciglia(T,mp,ax,numero=620,seme=5,forma=FORMA,spess=1.,mel=.88,ross=.30):
    r=np.random.default_rng(seme); cx,cy,hw=[np.array(forma[k]) for k in 'xyh']; fy,fh,dy=PI(cx,cy),PI(cx,hw),PI(cx,cy).derivative(); pos=mp['posizioni']
    def dens(q): a_=np.abs(q[:,0]); ok=(a_>cx[0]-.12)&(a_<cx[-1])&(q[:,2]>5); c=np.clip(a_,cx[0],cx[-1]); v=(q[:,1]-fy(c))/np.maximum(fh(c),.03); t=(c-cx[0])/(cx[-1]-cx[0]); return np.where(ok,np.clip(1.12-np.abs(v)**1.7,0,1)*(.24+.76*_st(t,.0,.26))*(1-.25*_st(t,.85,1.)),0),v,t
    P,N,uv,_=RI._campiona_superficie(T.ob,int(numero*14),r,peso_tri=lambda uv:(dens(RI._leggi_mappa(pos,uv))[0]>0).astype(float)+1e-9); q=RI._leggi_mappa(pos,uv); d,v,t=dens(q); k=r.random(len(d))<d; P,N,q,v,t=P[k],N[k],q[k],v[k],t[k]; sg=np.sign(q[:,0]); ii=np.concatenate([np.flatnonzero(sg==s_)[:int(numero*1.35)] for s_ in (-1,1)]); P,N,q,v,t,sg=P[ii],N[ii],q[ii],v[ii],t[ii],sg[ii]; n=len(P); fini=r.random(n)<.28
    pend=np.degrees(np.arctan(dy(np.clip(np.abs(q[:,0]),cx[0],cx[-1])))); a=70+(26-70)*_st(t,.02,.26); a=a*(1-_st(t,.30,.75))+(pend-1)*_st(t,.30,.75); a-=np.clip(v,-1,1)*(20+8*_st(t,.3,.7))*_st(t,.08,.32); a=np.radians(a+r.normal(0,9,n))
    L=(5.6+2.8*_st(t,.05,.4)-3.7*_st(t,.66,1.))*np.exp(r.normal(0,.18,n))*np.where(fini,.7,1); D=RI._gira(T.ob,ax(np.stack([sg*np.cos(a),np.sin(a),0*a],-1))); C=RI._pelo(P,N,D,L,r.normal(14,4,n).clip(6,26),.88,8)
    e=RI._gira(T.ob,ax(np.stack([sg,-.15+0*sg,0*sg],-1))); e-=(e*N).sum(1,keepdims=True)*N; w=np.linspace(0,1,8)[None,:,None]**2; C=C+e[:,None]*w*(L*(.10+.28*(1-_st(t,.05,.35)))*np.exp(r.normal(0,.4,n)))[:,None,None]
    Rr=(.036*spess*np.where(fini,.55,1)*np.exp(r.normal(0,.15,n)))[:,None]*np.array([.8,1.,1.,.95,.85,.68,.45,.16]); return RI.curve_peli('sopracciglia',C,Rr,RI.materiale_peli('sopracciglia',mel,ross,.30,.35,.35) if mel<.99 else scure())
def scure():
    """sopracciglia quasi nere: il pelo di melanina lascia passare il rosso della pelle illuminata, questo no"""
    m=bpy.data.materials.new('sopracciglia_scure'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.0125,.0100,.0095,1); b.inputs['Roughness'].default_value=.55; b.inputs['Specular IOR Level'].default_value=.30; return m
def ciglia(T,mp,ax,sopra=170,sotto=70,lung=1.12,spess=1.45,seme=9,giu=(1.,1.)): return _ciglia(T,mp,ax,sopra,sotto,lung,spess,seme,giu)
def mascara():
    m=bpy.data.materials.new('mascara'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.0055,.0050,.0055,1); b.inputs['Roughness'].default_value=.42; b.inputs['Specular IOR Level'].default_value=.38; return m
def _ciglia(T,mp,ax,sopra,sotto,lung,spess,seme,giu=(1.,1.)):
    o=RI.ciglia_ict(T.ob,mp,VT,FV[:9230],FT_[:9230],1.,sopra=sopra,sotto=sotto,lunghezza=lung,seme=seme,asse=ax,materiale=mascara()); a=o.data.attributes['radius']; r=np.empty(len(a.data),'f4'); a.data.foreach_get('value',r); r=r.reshape(-1,11)*spess; di=np.arange(len(r))%(sopra+sotto)>=sopra; r[di]*=giu[1]; a.data.foreach_set('value',r.ravel())            # giu = quanto allungare e ingrossare quelle di sotto
    p=o.data.attributes['position']; v=np.empty(len(p.data)*3,'f4'); p.data.foreach_get('vector',v); v=v.reshape(-1,11,3); v=ciuffi(v,sopra,sotto,seme); an=B(T.P[LM[[39,42]]]); d=np.linalg.norm(v[:,None,0]-an[None],axis=2).min(1); f=(.38+.62*ss(2.,11.,d))*np.where(di,giu[0],1.); v=v[:,:1]+(v-v[:,:1])*f[:,None,None]; p.data.foreach_set('vector',v.astype('f4').ravel()); return o            # verso l'angolo interno le ciglia si accorciano
def ciuffi(v,sopra,sotto,seme,quanti=(16,10),forza=(.62,.86)):
    """il mascara unisce le ciglia a ciuffetti: le punte di ogni gruppo si toccano, tra un gruppo e l'altro si vede la pelle (sotto di piu' che sopra)"""
    rg=np.random.default_rng(seme+77); i=0; v=v.copy(); w=(np.linspace(0,1,v.shape[1])**1.25)[None,:,None]
    while i<len(v):
        for n,q,f in ((sopra,quanti[0],forza[0]),(sotto,quanti[1],forza[1])):
            a=v[i:i+n]; x=a[:,0,0]; c=np.linspace(x.min(),x.max(),q)+rg.normal(0,.16*np.ptp(x)/q,q); k=np.abs(x[:,None]-c[None]).argmin(1); l=np.linalg.norm(a[:,-1]-a[:,0],axis=1)
            for j in range(q):
                m=np.flatnonzero(k==j)
                if len(m)<2: continue
                r0=a[m,0].mean(0); d=(a[m,-1]-a[m,0]); u=d[l[m]>=np.median(l[m])].mean(0)*rg.uniform(.85,1.18); t=r0+u; fo=f*np.where(rg.random(len(m))<.14,.25,1.)*rg.uniform(.85,1.,len(m)); a[m]=a[m]+(t-a[m,-1])[:,None]*w*fo[:,None,None]+((r0-a[m,0])[:,None]*(.30*fo)[:,None,None])*(1-w)
            v[i:i+n]=a; i+=n
    return v
def _g(P,c,s): x,y,z=np.moveaxis(P,-1,0); return np.exp(-.5*(((np.abs(x)-c[0])/s[0])**2+((y-c[1])/s[1])**2+((z-c[2])/s[2])**2))
def trucco_mappe(mp,occhi=1.,labbra=.22,guance=.8,luce=1.,bordo=1.2,ombra=.45,angoli=.75,riga=.62,fumo=0.,sotto_=0.,occhiaie=0.,lucido_t=.07,coat_t=.10,contorno=0.,opaco=0.,fronte=0.,alto=0.,naso_l=0.,cavo=0.,mento=0.,labbro_su=0.,angolo_giu=0.,spento=0.,labbro_giu=0.):
    """trucco leggero da giorno sulle mappe (copia): riga delle ciglia, ombra morbida sulla palpebra, guance rosate, labbra piu' piene di colore, zigomi un po' piu' lucidi"""
    m={k:np.array(v,copy=True) for k,v in mp.items()}; P=m['posizioni']; n=P.shape[0]; ris=m['base'].shape[0]; from scipy.ndimage import zoom
    su=lambda a: zoom(a,(ris/n,)*2+(1,)*(a.ndim-2),order=1,grid_mode=True,mode='nearest') if ris!=n else a
    Lm=N0[LM]/10; W=np.zeros((n,n),'f4'); W2=np.zeros((n,n),'f4'); W3=np.zeros((n,n),'f4')
    for so,gi in (((36,37,38,39),(39,40,41,36)),((42,43,44,45),(45,46,47,42))):
        for arco,peso in ((so,1.),(gi,.55)):
            uv=RI._contorno(FV[:9230],FT_[:9230],VT,arco); ij=np.c_[uv[:,1]*n-.5,uv[:,0]*n-.5]; lo=np.maximum(ij.min(0).astype(int)-60,0); hi=np.minimum(ij.max(0).astype(int)+60,n); Y,X=np.mgrid[lo[0]:hi[0],lo[1]:hi[1]]; d,k=cKDTree(ij).query(np.c_[Y.ravel(),X.ravel()]); d=d.reshape(Y.shape)*308./n; t=(k/(len(ij)-1)).reshape(Y.shape); est=np.abs(Lm[[arco[0],arco[-1]],0]); t=t if est[1]>est[0] else 1-t; w=peso*np.exp(-.5*(d/(riga if peso==1. else .62))**2)*(.35+.65*ss(.0,.45,t)); s=(slice(lo[0],hi[0]),slice(lo[1],hi[1])); W[s]=np.maximum(W[s],w)
            al=P[s][...,1]*10.
            if peso==1.: W2[s]=np.maximum(W2[s],np.exp(-(d/6.2)**1.5)*(.52+.48*ss(.15,.75,t))*(.35+.65*ss(.0,.22,t))); W[s]=np.maximum(W[s],np.exp(-.5*(d/(1.25+.75*ss(.55,1.,t)))**4)*ss(.02,.28,t)*(fumo>0))
            else: W3[s]=np.maximum(W3[s],np.exp(-(d/2.3)**1.4)*(.30+.70*ss(.25,.80,t)))
    omb=np.clip(.85*_g(P,(3.35,4.35,9.1),(1.15,.36,2.))+.75*_g(P,(4.45,4.0,8.4),(.55,.45,2.)),0,1)*ombra; b=m['base'].astype('f4'); L=m['lab'][...,0].astype('f4')
    k=su((1-angoli*np.exp(-.5*(((np.abs(P[...,0])-2.55)/.22)**2+((P[...,1]+3.50)/.26)**2))).astype('f4')); w=(L*(1-k))[...,None]; b=b*(1-w)+w*b*np.array([1.05,1.25,1.22],'f4'); L=L*k; m['lab'][...,0]=L      # il colore delle labbra si spegne negli angoli
    if bordo: k=bordo*ris/308.; j=np.argwhere(L>.02); a0,a1=np.maximum(j.min(0)-60,0),j.max(0)+60; q=(slice(a0[0],a1[0]),slice(a0[1],a1[1])); l=L[q]; Ls=G(l,k); w=np.clip(4*Ls*(1-Ls),0,1)[...,None]; b[q]=b[q]*(1-w)+G(b[q],(k,k,0))*w; L=L.copy(); L[q]=Ls; m['lab'][...,0]=L      # contorno delle labbra sfumato (mm)
    b*=1-su(omb)[...,None]*np.array([.36,.35,.32],'f4'); b*=1-su(W)[...,None]*np.minimum(np.array([.72,.78,.80],'f4')*occhi,.95)
    if fumo: b*=1-np.clip(su(W2)*fumo,0,1)[...,None]*np.array([.69,.70,.71],'f4')
    if sotto_: b*=1-np.clip(su(W3)*sotto_,0,1)[...,None]*np.array([.55,.56,.60],'f4')
    if occhiaie: oc=np.clip(_g(P,(2.75,2.62,9.4),(.95,.38,2.))+.6*_g(P,(2.05,3.0,9.4),(.40,.55,2.)),0,1)*occhiaie; b*=1-su(oc)[...,None]*np.array([.17,.25,.21],'f4')
    if contorno: co=np.clip(_g(P,(5.2,-1.6,7.6),(1.1,1.5,2.4))+.8*_g(P,(1.55,.3,10.9),(.35,1.6,2.))+.7*_g(P,(1.95,-1.9,10.6),(.45,.75,2.)),0,1)*contorno; b*=1-su(co)[...,None]*np.array([.13,.20,.21],'f4')
    if fronte: fr=ss(6.3,9.6,P[...,1])*ss(4.,7.,P[...,2])*fronte; b*=1-su(fr.astype('f4'))[...,None]*np.array([.80,.70,.58],'f4'); fr=ss(5.7,6.6,P[...,1])*ss(4.,7.,P[...,2])*fronte; b*=1+su(fr.astype('f4'))[...,None]*np.array([.18,.80,1.62],'f4')      # sotto la frangia la fronte si scurisce verso l'attaccatura
    X,Y,Z_=np.moveaxis(P,-1,0); dav=ss(4.,7.,Z_)
    if spento: k=np.clip(1.15*W3+.9*_g(P,(2.75,2.62,9.4),(1.05,.45,2.)),0,1)*spento; w=su(k.astype('f4'))[...,None]; g_=b@np.array([.35,.45,.20],'f4'); b=b*(1-w)+w*(g_[...,None]*np.array([1.27,.94,.76],'f4'))          # la pelle tra le ciglia di sotto e' meno rossa
    if alto:                                                                # ombra della frangia sulla parte alta del viso: massima alla radice del naso e sotto gli occhi, finisce a meta' guancia (diaframmi)
        o=ss(-1.7,1.7,Y)*(1-.70*ss(3.9,4.9,Y))*dav*(1-.52*np.exp(-.5*(X/.62)**2)*ss(2.7,1.7,Y)); o=(o*(.89-.19*np.tanh(X/.8))+.95*np.exp(-.5*(((X+5.1)/1.0)**2+((Y-1.5)/1.4)**2))*dav)*alto+.26*np.exp(-.5*(((X)/1.7)**4+((Y+2.35)/.52)**2))*dav; o=su(o.astype('f4')); b*=np.exp2(-o)[...,None]*(1+o[...,None]*np.array([0.,.13,.17],'f4'))
    if cavo:                                                                # narici scure e ombra nella piega delle ali del naso (cavita.py)
        A=np.load(f'{QUI}/cavita.npz')['a']; q=P.reshape(-1,3)*10.; d,i=cKDTree(N0[:9409]).query(q,k=3); w=1/(d+.05); a=((A[i]*w).sum(1)/w.sum(1)).reshape(X.shape); z=np.exp(-.5*((X/1.45)**4+((Y+.25)/.75)**4))*ss(9.2,10.2,Z_); den=ss(1.25,1.0,np.abs(X)); k=np.clip(ss(.36,.05,a)*z*(.50+.48*den),0,1)*cavo; b*=1-su(k.astype('f4'))[...,None]*np.array([.90,.96,.97],'f4'); m['cavo']=su(k.astype('f4'))
    if labbro_su: k=ss(-3.42,-3.22,Y)*labbro_su; b*=1+(L*su(k.astype('f4')))[...,None]          # il labbro di sopra un po' piu' chiaro
    if labbro_giu: k=ss(-3.30,-3.55,Y)*labbro_giu; b*=1-(L*su(k.astype('f4')))[...,None]*np.array([.08,.33,.33],'f4')          # quello di sotto piu' pieno di colore
    if angolo_giu: k=su((np.exp(-.5*(((np.abs(X)-2.12)/.30)**2+((Y+3.93)/.17)**2))*angolo_giu).astype('f4')); b=b+(L*k)[...,None]*b*np.array([.02,.38,.32],'f4'); L=L*(1-k); m['lab'][...,0]=L          # verso gli angoli il labbro di sotto si assottiglia
    if mento: k=su((np.exp(-.5*((X/1.5)**4+((Y+5.35)/.95)**4))*mento).astype('f4')); m['lab'][...,2]=m['lab'][...,2]*(1-k*(1-L))          # niente solchi delle labbra sul mento
    gu=np.clip(1.1*_g(P,(4.3,.75,9.3),(1.5,.95,3.)),0,1)*guance; b*=1-su(gu)[...,None]*np.array([.0,.13,.115],'f4'); b*=1-(L*labbra)[...,None]*np.array([.03,.22,.24],'f4'); m['base']=np.clip(b,0,1)
    zi=np.clip(_g(P,(4.4,1.9,8.9),(1.2,.55,3.))+.8*_g(P,(0,2.2,11.6),(.35,1.6,3.))+.9*_g(P,(0,.25,12.9),(.75,.65,2.))+.6*_g(P,(0,-3.05,11.9),(.6,.18,2.))+.5*_g(P,(0,-6.6,11.3),(1.0,.6,2.))+(.45 if not fronte else 0.)*_g(P,(0,7.2,11.2),(2.6,1.2,3.)),0,1)*luce; p=m['par'].astype('f4'); p[...,0]-=lucido_t*su(zi)*(1-L); p[...,2]=np.clip(p[...,2]+coat_t*su(zi)*(1-L),0,1); 
    if opaco: so=su(np.clip(_g(P,(3.1,2.45,9.4),(1.5,.55,2.))+.7*_g(P,(3.2,4.4,9.2),(1.5,.6,2.)),0,1))*opaco; p[...,0]=np.clip(p[...,0]+.20*so,0,.95); p[...,2]=p[...,2]*(1-.9*so); p[...,1]=p[...,1]*(1-.45*so)      # attorno agli occhi il trucco e' opaco: niente riga bianca sotto l'occhio
    if opaco: so=np.exp(-.5*(((X+5.05)/1.15)**2+((Y-1.45)/1.55)**2))*dav*opaco; so=su(so.astype('f4')); p[...,0]=np.clip(p[...,0]+.25*so,0,.95); p[...,1]*=1-.65*so; p[...,2]*=1-.97*so; m['base']=np.clip(m['base']*(1-so[...,None]*np.array([0.,.03,.12],'f4')),0,1)          # lo zigomo accanto ai capelli e' in ombra: niente velo grigio della finestra
    if fronte: so=su((ss(5.6,6.6,P[...,1])*ss(4.,7.,P[...,2])).astype('f4')); p[...,0]=np.clip(p[...,0]+.25*so,0,.95); p[...,1]*=1-.75*so; p[...,2]*=1-.95*so        # niente riflesso della finestra sulla fronte: davanti ci sono i capelli
    if naso_l:                                                              # velo lucido sul dorso e sulla punta del naso, sull'arco di Cupido e sul mento: li' il riflesso della finestra e' piccolo e netto
        k=np.clip(1.*_g(P,(0,.9,12.2),(.30,1.35,2.))+1.15*_g(P,(0,-.45,12.9),(.62,.42,2.))+.55*_g(P,(0,-2.72,11.9),(.45,.16,2.))+.12*_g(P,(0,-6.4,11.3),(.8,.5,2.)),0,1)*naso_l; k=su(k.astype('f4'))*(1-L); p[...,2]=np.clip(p[...,2]+.36*k,0,1); p[...,0]=np.clip(p[...,0]-.07*k,.2,1)
    if 'cavo' in m: k=m.pop('cavo'); p[...,1]*=1-.9*k; p[...,2]*=1-.95*k
    m['par']=p; return m
LUCIDO=dict(labbra=.62,ruv=.15)
VELO=dict(ruv=.30)
def materiale_volto(immagini,forza=1.,lucido=None,ruv=None):
    """come RI.materiale_volto_ict, con labbra piu' lucide (balsamo)"""
    lucido=LUCIDO['labbra'] if lucido is None else lucido; ruv=LUCIDO['ruv'] if ruv is None else ruv; m,nt,out=RI._materiale('volto'); um=nt.nodes.new('ShaderNodeUVMap'); um.uv_map='UVMap'
    def tex(k):
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=immagini[k]; t.interpolation='Cubic' if k=='base' else 'Linear'; t.extension='EXTEND'; nt.links.new(um.outputs[0],t.inputs[0])
        if k=='base': return t.outputs[0]
        s=nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs[0],s.inputs[0]); return s.outputs
    c,par,zo,la=tex('base'),tex('par'),tex('zone'),tex('lab'); f=RI._m(nt,'MULTIPLY',la[2],1.5*forza); uv=('UVMap',RI.ICT_MM_UV)
    a=RI._chiusura(nt,1.,c,par[0],par[1],par[2],VELO['ruv'],RI.RAGGIO_PELLE,1.,f,{'guancia':None,'naso':zo[0],'fronte':zo[1],'mento':zo[2]},24.,1024,uv,0.,'RANDOM_WALK',True,False); b=RI._chiusura_labbra(nt,1.,colore=c,umido=la[1],secondari=True,uv=uv,tile=24.,n=1024,coat=lucido,coat_rug=ruv,rugosita=.38); mx=nt.nodes.new('ShaderNodeMixShader')
    for i,s in enumerate((la[0],a,b)): nt.links.new(s,mx.inputs[i])
    nt.links.new(mx.outputs[0],out); return m

def luce_occhi(T,cam,occhi=(0,36,95),dist=1300.,diam=330.,rad=17.,lato=-1.,su=.42,chi=('cornea','iride','pupilla')):
    """riflesso da fotografo negli occhi: un disco che illumina SOLO i due occhi (light linking), dalla parte del pannello"""
    c=np.array(occhi,float); d=norm(np.array(cam,float)-c); x=norm(np.cross([0,1.,0],d)); p=c+dist*norm(d+x*lato*.38+np.array([0,su,0])); L=bpy.data.lights.new('riflesso','AREA'); L.shape='DISK'; L.size=diam; L.energy=rad*math.pi*math.pi*(diam/2)**2; L.color=(1.,.90,.78); o=link(bpy.data.objects.new('riflesso',L)); o.location=Vector(B(p)); o.rotation_euler=(Vector(B(c))-o.location).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False
    k=bpy.data.collections.new('solo_occhi'); [k.objects.link(q) for e in T.eyes for n_,q in e.items() if n_ in chi]; o.light_linking.receiver_collection=k; return o
