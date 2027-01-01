# Testa completa con le ricette fisiche (pelle per zone, labbra, occhi, denti, ciglia, sopracciglia, peluria). mm, B() verso Blender.
import os
from testa import *
import ricette as RI; RI.CARTELLA_CACHE=QUI
from figura import rot,POSA
RIS=int(os.environ.get('RIS','4096'))
def mappe(ris=RIS,seme=7,zone=None,**kw):
    """mappe di colore/lucentezza/zone sulla testa neutra canonica: si fanno una volta e si tengono su disco"""
    import hashlib; h='' if not kw else '_'+hashlib.md5(repr(sorted(kw.items())).encode()).hexdigest()[:8]; f=f'{QUI}/mappe3_{ris}_{seme}{h}.npz'
    if os.path.exists(f) and zone is None: return dict(np.load(f))
    m=RI.mappe_volto_ict(N0/10,VT,FV[:9230],FT_[:9230],ris=ris,seme=seme,zone=zone,**{**dict(nei=1),**kw}); 
    if zone is None: np.savez(f,**{k:(v.astype('f2') if v.dtype==np.float32 and k!='posizioni' else v) for k,v in m.items()})
    return m
def assi(posa=POSA):
    M=rot('y',posa['giro'])@rot('x',posa['chino'])@rot('z',posa['rollio']); return M
def colore_nuca(T):
    """tessera 1 (nuca, collo dietro, cuoio capelluto): stesso modello melanina/emoglobina, per vertice"""
    c=T.can; hb=.0065*np.exp(.10*F3(c,5,3)+.08*F3(c,1.8,5)); me=.0250*np.exp(.07*F3(c,6,8)); C=RI.pelle_colore(me,hb,.25); C=C*(1-.55*T.cap[:,None])+np.array([.13,.075,.055])*.55*T.cap[:,None]; return RI.compensa_albedo(C)
def volto(P,sguardo,luce=None,liv=3,seme=5,fuzz=1.,posa=POSA,ris=RIS,colore='castano',iride=5.95,pupilla=1.75,mp=None,forza=1.,matv=None,peli=None):
    """costruisce la testa in scena; sguardo = punto guardato (mm), luce = direzione verso la luce principale (mm, assi del personaggio)"""
    T=Testa(P,liv); mp=mappe(ris) if mp is None else mp; mp={k:np.asarray(v,'f4') if v.dtype!=bool else v for k,v in mp.items()}; A=assi(posa); ax=lambda p: B(np.asarray(p)@A.T)
    mv=(matv or (lambda im,forza: RI.materiale_volto_ict(im,1.,uvmap='UVMap',forza=forza)))(RI.immagini_volto(mp),forza=forza); mn=RI.materiale_pelle('nuca',1.,colore='col',rugosita=.56,spec=.32,coat=.02,stili={'collo':None},compensa=False)
    o=mesh('pelle',T.co,T.fc,{'col':colore_nuca(T)},mv,uv=T.uvc); o.data.uv_layers[0].name='UVMap'; o.data.materials.append(mn); o.data.polygons.foreach_set('material_index',(T.uvc[:,:,0].mean(1)>1).astype('i4')); T.ob=o
    if fuzz: T.pel=RI.peluria_ict(o,mp,1.,densita=int(110*fuzz),asse=ax,seme=seme)
    T.sop,T.cig=(peli or (lambda T,mp,ax: (RI.sopracciglia_ict(o,mp,1.,asse=ax,seme=seme),RI.ciglia_ict(o,mp,VT,FV[:9230],FT_[:9230],1.,asse=ax,seme=seme))))(T,mp,ax)
    su=B(A@np.array([0,1.,0])); M=dict(cornea=RI.materiale_cornea(maschera='cornea'),sclera=RI.materiale_sclera(u=1.),iride=RI.materiale_iride(),pupilla=RI.materiale_iride('pupilla')); T.eyes=[]
    for (c,r),sx in zip(T.occhi,(1,-1)):
        g=norm(np.array(sguardo,float)-c); kw={}
        if luce is not None:
            z=B(g); x=norm(np.cross(su,z)); y=np.cross(z,x); l=B(norm(np.array(luce,float))); kw['luce']=(float(l@x),float(l@y))
        T.eyes.append(RI.crea_occhio('occhio'+('L' if sx>0 else 'R'),B(c),B(g),su,1.,M,R=r-.10,limbo=iride,pupilla=pupilla,colore=colore,lato=sx,seme=3+(sx<0),**kw))
    for sx in (1,-1):                                                                          # caruncola nell'angolo interno: il punto si porta dalla testa neutra a quella in posa col vertice piu' vicino
        q=np.array([sx*22.0,32.7,90.6]); i=np.argmin(np.linalg.norm(N0[:9409]-q,axis=1)); c=P[i]+A@(q-N0[i]); T.car=RI.crea_caruncola(B(c),B(A@np.array([-sx,0,0.])),B(A@np.array([0,0,1.])),su,1.)
    ga=lambda n: FV[((FV>=R[n][0])&(FV<R[n][1])).any(1)]
    fd=ga('denti'); u,i=np.unique(fd[(fd>=0).all(1)],return_inverse=True); cd=np.zeros((len(P),3)); cd[17039:21451]=RI.colore_denti_ict(N0/10,FV[(FV>=0).all(1)]); s=mesh('denti',P[u],i.reshape(-1,4),{'col':cd[u]},RI.materiale_denti(u=1.,colore='col')); s.modifiers.new('s','SUBSURF').render_levels=2
    fg=ga('gengive'); fg=fg[(fg>=0).all(1)]; u,i=np.unique(fg,return_inverse=True); s=mesh('gengive',P[u],i.reshape(-1,4),{},RI.materiale_gengive(u=1.)); s.modifiers.new('s','SUBSURF').render_levels=1
    u,i=np.unique(FB,return_inverse=True); fb=np.where(FB<0,-1,i.reshape(FB.shape)); mesh('cavo',P[u],fb,{},RI.materiale_gengive('bocca',1.,colore=(.20,.055,.05)))
    k=fac('M_LacrimalFluid'); mesh('lacrima',P,FV[k],{},RI.materiale_lacrima()); T.A=A; T.mp=mp; return T
