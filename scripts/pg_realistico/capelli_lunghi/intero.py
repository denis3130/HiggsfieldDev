# figura intera: corpo in posa + stoffa simulata. uso: intero.py W spp out liv vista exp [ritaglio]
import re
src=open('pg.py').read(); src=src[:src.index("if __name__=='__main__':")]
src=src.replace("V=V*100; fb=F[Gr==nom['body']]","from posa import posa; V=posa(V)*100; fb=F[Gr==nom['body']]").replace("ytaglio=540","ytaglio=-900")
exec(src)
W0=int(sys.argv[1]); Z=np.load('stoffa.npz'); PX=S.collection.objects
def liscia(P): return P
def tessuto(name,nn_,bump,scala,**kw):
    m=mat(name,**kw); nt=m.node_tree; L=nt.links.new; b=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0]; uv=nt.nodes.new('ShaderNodeAttribute'); uv.attribute_name='uvw'
    hs=[]
    for d,k in (('X',0),('Y',1)):
        w=nt.nodes.new('ShaderNodeTexWave'); w.bands_direction=d; w.inputs['Scale'].default_value=scala; w.inputs['Distortion'].default_value=.6; w.inputs['Detail Scale'].default_value=2; L(uv.outputs['Vector'],w.inputs['Vector']); hs.append(w.outputs['Fac'])
    a=nt.nodes.new('ShaderNodeMath'); a.operation='ADD'; L(hs[0],a.inputs[0]); L(hs[1],a.inputs[1]); n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=.08; n.inputs['Detail'].default_value=8; L(uv.outputs['Vector'],n.inputs['Vector']); a2=nt.nodes.new('ShaderNodeMath'); a2.operation='MULTIPLY_ADD'; L(n.outputs['Fac'],a2.inputs[0]); a2.inputs[1].default_value=6; L(a.outputs[0],a2.inputs[2])
    bu=nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=1; bu.inputs['Distance'].default_value=bump; L(a2.outputs[0],bu.inputs['Height']); L(bu.outputs[0],b.inputs['Normal']); return m
def stoffa(name,P,F_,uvw,m,sp):
    o=mesh(name,P,F_,{},m); a=o.data.attributes.new('uvw','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',uvw.astype('f4').ravel()); q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=2; t=o.modifiers.new('t','SOLIDIFY'); t.thickness=sp; t.offset=0; return o
MR=tessuto('lana rossa',0,.10,.42,Base_Color=(.20,.008,.011,1),Roughness=.75,Sheen_Weight=.35,Sheen_Roughness=.4,Sheen_Tint=(1.,.35,.30,1),Specular_IOR_Level=.3)
ML=tessuto('lino',0,.07,.55,Base_Color=(.70,.655,.58,1),Roughness=.8,Sheen_Weight=.15,Subsurface_Weight=.25,Subsurface_Radius=(1.,.9,.8),Subsurface_Scale=2.,Specular_IOR_Level=.25)
na,nh,nb,nk=[int(Z[k]) for k in('na','nh','nb','nk')]
u,v=np.meshgrid(np.arange(na)*8.,np.arange(nh)*10.5); stoffa('gonna',Z['gonna'],Z['Fg'],np.stack([u,v,0*u],-1).reshape(-1,3),ML,1.6)
u,v=np.meshgrid(np.arange(nb)*14.,np.arange(nk)*13.); stoffa('mantello',Z['mantello'],Z['Fm'],np.stack([u,v,0*u],-1).reshape(-1,3),MR,3.4)
# corpetto: ricavato dal busto, scostato e lisciato
W_=M.pesi(D+'/rigs/standard/weights.default.json',len(V)); br=np.zeros(len(V))
for k_,w_ in W_.items():
    if k_.startswith(('upperarm','lowerarm','wrist','finger','metacarpal','shoulder01')): br=br+w_
