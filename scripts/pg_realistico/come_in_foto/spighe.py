# Piante di grano maturo modellate davvero (gambo con nodi, foglie secche, spiga con chicchi e reste), copiate vicino al personaggio. Metri, base nell'origine, z in su.
from base import *
def _telai(C):
    t=norm(np.gradient(C,axis=0)); n=np.zeros_like(C); a=np.cross(t[0],[0,0,1.]); a=np.array([1.,0,0]) if np.linalg.norm(a)<1e-3 else a; n[0]=norm(a-(a@t[0])*t[0])
    for i in range(1,len(C)): a=n[i-1]-(n[i-1]@t[i])*t[i]; n[i]=norm(a)
    return t,n,np.cross(t,n)
def _tubo(C,r,k=7):
    t,n,b=_telai(C); a=np.linspace(0,2*np.pi,k,endpoint=False); V=(C[:,None]+r[:,None,None]*(np.cos(a)[None,:,None]*n[:,None]+np.sin(a)[None,:,None]*b[:,None])).reshape(-1,3); i,j=np.mgrid[0:len(C)-1,0:k]; q=i*k+j; q2=i*k+(j+1)%k; return V,np.stack([q,q2,q2+k,q+k],-1).reshape(-1,4)
def _chicco(nl=8,na=8):
    """un fiore della spiga: ovoide appuntito, panciuto fuori e piatto dentro; asse z 0..1, x larghezza, y spessore"""
    u=np.linspace(0,1,nl); w=np.sin(np.pi*np.clip(u,0,1)**.72)**.80*(1-.45*u**3); w[0]=.18; w[-1]=.03; a=np.linspace(0,2*np.pi,na,endpoint=False); x=w[:,None]*np.cos(a); y=w[:,None]*np.sin(a); y=np.where(y>0,y*1.05,y*.55); y=y+.10*w[:,None]*np.exp(-(x/.18)**2)*(y>0); V=np.stack([x,y+.25*np.sin(np.pi*u)[:,None]*.5,np.repeat(u[:,None],na,1)],-1).reshape(-1,3); i,j=np.mgrid[0:nl-1,0:na]; q=i*na+j; q2=i*na+(j+1)%na; return V,np.stack([q,q2,q2+na,q+na],-1).reshape(-1,4)
