# posa rilassata (braccia giu') con i pesi delle ossa MakeHuman, poi simulazione di vestito e mantello -> stoffa.npz
import numpy as np, json, math, sys
sys.path.insert(0,'.')
from forma import *; import mhlib as M
def posa(V,giu=(36,33),gom=(16,22)):
    R=D+'/rigs/standard/'; W=M.pesi(R+'weights.default.json',len(V)); gr=M.carica_gruppi(D+'/mesh_metadata/basemesh_vertex_groups.json'); V=V.copy(); H=lambda n:V[gr[n]].mean(0)
    for sd,sg,a,b in (('L',1,giu[0],gom[0]),('R',-1,giu[1],gom[1])):
        s=sd.lower(); sh,el,wr=[H(f'joint-{s}-{n}').copy() for n in('shoulder','elbow','hand')]
        def w(f): 
            t=np.zeros(len(V)); 
            for k,v in W.items():
                if k.endswith('.'+sd) and any(k.startswith(q) for q in f): t+=v
            return np.clip(t,0,1)
        mano=('wrist','metacarpal','finger'); av=w(('lowerarm',)+mano); br=w(('upperarm',))+av; sp=w(('shoulder01',)); m=w(mano)
        def rot(V,c,ax,deg,w):
            ax=np.array(ax,float); ax/=np.linalg.norm(ax); p=V-c; q=p.copy(); th=np.radians(deg)*w[:,None]   # rotazione con angolo sfumato: niente gomiti schiacciati
            return c+p*np.cos(th)+np.cross(ax,p)*np.sin(th)+ax*(p@ax)[:,None]*(1-np.cos(th))
        dirb=(el-sh)/np.linalg.norm(el-sh); fl=np.cross(dirb,[0,0,1]); 
        V=rot(V,el,-np.abs(fl)*[1,0,0]+[0,0,0] if False else [-1,0,0],b,np.clip(av,0,1)); V=rot(V,sh,[0,0,-sg],a,np.clip(br+.35*sp,0,1))
    return V
