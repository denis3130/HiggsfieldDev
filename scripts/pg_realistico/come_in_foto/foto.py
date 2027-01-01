# Ritratto come nella foto: stanza chiara, sole dalla finestra, capelli neri lisci con la frangia, trucco scuro. foto.py W H spp out '{json}' [bordo]
import sys,json; from figura import POSA
from assieme import *; import assieme as AS, frangia as FR, frangetta as FT
FOTO=dict(viso='viso_g1.npz',ang=-2.,su=11.5,dist=800.,cx=23.4,cy=-123.5,alt=546.,rollio=-2.8,fstop=12.,giro=16.,spalla=(16.,30.,0.),spalla_d=(-3.,16.,0.),nc=60000,nf=9500,col=(.44,.35,.265),esp=.35,finestra=.66,davanti=.92,sole=.45,ambiente=1.,wb=6000,nero=.93,sat=1.08,np_=16)
TRUCCO=dict(occhi=1.18,ombra=1.25,labbra=1.35,guance=.55,angoli=.70,riga=1.0,fumo=1.25,sotto_=.95,occhiaie=0.,contorno=.80,lucido_t=.05,coat_t=.05,opaco=.8,fronte=.55,alto=.80,naso_l=1.,cavo=1.,mento=.8,labbro_su=.05,labbro_giu=.8,angolo_giu=.75,spento=.55)
PELLE_F=dict(lentiggini=170,forza_lent=.9,chiazze=.80,nei=0)
TONO=(.83,.588,.528)
def verso(ang,v):
    """assi della camera (x destra, y su, z verso la camera) -> assi del personaggio"""
    a=math.radians(ang); x,y,z=v; return np.array([x*math.cos(a)+z*math.sin(a),y,-x*math.sin(a)+z*math.cos(a)])
def lampada_finestra(nome,pos,to,W_,col,riquadri,D,sfuma=5.):
    """sole che entra da una finestra: faretto lontano con la sagoma dei vetri. riquadri = [(u0,u1,v0,v1)] in mm sul piano a distanza D"""
    L=bpy.data.lights.new(nome,'SPOT'); L.energy=W_; L.color=col; L.spot_size=math.radians(40); L.spot_blend=0; L.shadow_soft_size=11.; o=link(bpy.data.objects.new(nome,L)); o.location=Vector(B(pos)); o.rotation_euler=(Vector(B(to))-o.location).to_track_quat('-Z','Y').to_euler()
    L.use_nodes=True; nt=L.node_tree; e=[n for n in nt.nodes if n.type=='EMISSION'][0]; tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Normal'],sp.inputs[0]); z=ma(nt,'ABSOLUTE',sp.outputs[2]); u=ma(nt,'MULTIPLY',ma(nt,'DIVIDE',sp.outputs[0],z),D); v=ma(nt,'MULTIPLY',ma(nt,'DIVIDE',sp.outputs[1],z),D); tot=None
    def gr(x,a,b): m=nt.nodes.new('ShaderNodeMapRange'); m.interpolation_type='SMOOTHSTEP'; m.inputs[1].default_value=a; m.inputs[2].default_value=b; nt.links.new(x,m.inputs[0]); return m.outputs[0]
    for u0,u1,v0,v1 in riquadri:
        q=ma(nt,'MULTIPLY',ma(nt,'MULTIPLY',gr(u,u0,u0+sfuma),gr(u,u1,u1-sfuma)),ma(nt,'MULTIPLY',gr(v,v0,v0+sfuma),gr(v,v1,v1-sfuma))); tot=q if tot is None else ma(nt,'ADD',tot,q)
    nt.links.new(tot,e.inputs['Strength']); return o
def assi_lampada(pos,to): q=(Vector(B(to))-Vector(B(pos))).to_track_quat('-Z','Y'); return [np.array(q@Vector(v)) for v in ((1,0,0),(0,1,0),(0,0,1))]
def lampada_immagine(nome,pos,to,W_,col,I,D,mez=(330.,430.)):
    """come lampada_finestra ma la sagoma e' un'immagine"""
    o=lampada_finestra(nome,pos,to,W_,col,[(-1,1,-1,1)],D); nt=o.data.node_tree; e=[n for n in nt.nodes if n.type=='EMISSION'][0]; tc=[n for n in nt.nodes if n.type=='TEX_COORD'][0]; sp=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Normal'],sp.inputs[0]); z=ma(nt,'ABSOLUTE',sp.outputs[2]); u=ma(nt,'ADD',ma(nt,'MULTIPLY',ma(nt,'DIVIDE',sp.outputs[0],z),D/(2*mez[0])),.5); v=ma(nt,'ADD',ma(nt,'MULTIPLY',ma(nt,'DIVIDE',sp.outputs[1],z),D/(2*mez[1])),.5)
    h,w=I.shape; im=bpy.data.images.new(nome,w,h,float_buffer=True); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(np.stack([I,I,I,np.ones_like(I)],-1).astype('f4').ravel()); t=nt.nodes.new('ShaderNodeTexImage'); t.image=im; t.extension='CLIP'; cb=nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(u,cb.inputs[0]); nt.links.new(v,cb.inputs[1]); nt.links.new(cb.outputs[0],t.inputs[0]); nt.links.new(t.outputs[0],e.inputs['Strength']); return o
