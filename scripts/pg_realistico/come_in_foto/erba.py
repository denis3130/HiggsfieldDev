"""erba alta / grano fatti col codice, pensati per stare fuori fuoco (davanti e dietro il soggetto). Unita': metri, Z su."""
import bpy, numpy as np, math

def _nastri(R,altezza,larg,piega,dirp,n,rng,punta=0.25):
    """R (N,3) radici -> nastri piatti di n segmenti piegati verso dirp; ritorna vertici e quad"""
    N=len(R); u=np.linspace(0,1,n+1)[None,:]
    d=np.stack([np.cos(dirp),np.sin(dirp)],1)
    x=(piega[:,None]*u**2.2)*altezza[:,None]; z=altezza[:,None]*(u-0.28*(piega[:,None]*u**2)**1.0)
    C=np.stack([R[:,0,None]+d[:,0,None]*x,R[:,1,None]+d[:,1,None]*x,R[:,2,None]+z],2)          # (N,n+1,3)
    a=rng.uniform(0,2*np.pi,N); s=np.stack([np.cos(a),np.sin(a),np.zeros(N)],1)[:,None,:]
    w=larg[:,None]*(1-(1-punta)*u**1.5); V=np.stack([C-s*w[...,None]/2,C+s*w[...,None]/2],2).reshape(-1,3)
    k=np.arange(N)[:,None]*(2*(n+1))+np.arange(n)[None,:]*2; Q=np.stack([k,k+1,k+3,k+2],2).reshape(-1,4)
    return V,Q,C

def _spiga(C,rng,lung,nr=9):
    """spiga di grano in cima a ogni gambo: due file di chicchi (rombi) + reste sottili"""
    N=len(C); p=C[:,-1]; t=C[:,-1]-C[:,-2]; t/=np.linalg.norm(t,axis=1,keepdims=True)
    l=np.cross(t,np.array([0,0,1.0])+rng.normal(0,.3,(N,3))); l/=np.linalg.norm(l,axis=1,keepdims=True); f=np.cross(t,l)
    Vs=[];Qs=[];b=0
    for piano in (l,f):
        for i in range(nr):
            s=1 if i%2 else -1; q=p+t*(lung[:,None]*i/nr); L=lung[:,None]*0.24; W=lung[:,None]*0.07
            a0=q; a1=q+t*L*0.45+piano*s*W*1.7; a2=q+t*L+piano*s*W*1.2; a3=q+t*L*0.5+piano*s*W*0.2
            Vs.append(np.stack([a0,a1,a2,a3],1).reshape(-1,3)); Qs.append(np.arange(4*N).reshape(N,4)+b); b+=4*N
            if i%3==0:
                r0=a2; r1=a2+t*lung[:,None]*0.9+piano*s*lung[:,None]*0.25; h=f*0.00035 if piano is l else l*0.00035
                Vs.append(np.stack([r0-h,r0+h,r1+h*.3,r1-h*.3],1).reshape(-1,3)); Qs.append(np.arange(4*N).reshape(N,4)+b); b+=4*N
    return np.concatenate(Vs),np.concatenate(Qs)

def materiale(nome,col,trasl=0.45,ruv=0.55,var=0.25):
    """erba secca: diffuso + traslucido (si accende in controluce); colore che varia per oggetto e lungo il campo"""
    m=bpy.data.materials.new(nome); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); n=nt.nodes.new; k=nt.links.new
    ou=n('ShaderNodeOutputMaterial'); mix=n('ShaderNodeMixShader'); p=n('ShaderNodeBsdfPrincipled'); t=n('ShaderNodeBsdfTranslucent'); at=n('ShaderNodeAttribute'); at.attribute_name='tono'
    h=n('ShaderNodeHueSaturation'); h.inputs['Color'].default_value=(*col,1); ma=n('ShaderNodeMapRange'); ma.inputs['To Min'].default_value=1-var; ma.inputs['To Max'].default_value=1+var
    k(at.outputs['Fac'],ma.inputs['Value']); k(ma.outputs['Result'],h.inputs['Value']); k(h.outputs['Color'],p.inputs['Base Color']); k(h.outputs['Color'],t.inputs['Color'])
    p.inputs['Roughness'].default_value=ruv; mix.inputs['Fac'].default_value=trasl; k(p.outputs[0],mix.inputs[1]); k(t.outputs[0],mix.inputs[2]); k(mix.outputs[0],ou.inputs['Surface']); return m

def campo(s,x,y,N,h=(0.7,1.1),larg=(0.003,0.006),piega=(0.1,0.45),spiga=0.0,seme=1,mat=None,z=0.0,n=7,vento=None,maschera=None,vieta=None):
    """N steli in x=(x0,x1), y=(y0,y1). spiga = lunghezza della spiga in metri (0 = solo fili). maschera(x,y)->bool per lasciare vuoti"""
    rng=np.random.default_rng(seme); X=rng.uniform(*x,N); Y=rng.uniform(*y,N)
    if maschera is not None: q=maschera(X,Y); X,Y=X[q],Y[q]
    N=len(X); R=np.stack([X,Y,np.full(N,z)],1); H=rng.uniform(*h,N)*(1+0.12*np.sin(X*3.1+seme)*np.cos(Y*2.3))
    dr=rng.uniform(0,2*np.pi,N) if vento is None else rng.normal(math.radians(vento),0.7,N)
    _la,_pi=rng.uniform(*larg,N),rng.uniform(*piega,N); V,Q,C=_nastri(R,H,_la,_pi,dr,n,rng)
    if vieta is not None:
        q=~vieta(np.concatenate([C,C[:,-1:]+(C[:,-1:]-C[:,-2:-1])*.8],1)); R,H,_la,_pi,dr=R[q],H[q],_la[q],_pi[q],dr[q]; N=len(R); V,Q,C=_nastri(R,H,_la,_pi,dr,n,rng)
    tono=np.repeat(rng.uniform(0,1,N),2*(n+1))
    if spiga>0:
        L=spiga*rng.uniform(0.8,1.2,N); V2,Q2=_spiga(C,rng,L); Q=np.concatenate([Q,Q2+len(V)]); V=np.concatenate([V,V2]); tono=np.concatenate([tono,rng.uniform(0.3,1,len(V2))])
    me=bpy.data.meshes.new('erba'); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.astype(np.float32).ravel()); me.loops.add(len(Q)*4); me.loops.foreach_set('vertex_index',Q.astype(np.int32).ravel())
    me.polygons.add(len(Q)); me.polygons.foreach_set('loop_start',np.arange(0,len(Q)*4,4,dtype=np.int32)); me.update(calc_edges=True)
    a=me.attributes.new('tono','FLOAT','POINT'); a.data.foreach_set('value',tono.astype(np.float32))
    if mat: me.materials.append(mat)
    o=bpy.data.objects.new('erba',me); s.collection.objects.link(o); return o
