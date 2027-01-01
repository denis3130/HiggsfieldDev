# Il maglione vero e proprio: filo ritorto sulla superficie del capo + rovescio + peluria
from vestito import *; from maglia import *; from cuciture import cuciture
CREMA=(.80,.735,.63)
SALTA=dict(f=None)                                                       # dove il cordoncino delle cuciture non si disegna (viste di taglio sembrano scarabocchi)
ROVESCIO=dict(k=.55)                                                       # quanto e' chiara la superficie sotto il filo: scura fa le fughe tra i pezzi nere
TOPPE=dict(soglia=None)                                                   # figura intera: dove la stoffa si tira la maglia si rifa' (toppe.py)
def costruisci_maglione(V,F,U,visibile=None,n=2048,capi=3,np_=20,pelo=1.,col=CREMA,seme=3,collo_int=True):
    """V,F esterni gia' in posa; visibile(p)->bool per punto: si tengono solo i fili che servono"""
    t=time.time(); P,N,c,Nv=mappa(V,F,U,n); m=c>0; tp=[]
    if TOPPE['soglia']: import maglia as MM_, toppe as TT_; tp,ti_=TT_.toppe(V,F,U,Nv,soglia=TOPPE['soglia'],np_=np_); MM_.FILO_['tiro']=mappa(np.stack([ti_,ti_*0,ti_*0],1),F,U,n)[0][...,0]; MM_.FILO_['soglia']=TOPPE['soglia']; print('toppe',len(tp),'fili',round(time.time()-t,1),flush=True)
    tieni=(lambda p: visibile(p).any()) if visibile else None; f=filo(P,N,m,seme=seme,np_=np_,tieni=tieni,bordo=.5)+[q for q in tp if tieni is None or tieni(q[0])]; print('fili',len(f),'punti',sum(len(q[0]) for q in f),round(time.time()-t,1),flush=True)
    M=lana('lana',col,var=.035); Mp=lana('pelo_lana',tuple(min(1,x*1.12) for x in col),trasl=.45,sheen=.1)
    if capi>1: curve_var('filo',ritorto(f,capi=capi),.45,M)
    else: curve_var('filo',[q[0] for q in f],.88,M)
    cu=cuciture(V,F,U,Nv,tieni=(lambda p: (visibile(p) if visibile else True)&~SALTA['f'](p)) if SALTA['f'] else visibile)                                                                   # cordoncino lungo cuciture e bordi
    if capi>1: curve_var('cuciture',ritorto(cu,capi=capi,passo=6.),.40,M)
    else: curve_var('cuciture',[q[0] for q in cu],.75,M)
    # rovescio: superficie piena appena sotto il filo
    b=bpy.data.materials.new('rovescio'); b.use_nodes=True; p=b.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=(*[x*ROVESCIO['k'] for x in col],1); p.inputs['Roughness'].default_value=1.; p.inputs['Specular IOR Level'].default_value=.1
    i,inv=salda(V,.02); v=(V-Nv*1.9); mesh('rovescio',v,F,{},b)
    if pelo:
        L=sum(len(q[0]) for q in f)*4.3*2.2/np_/1000; a,R=peluria(f,int(L*420*pelo),(1.4,4.),.015,rfilo=.9,fuori=.5); curve('pelo1',a,R,Mp); a,R=peluria(f,int(L*70*pelo),(4.,11.),.013,seme=2,rfilo=.9); curve('pelo2',a,R,Mp); print('metri di filo',round(L),'fibre',int(L*490*pelo))
    if collo_int:                                                                                          # interno del collo: si vede dall'apertura
        k=(U[:,0]>.80)&(U[:,1]>.6); g=k[F].all(1); P2,N2,c2,_=mappa(V-Nv*3.6,F[g],U,n); g2=filo(P2,-N2,c2>0,seme=seme+9,np_=np_,bordo=.5); curve_var('filo_int',ritorto(g2,capi=capi) if capi>1 else [q[0] for q in g2],.45 if capi>1 else .88,M)
    print('maglione',round(time.time()-t,1),flush=True); return f
if __name__=='__main__':
    from testa import FV as TF
    W,H,spp,out,ang=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4],float(sys.argv[5]); cx,cy=[float(v) for v in sys.argv[6].split(',')]; alt=float(sys.argv[7]); MAG['giro']=float(sys.argv[8]) if len(sys.argv)>8 else 0.
    S=scena(); V,F,Fi,U=maglione(); f=costruisci_maglione(V,F,U,lambda p:(p[:,1]>cy-alt/2-60)&(p[:,1]<cy+alt/2+40))
    P=np.load('personaggio.npz')['P'].astype(float); Hh=collo_dentro(P[:11248]); q=TF[:11200]; q=q[(q<11248).all(1)&(q>=0).all(1)]; mesh('testa',Hh,q,{},mat('p',Base_Color=(.55,.36,.27),Roughness=.5))
    from tramonto import *; from sviluppa import sviluppa
    a=math.radians(ang); fu=np.array([cx,cy,60.]); cam=fu+np.array([math.sin(a),.045,math.cos(a)])*1610; p=tramonto('campo_dorato',ang,chiave=1.6); camera(cam,fu,alt,(W,H),fstop=2.8,fuoco=(-20,cy,70)); import ricette as RI; RI.campionamento(S,spp); S.view_settings.view_transform='Raw'; q=S.render.image_settings; q.file_format='OPEN_EXR'; q.color_depth='32'; q.color_mode='RGB'; S.cycles.use_denoising=True; S.cycles.denoising_prefilter='ACCURATE'
    x=out[:-4]+'.exr'; S.render.filepath=x; t=time.time(); bpy.ops.render.render(write_still=True); print('render',round(time.time()-t,1),flush=True)
    im=bpy.data.images.load(x); w,h_=im.size; b=np.empty(w*h_*im.channels,'f4'); im.pixels.foreach_get(b); b=b.reshape(h_,w,-1)[::-1,:,:3]; sviluppa(b,out,p['wb'],.55,grana=.006)