SOLE_C=dict(d=(-.62,.24,.80),t=(-20.,-20.,70.),D=5200.)
def sole_capelli(c):
    """posizione e bersaglio del sole che tocca solo i capelli"""
    t=np.array(SOLE_C['t']); return t+norm(verso(c['ang'],SOLE_C['d']))*SOLE_C['D'],t
def luminoso(nome,col,forza):
    m=bpy.data.materials.new(nome); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); e=nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(*col,1); e.inputs[1].default_value=forza; o=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0],o.inputs[0]); return m
def stanza(c,occhi=(0,36,95)):
    """parete chiara sfocata, mobile di legno con vetro a sinistra, finestra davanti a sinistra, sole a riquadri su spalla e petto. Tutto gira con la camera"""
    ang=c['ang']; G_=lambda v: verso(ang,v); e=np.array(occhi,float)
    # fondo: una sola lastra luminosa con la stanza gia' sfocata (parete chiara, mobile di legno con vetro), dipinta nelle posizioni della foto
    k=(c['dist']+1900.)/c['dist']; h_=c['alt']*k*1.35; w_=h_*1.05; n_=700; y,x=np.mgrid[0:n_,0:n_]/(n_-1.); px=645+(x-.5)*w_/(c['alt']*k)*1995; py=997-(.5-y)*h_/(c['alt']*k)*1995; sf=lambda a,b,v: ss(a,b,v)[...,None]
    I=np.array([.945,.915,.805])+(np.array([1.01,1.005,.905])-np.array([.945,.915,.805]))*sf(500,1100,px); I=I*(1-.16*ss(200,1500,py)[...,None]*sf(700,200,px)); I=I*(1+.05*np.sin(px/330.+1)*np.sin(py/410.))[...,None]*np.array([1.13,1.145,1.06])
    def riquadro(x0,x1,y0,y1,col,s_): nonlocal I; m=(ss(x0-s_,x0+s_,px)*ss(x1+s_,x1-s_,px)*ss(y0-s_,y0+s_,py)*ss(y1+s_,y1-s_,py))[...,None]; I=I*(1-m)+np.array(col)*m
    riquadro(-900,196,560,960,(.475,.262,.082),30); riquadro(-900,150,960,1480,(.42,.236,.078),34); riquadro(66,186,668,940,(.150,.137,.118),26); riquadro(-300,150,1430,2300,(.33,.30,.25),34); riquadro(980,1420,1640,2300,(.52,.50,.45),40)
    im=bpy.data.images.new('fondo',n_,n_,float_buffer=True); im.colorspace_settings.name='Linear Rec.709'; im.pixels.foreach_set(np.concatenate([I[::-1],np.ones((n_,n_,1))],-1).astype('f4').ravel()); m=luminoso('fondo',(1,1,1),c.get('parete',1.)); nt=m.node_tree; t=nt.nodes.new('ShaderNodeTexImage'); t.image=im; t.interpolation='Cubic'; nt.links.new(t.outputs[0],[n for n in nt.nodes if n.type=='EMISSION'][0].inputs[0])
    ru,ro=math.radians(c['su']),math.radians(c['rollio']); f=np.array(verso(ang,(c['cx'],0,60.)))+[0,c['cy'],0]; av=verso(ang,(0,-math.sin(ru),-math.cos(ru))); de=verso(ang,(1,0,0)); al=np.cross(de,av); d1,a1=de*math.cos(ro)+al*math.sin(ro)*c.get('segno',-1),al*math.cos(ro)-de*math.sin(ro)*c.get('segno',-1); ce=f+av*1900; P=np.array([ce+d1*u*w_/2+a1*v*h_/2 for u,v in ((-1,-1),(1,-1),(1,1),(-1,1))]); o=mesh('fondo',P,np.array([[0,1,2,3]]),{},m,uv=np.array([[[0,0],[1,0],[1,1],[0,1]]],float),liscio=False); o.visible_diffuse=o.visible_glossy=o.visible_shadow=o.visible_transmission=False
    w=bpy.data.worlds.new('stanza'); bpy.context.scene.world=w; w.use_nodes=True; nt=w.node_tree; nt.nodes.clear(); n=nt.nodes.new; tc=n('ShaderNodeTexCoord'); sp=n('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'],sp.inputs[0]); r=n('ShaderNodeValToRGB'); q=r.color_ramp.elements; q[0].position=.25; q[0].color=(.34,.30,.255,1); q[1].position=.80; q[1].color=(.80,.81,.80,1); nt.links.new(ma(nt,'ADD',ma(nt,'MULTIPLY',sp.outputs[2],.5),.5),r.inputs[0]); b=n('ShaderNodeBackground'); lp=n('ShaderNodeLightPath'); nt.links.new(ma(nt,'MULTIPLY',ma(nt,'SUBTRACT',1.,ma(nt,'MULTIPLY',lp.outputs['Is Glossy Ray'],1.-c.get('ambiente_riflesso',1.))),.46*c['ambiente']),b.inputs[1]); nt.links.new(r.outputs[0],b.inputs[0]); o=n('ShaderNodeOutputWorld'); nt.links.new(b.outputs[0],o.inputs[0])
    def luce(nome,p,to,sx,sy,W_,col,lucido=True,diffuso=True): o=area(nome,e+G_(p),e+G_(to),sx,sy,W_,col); o.visible_camera=False; o.visible_glossy=lucido; o.visible_diffuse=diffuso; return o
    luce('finestra',(-720,150,1380),(0,-70,-30),800,1700,2.7e7*c['finestra'],(1.,.985,.96),lucido=False); luce('davanti',(420,120,1500),(0,-20,0),900,1200,1.15e7*c.get('davanti',1.),(1.,.97,.93),lucido=False)
    luce('vetro',(-560,300,1250),(0,-20,0),230,420,c.get('vetro',1.)*3.4e7,(1.,.985,.95),diffuso=False); luce('vetro2',(-250,300,1390),(0,-20,0),190,420,c.get('vetro',1.)*2.4e7,(1.,.985,.95),diffuso=False); luce('vetro_pelle',(-640,240,1330),(0,-20,0),900,1500,c.get('lucido_pelle',.5)*3.6e7,(1.,.985,.95),diffuso=False); luce('lato',(-1420,230,330),(-60,0,0),420,560,3.0e7*c.get('lato',1.),(.93,.94,1.)); luce('alto',(-200,1250,700),(0,60,0),1500,1300,1.5e7*c.get('cima',1.),(.97,.95,1.)); luce('rimbalzo',(1150,150,-500),(0,-90,-40),1200,1200,.9e7*c['ambiente'],(1.,.95,.88))
    ch=[o for o in bpy.data.objects if o.name.split('.')[0] in ('capelli','strato','volanti','ciocche','fili_luce')]
    if ch and c.get('capelli_a_parte',1):                                   # le luci davanti non toccano i capelli: restano neri, con i soli riflessi di lato, dall'alto e del sole
        k=bpy.data.collections.new('non_capelli'); [k.objects.link(o) for o in ch]
        for q in k.collection_objects: q.light_linking.link_state='EXCLUDE'
        for n_ in c.get('fuori_capelli',('davanti','lato','finestra','alto','rimbalzo')): bpy.data.objects[n_].light_linking.receiver_collection=k
        k2=bpy.data.collections.new('solo_capelli'); [k2.objects.link(o) for o in ch]; g_=c.get('filo',.20)
        luce('capelli_sx',(-900,420,1050),(-60,-60,0),200,420,.55e7*g_,(.96,.95,1.)); luce('capelli_dx',(1200,520,620),(60,-40,0),260,420,.42e7*g_,(.96,.95,1.)); luce('capelli_su',(300,950,1050),(0,60,40),260,200,.28e7*g_,(1.,.96,1.)); luce('capelli_dietro',(-150,620,-1250),(0,70,0),2200,1100,4.4e7*c.get('dietro',.20),(1.,.97,.98))
        for n_ in ('capelli_sx','capelli_dx','capelli_su','capelli_dietro'): bpy.data.objects[n_].light_linking.receiver_collection=k2
        for o in ch: o.visible_shadow=not (c.get('fronte_chiara',1) and o.name.split('.')[0] in ('strato','fili_luce','volanti'))       # le ciocche davanti non fanno ombra: nella foto la fronte in mezzo resta chiara
        vo=[o for o in ch if o.name.startswith('volanti')]
        if vo:
            k3=bpy.data.collections.new('solo_volanti'); [k3.objects.link(o) for o in vo]
            for i,(p_,w_) in enumerate((((-700,1500,900),1.),((500,1300,1100),.7),((-1100,500,900),.8))): luce('sole_fili%d'%i,p_,(0,40,0),70,70,w_*c.get('fili',1.)*2.2e7,(1.,.98,.95)); bpy.data.objects['sole_fili%d'%i].light_linking.receiver_collection=k3
    k4=bpy.data.collections.new('solo_occhi'); [k4.objects.link(o) for o in bpy.data.objects if o.name.startswith('occhio') and 'cornea' in o.name]            # il riquadro nitido della finestra si vede solo negli occhi; sulla pelle il riflesso e' largo e morbido
    luce('cielo_occhi',(-520,430,1280),(0,-20,0),1500,1500,c.get('cielo_occhi',1.)*6.6e6,(.93,.97,1.06),diffuso=False)          # il chiaro della stanza che si specchia largo e debole nell'iride
    for n_ in ('vetro','vetro2','cielo_occhi'): bpy.data.objects[n_].light_linking.receiver_collection=k4
    k5=bpy.data.collections.new('solo_pelle'); [k5.objects.link(o) for o in bpy.data.objects if o.type=='MESH' and o.name not in ('fondo',) and not o.name.startswith(('occhio','lacrima','caruncola'))]; bpy.data.objects['vetro_pelle'].light_linking.receiver_collection=k5
    k6=bpy.data.collections.new('solo_viso'); [k6.objects.link(o) for o in bpy.data.objects if o.name=='pelle']; luce('vetro_naso',(-330,330,1330),(0,-20,0),240,400,c.get('vetro_naso',1.)*1.2e7,(1.,.985,.95),diffuso=False); bpy.data.objects['vetro_naso'].light_linking.receiver_collection=k6          # il riflesso netto sul dorso del naso
    for m in bpy.data.materials:                                            # iride e pupilla stanno nell'acqua dell'occhio: nessun riflesso loro, solo quello della cornea
        if m.name.split('.')[0] in ('iride','pupilla') and m.use_nodes:
            for q in m.node_tree.nodes:
                if q.type=='BSDF_PRINCIPLED': q.inputs['Specular IOR Level'].default_value=0.
    if c['sole']:
        t=np.array([-20.,-235.,70.]); d=norm(G_((-.62,.50,.80))); D=5200.; lampada_finestra('sole',t+d*D,t,1.5e10*c['sole'],(1.,.92,.80),c.get('riquadri',[(-330,-150,-330,20),(-60,40,-330,-26),(62,300,-330,-44)]),D)
        if c.get('sole_naso',1.5) and '_naso' in c:                            # la macchia di sole sulla punta del naso: la lampada sta davanti ai capelli, cosi' le ciocche non la coprono
            tn=np.array(c['_naso'],float); D2=170.; k_=c.get('naso_riq',[(-4.,4.,13.,25.),(-8.,-1.,-3.,7.)]); o=lampada_finestra('sole_n',tn+norm(G_((-.40,.50,.92)))*D2,tn,1.5e10*(D2/5200.)**2*c.get('sole_naso',1.5),(1.,.94,.86),k_,D2,6.); o.data.shadow_soft_size=1.2
        if ch and '_gobo' in c and c.get('sole_capelli',.0): ps,ts=sole_capelli(c); lampada_immagine('sole_c',ps,ts,1.5e10*c['sole']*c.get('sole_capelli',.0),(1.,.97,.95),c['_gobo'],SOLE_C['D']); bpy.data.objects['sole_c'].light_linking.receiver_collection=k2