CH=_chicco()
def pianta(seme,h=.78,piega=None):
    """-> V,F(quad),tono,tipo(0 gambo,1 foglia,2 chicco,3 resta), linea di mezzo della pianta"""
    r=np.random.default_rng(seme); L=h; Ls=r.uniform(.070,.100); piega=r.uniform(.25,1.75) if piega is None else piega; pend=r.uniform(.02,.12); n=60; s=np.linspace(0,1,n); az=r.uniform(0,6.283); tot=L+Ls; th=pend*(.3+s)+piega*np.clip((s-.72)/.28,0,1)**2.0; dl=tot/(n-1)
    d=np.stack([np.sin(th),0*th,np.cos(th)],-1); wo=np.cumsum(r.normal(0,.010,(n,)))*0; C=np.concatenate([np.zeros((1,3)),np.cumsum((d[1:]+d[:-1])/2*dl,0)]); C[:,1]+=.006*np.sin(s*5+r.uniform(0,6))*s; ns=int(n*L/tot); Cs=C[:ns+2]
    VV=[];FF=[];TO=[];TI=[];b=0
    def agg(V,F,to,ti):
        nonlocal b; VV.append(V); FF.append(F+b); TO.append(np.broadcast_to(to,len(V)).astype('f4').copy()); TI.append(np.full(len(V),ti,'f4')); b+=len(V)
    ss_=np.linspace(0,1,len(Cs)); nod=np.array([.17,.40,.66])+r.normal(0,.02,3); ra=.00175-.00065*ss_; ra=ra+sum(.00055*np.exp(-((ss_-k)/.008)**2) for k in nod); V,F=_tubo(Cs,ra,7); to=np.repeat(.45+.25*np.sin(ss_*9+seme)+.0*ss_-.35*sum(np.exp(-((ss_-k)/.010)**2) for k in nod),7); agg(V,F,np.clip(to,0,1),0)
    for k in nod[r.permutation(3)[:r.integers(1,4)]]:                                                     # foglie secche: larghe, a V, arricciate, che pendono
        i=int(k*(len(Cs)-1)); p=Cs[i]; a=r.uniform(0,6.283); lun=r.uniform(.08,.20); la=r.uniform(.0026,.0050); m=14; u=np.linspace(0,1,m); el=r.uniform(.9,1.35)-u**.9*r.uniform(1.9,3.1)+.22*np.sin(u*r.uniform(5,11)+r.uniform(0,6))*u; g=np.stack([np.cos(el)*np.cos(a+u*r.normal(0,.6)),np.cos(el)*np.sin(a+u*r.normal(0,.6)),np.sin(el)],-1); q=p+np.concatenate([np.zeros((1,3)),np.cumsum((g[1:]+g[:-1])/2*lun/(m-1),0)]); t,nn,bb=_telai(q); tw=u*r.normal(0,2.6); lat=np.cos(tw)[:,None]*nn+np.sin(tw)[:,None]*bb; su=np.cross(lat,t); w=la*np.clip(1.0-(u-.25)**2*1.5,0,1)*(1-u**5)+.0003; c=r.uniform(.25,.6)
        V=np.stack([q-lat*w[:,None]+su*(w*c)[:,None],q,q+lat*w[:,None]+su*(w*c)[:,None]],1).reshape(-1,3); I=np.arange(m-1)[:,None]*3+np.arange(2)[None]; F=np.stack([I,I+1,I+4,I+3],-1).reshape(-1,4); agg(V,F,r.uniform(.05,.95),1)
    Ce=C[ns:]; se=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Ce,axis=0),axis=1))]; Lt=se[-1]; te,ne,be=_telai(C); te,ne,be=te[ns:],ne[ns:],be[ns:]; giro=r.uniform(0,3.14); nsp=int(r.integers(17,22)); V,F=_tubo(Ce,np.linspace(.0010,.0006,len(Ce)),5); agg(V,F,.4,0); resta=r.uniform(.035,.070)
    at=lambda x:[np.array([np.interp(x,se,A[:,c]) for c in range(3)]) for A in (Ce,te,ne,be)]
    for j in range(nsp):
        x=Lt*(.02+.93*j/(nsp-1)); p,t,n_,b_=at(x); t=norm(t); l=norm(np.cos(giro)*n_+np.sin(giro)*b_); f=np.cross(t,l); sg=1 if j%2 else -1; gr=(.80+.35*np.sin(np.pi*(.12+.80*j/(nsp-1))))*r.uniform(.93,1.07)
        for k,fa in enumerate((-.52,.52,0.) if j<nsp-1 else (0.,)):                                        # tre fiori a ventaglio per spighetta
            ax_=norm(t*1.0+l*sg*(.42 if k<2 else .30)+f*fa*.62); out=norm(l*sg+f*fa*.9-((l*sg+f*fa*.9)@ax_)*ax_); lar=np.cross(out,ax_); S_=np.array([.0021,.0019,.0118])*gr*(1 if k<2 else .92); base=p+l*sg*.0009+f*fa*.0024+t*(.0018 if k==2 else 0); W=base+CH[0][:,:1]*S_[0]*lar+CH[0][:,1:2]*S_[1]*out+CH[0][:,2:]*S_[2]*ax_; agg(W,CH[1],np.clip(.55+.18*r.normal()-.30*(1-CH[0][:,2])**3,0,1),2)
            if k<2 or j>nsp-4:                                                                             # resta lunga e sottile, leggermente curva
                tip=base+ax_*S_[2]*.96; m=6; u=np.linspace(0,1,m)[:,None]; dr=norm(ax_*1.+t*.55+r.normal(0,.05,3)); cu=r.normal(0,.10,3); ll=resta*r.uniform(.75,1.15)*gr; q=tip+dr*u*ll+cu*(u**2)*ll; V,F=_tubo(q,np.linspace(.00034,.00010,m),3); agg(V,F,r.uniform(.4,1),3)
    V=np.concatenate(VV); a=az; R=np.array([[np.cos(a),-np.sin(a),0],[np.sin(a),np.cos(a),0],[0,0,1]]); return V@R.T,np.concatenate(FF),np.concatenate(TO),np.concatenate(TI),C@R.T