f=fb[(V1[fb][:,:,1].min(1)>150)&(V1[fb][:,:,1].max(1)<580)]; uu,i=np.unique(f,return_inverse=True); i=i.reshape(f.shape); cc,ff,nb_=suddividi(V[uu],i,3); c1=suddividi(V1[uu],i,3)[0]; bb=suddividi(np.c_[br[uu]*50,V1[uu][:,1:]],i,3)[0][:,0]/50
g1=np.sqrt((c1[:,0]/104)**2+((c1[:,1]-548)/np.where(c1[:,2]>30,92,80))**2); fv=np.minimum(np.minimum((g1-1)*110,(.42-bb)*70),c1[:,1]-190); ok=fv>0; ed=np.r_[ff[:,[0,1]],ff[:,[1,2]],ff[:,[2,3]],ff[:,[3,0]]]
from scipy.sparse import coo_matrix
A_=coo_matrix((np.ones(len(ed)*2),(np.r_[ed[:,0],ed[:,1]],np.r_[ed[:,1],ed[:,0]])),shape=(len(cc),)*2).tocsr(); dg=np.maximum(np.asarray(A_.sum(1)).ravel(),1)[:,None]; q=cc.copy(); ns=nb_.copy()   # tunica: busto lisciato, poi gonfiato quel tanto che basta a stare tutta fuori dal corpo
for _i in range(300): q=.35*q+.65*(A_@q)/dg; ns=.35*ns+.65*(A_@ns)/dg
ns/=np.linalg.norm(ns,axis=1,keepdims=True); m_=np.maximum(((cc-q)*ns).sum(1)+6.5,0)
for _i in range(20):
    m2=m_.copy(); np.maximum.at(m2,ed[:,0],m_[ed[:,1]]); np.maximum.at(m2,ed[:,1],m_[ed[:,0]]); m_=m2
for _i in range(260): m_=.35*m_+.65*(A_@m_)/dg[:,0]
pie=1-np.abs(F3(c1*[1,.30,1]+[0,0,0],21,40)); m_=m_+2.6*np.clip(pie,-.5,1)*(.5+.5*ss(380,230,c1[:,1]))+1.2*F3(c1,34,41)
q=q+ns*m_[:,None]
fk=ff[ok[ff].all(1)]
ee=np.sort(np.r_[fk[:,[0,1]],fk[:,[1,2]],fk[:,[2,3]],fk[:,[3,0]]],1); ue,cn_=np.unique(ee,axis=0,return_counts=True); be=ue[cn_==1]; vic={}
for a_,b_ in be: vic.setdefault(a_,[]).append(b_); vic.setdefault(b_,[]).append(a_)
bv=np.array([k for k in vic if len(vic[k])==2]); n1=np.array([vic[k] for k in bv])
for _i in range(60): q[bv]=.4*q[bv]+.6*(q[n1[:,0]]+q[n1[:,1]])/2     # orlo pulito
MO_L=[]; visti=set()
for k in bv:
    if k in visti: continue
    L_=[k]; visti.add(k)
    while True:
        nx_=[j for j in vic[L_[-1]] if j not in visti and len(vic[j])==2]
        if not nx_: break
        L_.append(nx_[0]); visti.add(nx_[0])
    if len(L_)>40: MO_L.append(q[L_])
uu,i=np.unique(fk,return_inverse=True); o=mesh('corpetto',q[uu],i.reshape(-1,4),{},ML); a=o.data.attributes.new('uvw','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',q[uu][:,[0,1,2]].astype('f4').ravel()); sm=o.modifiers.new('sm','SMOOTH'); sm.iterations=3; t=o.modifiers.new('t','SOLIDIFY'); t.thickness=2.4; t.offset=0
# cintura intrecciata in vita
ORLI=MO_L
def tubo(P,r,m,chiuso=True):
    cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=4; s=cu.splines.new('POLY'); s.points.add(len(P)-1); s.points.foreach_set('co',np.c_[B(P),np.ones(len(P))].ravel()); s.use_cyclic_u=chiuso; ob_=bpy.data.objects.new('c',cu); S.collection.objects.link(ob_); cu.materials.append(m); return ob_