if __name__=='__main__':
    import bpy, time
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    T0=time.time(); V,F,FT,UV,G,nom,_=carica(); nom=nom if isinstance(list(nom)[0],str) else {v:k for k,v in nom.items()}; V=posa(V)*100; fb=F[G==nom['body']]
    bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; B=lambda p:np.stack([p[...,0],-p[...,2],p[...,1]],-1)/1000
    def ob(n,co,f): me=bpy.data.meshes.new(n); me.from_pydata(B(co).tolist(),[],np.asarray(f).tolist()); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); o=bpy.data.objects.new(n,me); S.collection.objects.link(o); return o
    corpo=ob('corpo',V,fb); corpo.modifiers.new('s','SUBSURF').levels=1; corpo.modifiers.new('c','COLLISION'); corpo.collision.thickness_outer=.012; corpo.collision.cloth_friction=12
    t=BVHTree.FromPolygons(V.tolist(),fb.tolist())
    def raggio(y,a,cz,r0=600):   # dal di fuori verso l'asse: superficie esterna
        d=Vector((math.sin(a),0,math.cos(a))); h=t.ray_cast(Vector((0,y,cz))+d*r0,-d); return (Vector((h[0].x,0,h[0].z-cz)).length if h[0] else 0)
    for y in range(-700,560,100): print(y,[round(raggio(y,a,30)) for a in(0,math.pi/2,math.pi)])
    # gonna: parte dalla vita, a pieghe
    na,nh=200,80; yv=205.; cz=30.; ang=np.linspace(0,2*np.pi,na,endpoint=False)
    vita=np.array([min(raggio(yv,a,cz,260),190) for a in ang]); vita=np.convolve(np.r_[vita[-5:],vita,vita[:5]],np.ones(11)/11,'valid')
    fia=np.array([[min(raggio(y,a,cz,240),215) for a in ang] for y in (150,90,40,-20)]).max(0)
    P=[]
    for j in range(nh):
        q=j/(nh-1); y=yv-835*q; r=np.maximum(vita+6,vita+6+(fia+22-vita-6)*np.clip(q/.10,0,1))+150*q**1.1+ (3+15*min(q*5,1)+8*q)*np.sin(ang*26+.8*np.sin(ang*3)); P.append(np.c_[r*np.sin(ang),np.full(na,y),cz+r*np.cos(ang)])
    P=np.array(P); i=np.arange(na*nh).reshape(nh,na); i=np.c_[i,i[:,:1]]; Fg=np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4); gon=ob('gonna',P.reshape(-1,3),Fg)
    # mantello: collo -> spalle -> terra, aperto davanti
    nb,nk=190,100; ap=math.radians(24); b=np.linspace(ap,2*np.pi-ap,nb); y0=527.; cz2=-8.; Q=[]
    collo=np.array([raggio(545,a,cz2,110) for a in b]); collo=np.convolve(np.pad(collo,6,'edge'),np.ones(13)/13,'valid'); print('collo',collo.min(),collo.max())
    L=np.linspace(0,1290,nk); r=0;y=0;prof=[(0,0)]
    for k in range(1,nk):
        dl=L[k]-L[k-1]; s=L[k]; sl=math.radians(8 if s<195 else 8+60*min((s-195)/70,1)); r+=dl*math.cos(sl); y-=dl*math.sin(sl); prof.append((r,y))
    for k,(dr,dy) in enumerate(prof):
        rr=collo+16+dr*(1+0*b)+min(L[k]/300,1)*12*np.sin(b*15); Q.append(np.c_[rr*np.sin(b)*1.0,np.full(nb,y0+18+dy)+ (-14*np.cos(b)),cz2+rr*np.cos(b)*(.80+.2*min(L[k]/500,1))])
    Q=np.array(Q); i=np.arange(nb*nk).reshape(nk,nb); Fm=np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4); man=ob('mantello',Q.reshape(-1,3),Fm)
    def cloth(o,pin,mass,bend,tens):
        g=o.vertex_groups.new(name='pin'); [g.add(np.where(np.isclose(pin,w))[0].tolist(),float(w),'REPLACE') for w in np.unique(pin) if w>0]
        m=o.modifiers.new('cl','CLOTH'); s=m.settings; s.quality=5; s.mass=mass; s.tension_stiffness=s.compression_stiffness=tens; s.shear_stiffness=tens*.4; s.bending_stiffness=bend; s.air_damping=1.5; s.vertex_group_mass='pin'
        c=m.collision_settings; c.collision_quality=2; c.distance_min=.006; c.use_self_collision=True; c.self_distance_min=.005; m.point_cache.frame_start=1; m.point_cache.frame_end=NF; return m
    NF=int(sys.argv[1]) if len(sys.argv)>1 else 60; S.frame_start=1; S.frame_end=NF
    pg=np.zeros((nh,na)); pg[:3]=1; cloth(gon,pg.ravel(),.22,.15,12)
    pm=np.zeros((nk,nb)); pm[:3]=1; cloth(man,pm.ravel(),.42,.8,15); gon.modifiers.new('c','COLLISION'); gon.collision.thickness_outer=.006
    pav=bpy.data.meshes.new('p'); pav.from_pydata([(-4,-4,-.818),(4,-4,-.818),(4,4,-.818),(-4,4,-.818)],[],[(0,1,2,3)]); po=bpy.data.objects.new('p',pav); S.collection.objects.link(po); po.modifiers.new('c','COLLISION')
    bpy.ops.object.effector_add(type='WIND',location=(2.5,-3.0,0)); w=bpy.context.object; w.rotation_euler=Vector((-.75,1.,.12)).to_track_quat('Z','Y').to_euler(); w.field.strength=0; w.field.noise=1.2; w.field.flow=.6
    for f,v in ((1,0),(14,0),(26,float(sys.argv[2]) if len(sys.argv)>2 else 260)): w.field.strength=v; w.field.keyframe_insert('strength',frame=f)
    lim=float(sys.argv[3]) if len(sys.argv)>3 else 100
    def salva():
        dg=bpy.context.evaluated_depsgraph_get(); o={}
        for ob_,n in((gon,'gonna'),(man,'mantello')): me=ob_.evaluated_get(dg).data; c=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',c); c=c.reshape(-1,3)*1000; o[n]=np.stack([c[:,0],c[:,2],-c[:,1]],-1)
        np.savez('stoffa.npz',Fg=Fg,Fm=Fm,na=na,nh=nh,nb=nb,nk=nk,**o)
    for f in range(1,NF+1):
        S.frame_set(f)
        if f%6==0 or f==NF: salva(); print('f',f,round(time.time()-T0),flush=True)