def scurisci(T,iride=(.60,.55,.52),sclera=(.80,.76,.74)):
    """iride piu' scura e bianco dell'occhio meno bianco"""
    for e in T.eyes:
        for n_,f in (('iride',iride),('sclera',sclera)): k=e[n_].data.attributes['col']; v=np.empty(len(k.data)*4,'f4'); k.data.foreach_get('color',v); v=v.reshape(-1,4); v[:,:3]*=np.array(f,'f4'); k.data.foreach_set('color',v.ravel())
def collo_tono(T,tono):
    """collo e nuca (colore per vertice) dello stesso tono del viso"""
    k=T.ob.data.attributes['col']; v=np.empty(len(k.data)*4,'f4'); k.data.foreach_get('color',v); v=v.reshape(-1,4); v[:,:3]*=np.array(tono,'f4'); f=1-.95*ss(.25,.85,T.cap); f=np.concatenate([f,np.ones(max(0,len(T.ob.data.vertices)-len(f)))])
    if k.domain!='POINT': i=np.empty(len(T.ob.data.loops),int); T.ob.data.loops.foreach_get('vertex_index',i); f=f[i]
    v[:,:3]*=f[:len(v),None]; k.data.foreach_set('color',v.ravel())
def angolo_occhi():
    """carne nell'angolo interno: rosa spento, umida ma senza puntini bianchi"""
    for m in bpy.data.materials:
        if m.name.split('.')[0]!='caruncola': continue
        for q in m.node_tree.nodes:
            if q.type=='BSDF_PRINCIPLED':
                for l in list(q.inputs['Base Color'].links): m.node_tree.links.remove(l)
                q.inputs['Base Color'].default_value=(.27,.115,.095,1); q.inputs['Coat Weight'].default_value=.30; q.inputs['Coat Roughness'].default_value=.40; q.inputs['Roughness'].default_value=.5; q.inputs['Specular IOR Level'].default_value=.25