top=Z['gonna'].reshape(nh,na,3)[1]; ce=top.mean(0); tt=np.linspace(0,na,1400,endpoint=False); rg=np.stack([np.interp(tt,np.arange(na+1),np.r_[top[:,k],top[:1,k]]) for k in range(3)],-1); rg=np.stack([G(rg[:,k],14,mode='wrap') for k in range(3)],-1); no_=rg-ce; no_[:,1]=0; no_/=np.linalg.norm(no_,axis=1,keepdims=True); MCu=mat('cuoio',Base_Color=(.075,.030,.014,1),Roughness=.45)
for k in range(3): ph_=tt/na*2*np.pi*34+k*2*np.pi/3; tubo(rg+no_*(5+2.4*np.sin(2*ph_))[:,None]+np.array([0,1,0])*(7*np.sin(ph_)+3)[:,None],4.6,MCu)
for o_ in ORLI: tubo(np.stack([G(o_[:,k],2,mode='wrap') for k in range(3)],-1),1.9,ML)
c0_=Z['mantello'].reshape(nk,nb,3)[1]; tubo(c0_+[0,1,0],4.2,MR,False)
# fermaglio del mantello
mm=Z['mantello'].reshape(nk,nb,3); a0,a1=mm[3,2],mm[3,-3]; MO=mat('ottone',Base_Color=(.62,.40,.16,1),Metallic=1.,Roughness=.28)
for p in (a0,a1):
    d=p-np.array([0,p[1],-8]); d/=np.linalg.norm(d); e1=np.cross([0,1,0],d); e1/=np.linalg.norm(e1); th=np.linspace(0,2*np.pi,60,endpoint=False)
    for R_,r_ in((15,2.6),(9,1.6),(3.5,3.)): tubo(p+d*6+R_*(np.cos(th)[:,None]*e1+np.sin(th)[:,None]*np.array([0,1,0])),r_,MO)
s_=np.linspace(0,1,40)[:,None]; cat=a0*(1-s_)+a1*s_+np.array([0,-1,0])*(np.sin(s_*np.pi)*16)+np.array([0,0,1])*(6+np.sin(s_*np.pi)*10)
for k in range(39): 
    p=(cat[k]+cat[k+1])/2; d=cat[k+1]-cat[k]; l_=np.linalg.norm(d); d/=l_; e2=np.cross(d,[0,1,0] if k%2 else [0,0,1]); e2/=np.linalg.norm(e2); th=np.linspace(0,2*np.pi,16,endpoint=False); tubo(p+l_*.78*np.cos(th)[:,None]*d+l_*.42*np.sin(th)[:,None]*e2,.75,MO)
exec(open('capelli.py').read()); capelli_lunghi([(Z['mantello'],Z['Fm']),(q[uu],i.reshape(-1,4)) if False else (Z['gonna'],Z['Fg'])],NF=int(36 if W0<1200 else 52))
VI=sys.argv[5] if False else (sys.argv[7] if len(sys.argv)>7 else 'intera')
W=int(sys.argv[1]); EXP=float(sys.argv[6]) if len(sys.argv)>6 else 0
MP_=mat('fondo',Base_Color=(.055,.050,.050,1),Roughness=.85,Specular_IOR_Level=.2)
# fondale curvo
yy=V[np.unique(fb)][:,1].min()+1.5; t_=np.linspace(0,np.pi/2,16); pr=[(2600,yy)]+[(-1500-900*math.sin(a),yy+900*(1-math.cos(a))) for a in t_]+[(-2400,5200)]; xs_=np.linspace(-6000,6000,2); q=np.array([[x,p[1],p[0]] for p in pr for x in xs_]); mesh('fondale',q,[[2*k,2*k+1,2*k+3,2*k+2] for k in range(len(pr)-1)],{},MP_)
if VI=='ritratto':
    luci_ritratto(); cam=camera((W,int(W*1.25)),36*1150/420,0); FUOCO[1]=665+dY; cam_o=S.camera; cam_o.rotation_euler=(Vector(B(FUOCO))-cam_o.location).to_track_quat('-Z','Y').to_euler(); cam.dof.use_dof=True; cam.dof.focus_distance=float(np.linalg.norm(CAM-np.array([25,700+dY,122]))); cam.dof.aperture_fstop=8
else:
    FUOCO=np.array([-20,20,0.]); a_=math.radians(float(sys.argv[5])); CAM=FUOCO+np.array([math.sin(a_)*5200,250,math.cos(a_)*5200]); cam=camera((W,int(W*1.5)),36*5200/1950,0)
    c_=(0,150,0); area('chiave',(1900,1900,2100),c_,1000,1400,1.0e8,(1,.90,.80)); area('contorno',(-1900,1500,-1300),c_,500,1700,4.5e7,(1,.74,.55)); area('contorno2',(1800,1300,-1400),c_,500,1700,4e7,(.62,.76,1)); area('riemp',(-2300,600,2600),c_,2000,2000,1.6e7,(.72,.82,1)); area('fondo',(0,2600,-900),(0,300,-2400),1500,600,3e7,(1,.78,.62))
if len(sys.argv)>8: a=[float(q) for q in sys.argv[8].split(',')]; S.render.use_border=True; S.render.use_crop_to_border=True; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=a
rende(sys.argv[3],int(sys.argv[2]),EXP)