def materiale_grano():
    m=bpy.data.materials.new('grano_vero'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); N=nt.nodes.new; L=nt.links.new; ti=N('ShaderNodeAttribute'); ti.attribute_name='tipo'; to=N('ShaderNodeAttribute'); to.attribute_name='tono'; oi=N('ShaderNodeObjectInfo')
    r=N('ShaderNodeValToRGB'); r.color_ramp.interpolation='CONSTANT'; e=r.color_ramp.elements; e[0].position=0.; e[0].color=(.62,.455,.205,1); e[1].position=.25; e[1].color=(.54,.42,.215,1)
    for p,c in ((.55,(.66,.445,.175,1)),(.85,(.76,.585,.29,1))): q=e.new(p); q.color=c
    d=N('ShaderNodeMath'); d.operation='DIVIDE'; d.inputs[1].default_value=3.; L(ti.outputs['Fac'],d.inputs[0]); L(d.outputs[0],r.inputs[0]); h=N('ShaderNodeHueSaturation'); a=N('ShaderNodeMapRange'); a.inputs[3].default_value=.62; a.inputs[4].default_value=1.25; L(to.outputs['Fac'],a.inputs[0]); b=N('ShaderNodeMapRange'); b.inputs[3].default_value=.80; b.inputs[4].default_value=1.18; L(oi.outputs['Random'],b.inputs[0]); mu=N('ShaderNodeMath'); mu.operation='MULTIPLY'; L(a.outputs[0],mu.inputs[0]); L(b.outputs[0],mu.inputs[1]); L(mu.outputs[0],h.inputs['Value']); L(r.outputs[0],h.inputs['Color'])
    hs=N('ShaderNodeMapRange'); hs.inputs[3].default_value=.488; hs.inputs[4].default_value=.514; L(oi.outputs['Random'],hs.inputs[0]); L(hs.outputs[0],h.inputs['Hue']); p=N('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value=.48; p.inputs['Specular IOR Level'].default_value=.35; t=N('ShaderNodeBsdfTranslucent'); L(h.outputs[0],p.inputs['Base Color']); L(h.outputs[0],t.inputs['Color']); mx=N('ShaderNodeMixShader'); mx.inputs[0].default_value=.33; L(p.outputs[0],mx.inputs[1]); L(t.outputs[0],mx.inputs[2]); o=N('ShaderNodeOutputMaterial'); L(mx.outputs[0],o.inputs['Surface']); return m
def malla(seme,mt,**k):
    V,F,to,ti,C=pianta(seme,**k); me=bpy.data.meshes.new('pianta%d'%seme); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.astype('f4').ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.astype('i4').ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,4,dtype='i4')); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool))
    for n,v in (('tono',to),('tipo',ti)): a=me.attributes.new(n,'FLOAT','POINT'); a.data.foreach_set('value',v)
    me.update(calc_edges=True); me.materials.append(mt); return me,C,V
if __name__=='__main__':
    S=scena(); mt=materiale_grano(); 
    for i in range(5):
        me,C,V=malla(i+1,mt,h=.70+.03*i); print(len(V),len(me.polygons),C[-1].round(3)); o=link(bpy.data.objects.new('p',me)); o.scale=(1000,)*3; o.location=((i-2)*62,0,0)
    area('k',(900,900,1500),(0,700,0),500,500,1.2e7,(1,.85,.65)); area('r',(-900,900,-1300),(0,700,0),600,600,2.2e7,(1,.75,.5)); mondo((.55,.62,.72),.55); W=int(sys.argv[2]) if len(sys.argv)>2 else 900
    camera((0,790,2400),(0,730,0),float(sys.argv[3]) if len(sys.argv)>3 else 330,(W,W)); rende(sys.argv[1],24,0)