def iride_luce(T,forza=1.5,anello=(1.12,1.,.97)):
    """la finestra sta in alto a sinistra: l'iride si schiarisce dal lato opposto (in basso a destra) e mostra le fibre; bordo sfumato, anello un filo rossiccio"""
    for e in T.eyes:
        o=e['iride']; me=o.data; co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); c=co.mean(0); d=co-c; d=np.stack([d[:,0],d[:,2]],1); r=np.linalg.norm(d,axis=1); R=np.percentile(r,99); t=d/np.maximum(r,1e-6)[:,None]; q=r/R; w=ss(-.25,.95,t@np.array([.72,-.69]))*ss(.30,.52,q)*ss(1.02,.80,q); an=np.exp(-.5*((q-.56)/.13)**2); k=me.attributes['col']; v=np.empty(len(k.data)*4,'f4'); k.data.foreach_get('color',v); v=v.reshape(-1,4); f=(1+forza*w)[:,None]*(1+an[:,None]*(np.array(anello)-1))
        if k.domain!='POINT': i=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',i); f=f[i]
        v[:,:3]*=f; k.data.foreach_set('color',v.ravel())
def velo_iride(T,col=(.006,.016,.022)):
    """la stanza chiara che si specchia larga e debole nella cornea: un velo freddo su iride e pupilla, che si spegne verso l'anello scuro"""
    fatti=set()
    for e in T.eyes:
        o=e['iride']; co=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',co); co=co.reshape(-1,3); c=co.mean(0); R=np.percentile(np.linalg.norm(co-c,axis=1),99)
        for n_ in ('iride','pupilla'):
            o=e[n_]; me=o.data; co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); q=np.linalg.norm(co.reshape(-1,3)-c,axis=1)/R; a=me.attributes.new('velo','FLOAT','POINT'); a.data.foreach_set('value',(.15+.85*ss(.98,.62,q)).astype('f4'))
            for m in me.materials:
                if m.name in fatti: continue
                fatti.add(m.name); nt=m.node_tree; u=[n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'][0]; pr=u.inputs[0].links[0].from_socket; at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='velo'; em=nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value=(*[v/max(col) for v in col],1); nt.links.new(ma(nt,'MULTIPLY',at.outputs['Fac'],max(col)),em.inputs[1]); ad=nt.nodes.new('ShaderNodeAddShader'); nt.links.new(pr,ad.inputs[0]); nt.links.new(em.outputs[0],ad.inputs[1]); nt.links.new(ad.outputs[0],u.inputs[0])
def palpebra_ombra(T,forza=.62,mm_=3.4):
    """l'ombra che la palpebra e le ciglia fanno sul bulbo: iride e bianco piu' scuri vicino al bordo di sopra (e un filo agli angoli)"""
    P=T.P
    for e,al in zip(T.eyes,((42,43,44,45),(36,37,38,39))):
        q=P[LM[list(al)]]; w=np.linspace(0,3,40); L=np.stack([np.interp(w,range(4),q[:,k]) for k in range(3)],1); L[:,1]+=.9*np.sin(np.pi*np.linspace(0,1,40)); L=B(L)
        for n_ in ('iride','sclera'):
            o=e[n_]; me=o.data; co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); M=np.array(o.matrix_world); co=co.reshape(-1,3)@M[:3,:3].T+M[:3,3]; d=cKDTree(L).query(co)[0]; f=1-forza*np.exp(-(d/mm_)**1.6); k=me.attributes['col']
            v=np.empty(len(k.data)*4,'f4'); k.data.foreach_get('color',v); v=v.reshape(-1,4)
            if k.domain!='POINT': i=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',i); f=f[i]
            v[:,:3]*=f[:,None]; k.data.foreach_set('color',v.ravel())
def chiudi_labbra(P,quanto=.94,su=.35,raggio=7.):
    """labbra a contatto: il varco tra i due bordi interni si chiude (un terzo dal labbro di sopra, il resto da quello di sotto), sfumando in pochi mm"""
    from scipy.interpolate import PchipInterpolator as PI
    a,b=P[LM[[60,61,62,63,64]]],P[LM[[60,67,66,65,64]]]; x=(a[:,0]+b[:,0])/2; va=np.maximum(a[:,1]-b[:,1],0); va[[0,-1]]=0; me=PI(x,(a[:,1]+b[:,1])/2); g=PI(x,va); f=P[:9409]; X=np.clip(f[:,0],x[0],x[-1]); d=f[:,1]-me(X); fu=np.hypot(np.maximum(x[0]-f[:,0],0),np.maximum(f[:,0]-x[-1],0)); w=np.exp(-(d/raggio)**2-(fu/3.)**2)*ss(80,90,f[:,2]); Q=P.copy(); Q[:9409,1]+=np.where(d>0,-su,1-su)*g(X)*quanto*w; return Q
def sopra_stoffa(P,A,V,F,largo=48.,stacco=2.):
    """i capelli che finirebbero dentro la stoffa (di meno di 'largo' mm) si portano davanti lungo la vista, piano piano lungo il capello"""
    import ciocche_mano as CM; from scipy.ndimage import gaussian_filter1d as g1, maximum_filter1d as m1, map_coordinates as mc
    x,y,z=CM.in_px(CM.fitto(V,F,4),A); Z=np.full((600,400),np.inf); i,j=((y+150)//4).astype(int),((x+105)//4).astype(int); k=(i>=0)&(i<600)&(j>=0)&(j<400); np.minimum.at(Z,(i[k],j[k]),z[k]); Q=P.reshape(-1,3).astype('f8'); x,y,z=CM.in_px(Q,A); i,j=np.clip(((y+150)//4).astype(int),0,599),np.clip(((x+105)//4).astype(int),0,399); d=z-(Z[i,j]-stacco); d=np.where((d>0)&(d<largo),d,0.).reshape(P.shape[:2]); n=int((d.max(1)>0).sum()); d=np.maximum(g1(m1(d,7,axis=1),3.,axis=1),d); v=norm(A['cam']-Q).reshape(P.shape); print('capelli portati sopra la stoffa',n,flush=True); return (P+v*d[...,None]).astype(P.dtype)
def scena_foto(c):
    P=np.load(c['viso']); 
    if 'posa' in P: POSA.update(zip(('rollio','giro','chino'),map(float,P['posa'])))
    P=chiudi_labbra(P['P'].astype(float)); S=scena(); a=c['ang']; f=np.array(verso(a,(c['cx'],0,60.)))+[0,c['cy'],0]; o_=np.array([0,36.,95.]); ru=math.radians(c['su']); cam=f+verso(a,(0,math.sin(ru),math.cos(ru)))*c['dist']; lu=verso(a,(-.60,.30,.74))
    AS.CUTE['f']=c.get('cute',1.0); import trucco as TC; TC.VELO['ruv']=c.get('velo_ruv',.25); TC.LUCIDO.update(c.get('labbra_lucide',dict(labbra=.17,ruv=.22)))
    T=testa_sola(P,cam+verso(a,(0,10,0)),lu,tr={**TRUCCO,**c.get('trucco',{})},sop=c.get('sop',dict(mel=1.,ross=0.,spess=.86)),cig={**dict(sopra=190,sotto=70,lung=1.16,spess=2.0,giu=(1.30,1.55)),**c.get('cig',{})},pelle={**PELLE_F,**c.get('pelle',{})},tono=c.get('tono',TONO),forza=c.get('forza',1.8)); print('volto',round(time.time()-T0,1),flush=True)
    scurisci(T,c.get('iride',(.27,.285,.33)),c.get('sclera',(.43,.43,.455))); collo_tono(T,tuple(np.array(c.get('tono',TONO))*c.get('collo',1.60))); iride_luce(T,c.get('iride_luce',.60)); angolo_occhi(); velo_iride(T,c.get('velo_iride',(.0062,.0066,.0074))); palpebra_ombra(T,c.get('ombra_occhio',.62))
    MAG['giro']=c['giro']; MAG['alto']=c.get('alto',-86.); MAG['spalla']=c['spalla']; MAG['spalla_d']=c['spalla_d']; MAG['bracci']=dict(L=tuple(c.get('braccio_l',(-7.,0.))),R=tuple(c.get('braccio_r',(-1.,3.)))); V,F,Fi,U=maglione(); Nv=normali(V,F); cy,alt=c['cy'],c['alt']
    import lanamag as LM_; LM_.SALTA['f']=lambda p:(p[:,0]>105)&(p[:,1]<-55)&(p[:,1]>-300)
    if not c.get('senza_maglia'): costruisci_maglione(V,F,U,lambda p:p[:,1]>cy-alt/2-70,np_=c['np_'],col=tuple(c['col']),pelo=c.get('pelo',1.))
    if c['nc']:
        mg=repr(sorted((k,str(v)) for k,v in MAG.items())); src=''.join(open(f'{QUI}/{z}.py').read() for z in ('frangia','ciocche','chioma')); vc=c.get('capelli_di') or c['viso']; h=hashlib.md5((repr((mg,vc,c['nc']))+src).encode()).hexdigest()[:10]; fi=c.get('cap') or f'{QUI}/cap_{h}.pkl'
        fg=dict(c.get('frangetta',{}),n=c['nf']); h2=hashlib.md5((h+repr(sorted(fg.items()))+open(f'{QUI}/frangetta.py').read()).encode()).hexdigest()[:10]; fi2=c.get('fra') or f'{QUI}/fra_{h2}.pkl'; ok1,ok2=os.path.exists(fi),os.path.exists(fi2)
        if not (ok1 and ok2): C=corpo_campo(T,V,F,U,Nv); print('campo',round(time.time()-T0,1),flush=True); D=FR.guide_lisce(T,C,mg); print('guide',round(time.time()-T0,1),flush=True)
        if ok1: LC=pickle.load(open(fi,'rb')); print('chioma dal disco',fi,flush=True)
        else: LC=FR.testa_nera(T,C,D,n=c['nc'],V=V); pickle.dump(LC,open(fi,'wb')); print('chioma salvata',fi,flush=True)
        if ok2: LC=LC+pickle.load(open(fi2,'rb')); print('frangia dal disco',fi2,flush=True)
        else: L2=FT.tutta(T,C,D,LC[0][1],fg); pickle.dump(L2,open(fi2,'wb')); LC=LC+L2; print('frangia salvata',fi2,flush=True)
        import ciocche_mano as CM, ciocche_foto as CFO                      # strato davanti: ciocca per ciocca come nella foto; poi le lunghezze e i fili di luce disegnati sull'inquadratura
        cfg=c.get('strato',{}); h3=hashlib.md5((h2+repr([c[k] for k in ('ang','su','dist','cx','cy','alt','rollio')]+[sorted(cfg.items()),MAG['spalla'],MAG['spalla_d']])+''.join(open(f'{QUI}/{z}.py').read() for z in ('ciocche_mano','ciocche_foto','flusso','frangia_mano','giu','riflessi'))).encode()).hexdigest()[:10]; fi3=f'{QUI}/loc_{h3}.pkl'
        if os.path.exists(fi3): LC=pickle.load(open(fi3,'rb'))
        else: A_=CM.assi(c); LC=[(q[0],CFO.taglia(sopra_stoffa(q[1],A_,V,F),A_,np.random.default_rng(5)),*q[2:]) if q[0]=='capelli' else ((q[0],sopra_stoffa(q[1],A_,V,F),*q[2:]) if q[0]=='volanti' else q) for q in LC]; LC=CFO.tutti(CM.Fondo(A_,[CM.fitto(T.co,T.fc),CM.fitto(V,F)],[q[1] for q in LC if q[0] in ('capelli','frangia')]),LC,A_,**cfg); pickle.dump(LC,open(fi3,'wb')); print('strato salvato',fi3,flush=True)
        mt=nero(c['nero'],**c.get('capello',dict(ruv=.16,rad=.28,caso=.35))); ml=filo_lucido(); S.cycles_curves.shape='RIBBONS'; S.cycles_curves.subdivisions=3
        def luce_em(q):                                                     # la luce della foto meno quella che i capelli prendono gia' dalle lampade (misurata con un render senza luce propria: base_luce.py)
            l=q[4]*c.get('luce_forza',1.)
            if q[0]!='fili_luce' and c.get('base_luce') and l.any(): x,y,_=CM.in_px(q[1].reshape(-1,3).astype('f8'),CM.assi(c)); b=np.load(c['base_luce'])['b']; k=1995/b.shape[0]; from scipy.ndimage import map_coordinates as mc; l=l-mc(b,[np.clip(y/k-.5,0,b.shape[0]-1),np.clip(x/k-.5,0,b.shape[1]-1)],order=1,mode='nearest').reshape(l.shape)*c.get('base_quanto',1.)
            return np.clip(l,0,c.get('luce_max',6.) if q[0]=='fili_luce' else 1.2)
        c['_capelli']=[curve(q[0],q[1],q[2],ml if q[0]=='fili_luce' else mt,attrs={'tinta':q[3],'lustro':lustro(len(q[3]),k,c.get('lustro_caso',.35)),'luce':luce_em(q)*(c.get('fili_forza',1.) if q[0]=='fili_luce' else 1.),'crm':q[5]}) for k,q in enumerate(LC)]
        print('capelli',round(time.time()-T0,1),flush=True)
    c['_naso']=T.P[LM[30]]; stanza(c); camera(cam,f,c['alt'],(c['W'],c['H']),fstop=c['fstop'],fuoco=(0,38,100),rollio=c['rollio']); return S,T
def lustro(n,seme=0,s_=.60):
    """quanto riflette ogni capello (indice di rifrazione): alcuni lucidi, altri opachi"""
    f=np.clip(.034*np.exp(np.random.default_rng(50+seme).normal(0,s_,n)),.006,.20); r=np.sqrt(f); return ((1+r)/(1-r)).astype('f4')
def scintille(nt,luce_,uscita,passo=8.,mn=.92,mx=1.09):
    """lungo ogni capello la luce cambia piano (mai a puntini)"""
    nd=nt.nodes.new; L=nt.links.new; hi=nd('ShaderNodeHairInfo'); cv=nd('ShaderNodeCombineXYZ'); L(ma(nt,'DIVIDE',ma(nt,'MULTIPLY',hi.outputs['Intercept'],hi.outputs['Length']),passo),cv.inputs[0]); L(ma(nt,'MULTIPLY',hi.outputs['Random'],977.),cv.inputs[1]); n=nd('ShaderNodeTexNoise'); n.noise_dimensions='2D'; n.inputs['Scale'].default_value=1.; n.inputs['Detail'].default_value=1.; L(cv.outputs[0],n.inputs['Vector']); mr=nd('ShaderNodeMapRange'); mr.interpolation_type='SMOOTHSTEP'; mr.inputs[1].default_value=.34; mr.inputs[2].default_value=.66; mr.inputs[3].default_value=mn; mr.inputs[4].default_value=mx; L(n.outputs[0],mr.inputs[0]); L(ma(nt,'MULTIPLY',luce_,mr.outputs[0]),uscita)
def _nero(nt,k,ruv,rad,caso,lustro_=True):
    nd=nt.nodes.new; h=nd('ShaderNodeBsdfHairPrincipled'); h.model='CHIANG'; h.parametrization='ABSORPTION'; at=nd('ShaderNodeAttribute'); at.attribute_name='tinta'; at.attribute_type='GEOMETRY'; mx=nd('ShaderNodeMix'); mx.data_type='VECTOR'; s=k*4.; mx.inputs[4].default_value=(s*.95,s*.95,s*.90); mx.inputs[5].default_value=(s*1.55,s*1.55,s*1.5); nt.links.new(at.outputs['Fac'],mx.inputs[0]); nt.links.new(mx.outputs[1],h.inputs['Absorption Coefficient'])
    h.inputs['Roughness'].default_value=ruv; h.inputs['Radial Roughness'].default_value=rad; h.inputs['Random Roughness'].default_value=caso; h.inputs['Offset'].default_value=math.radians(2.5); h.inputs['Coat'].default_value=0.
    if lustro_: l_=nd('ShaderNodeAttribute'); l_.attribute_name='lustro'; l_.attribute_type='GEOMETRY'; nt.links.new(l_.outputs['Fac'],h.inputs['IOR'])
    return h
def _con_luce(nt,h,mosso=True):
    """aggiunge al capello la luce letta dalla foto (attributi luce e crm)"""
    nd=nt.nodes.new; L=nt.links.new; o=nd('ShaderNodeOutputMaterial'); e=nd('ShaderNodeEmission'); a=nd('ShaderNodeAttribute'); a.attribute_name='luce'; a.attribute_type='GEOMETRY'; b=nd('ShaderNodeAttribute'); b.attribute_name='crm'; b.attribute_type='GEOMETRY'; L(b.outputs['Vector'],e.inputs[0])
    if mosso: scintille(nt,a.outputs['Fac'],e.inputs[1])
    else: L(a.outputs['Fac'],e.inputs[1])
    ad=nd('ShaderNodeAddShader'); L(h.outputs[0],ad.inputs[0]); L(e.outputs[0],ad.inputs[1]); L(ad.outputs[0],o.inputs[0])
def nero(k=.93,ruv=.17,rad=.27,caso=.30):
    """capelli neri: assorbono quasi tutto, resta il riflesso della finestra"""
    m=bpy.data.materials.new('capelli_neri'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); _con_luce(nt,_nero(nt,k,ruv,rad,caso)); m.cycles.emission_sampling='NONE'; return m
def filo_lucido():
    """un capello solo che prende il sole: la luce sta nell'attributo, continua e spenta alle estremita'"""
    m=bpy.data.materials.new('filo_lucido'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); _con_luce(nt,_nero(nt,.93,.2,.3,.0,False),False); m.cycles.emission_sampling='NONE'; return m
def sviluppa_foto(out,c,bordo=None): sviluppa_passate(out,dict(wb=c['wb']),c['esp'],c.get('rimetti',.12),sat=c['sat'],velo_=c.get('velo',(.165,.163,.182)),velo_giu=c.get('velo_giu',(.030,.027,.040)),nitido=c.get('nitido',.20),grana=c.get('grana',.004),pelle_=c.get('pelle_grado',1.),capelli_=c.get('capelli_',.20),riduci=int(c.get('sup',1)),fetta=(1-bordo[3],1-bordo[2]) if bordo else (0.,1.))
if __name__=='__main__':
    W,H,spp,out=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; c=dict(FOTO,W=W,H=H); c.update(json.loads(sys.argv[5]) if len(sys.argv)>5 else {}); bordo=[float(x) for x in sys.argv[6].split(',')] if len(sys.argv)>6 else None
    c['W']*=int(c.get('sup',1)); c['H']*=int(c.get('sup',1)); S,T=scena_foto(c); S.cycles.filter_width=c.get('filtro',1.2); scatta_passate(S,out,spp,int(c.get('passate',1)),bordo,int(c.get('primo',0))); sviluppa_foto(out,c,bordo); print('tot',round(time.time()-T0,1))
