# posa di guardia e posa di riposo: disegnate, con la vita di un movimento vero; tutto parte e finisce qui
from disegna import *
PIEDI_G=dict(Left=(.232,.205,11),Right=(-.262,-.195,-36))
SG=dict(bacino=(-.012,.830,.018),bacino_g=(-23,10,0),petto_g=(-12,17,-2),testa_g=(1,4,0),piedi=PIEDI_G,ginocchio=dict(Left=9,Right=-27),spalla=dict(Left=(4,10),Right=(2,4)),
    braccia=dict(Right=dict(m=(-.405,.990,.215),polo=(-.35,-.60,-.70),lama=dire(-28,30)),Left=dict(m=(.175,1.105,.345),polo=(.70,-.70,-.05),palmo=(-.80,-.55,.10),dita=(-.38,.50,.78))),
    dita=dict(Left=[.35,.30,.42,.52,.60],Right=SPADA))
PIEDI_F=dict(Left=(.163,.060,20),Right=(-.125,-.035,-14))
SF=dict(bacino=(-.026,.934,.0),bacino_g=(4,0,-3.0),petto_g=(-2,0,2.4),testa_g=(-1,2,-1),piedi=PIEDI_F,ginocchio=dict(Left=16,Right=-8),spalla=dict(Left=(-1,2),Right=(-1,2)),
    braccia=dict(Right=dict(m=(-.285,.865,.030),polo=(-.45,-.1,-.9),palmo=(.92,0,-.38),dita=(.10,-.97,.20)),Left=dict(m=(.262,.865,.045),polo=(.45,-.1,-.9),palmo=(-.92,0,-.38),dita=(-.10,-.97,.20))),
    dita=dict(Left=RILA,Right=RILA))
def soffio(T,n=1,s=.42): x=(np.arange(T)*n/T)%1; return np.where(x<s,.5-.5*np.cos(np.pi*x/s),.5+.5*np.cos(np.pi*(x-s)/(1-s)))*2-1 # respiro: dentro piu' in fretta che fuori
def respira(c,b,gr): # rotazioni locali piccole che seguono il respiro
    c=arr(c); L=loc(c['R']); 
    for o,(ax,g) in gr.items(): v=np.zeros((len(b),3)); v[:,'xyz'.index(ax)]=rad(g)*b; L[:,KC[o]]=L[:,KC[o]]@rm(v)
    c['R']=glo(L); return c
def guardia_():
    P=disegna(SG,'zitta' in sys.argv); c=prendi('Combat_Stance'); c=chiudi(c,0,50); d,_=vita(P,c,1.,(.8,.62,.8),dict(Head=.45,Neck=.5,LeftArm=1.5,LeftForeArm=1.3,RightHand=.8)); T=len(d['R']); b=soffio(T); d=respira(d,b,dict(Spine1=('x',-.9),Spine2=('x',-1.1),LeftShoulder=('z',1.2),RightShoulder=('z',-1.2),Neck=('x',1.2)))
    d=apri(d,.008,per=True); return fermi(d,PIEDI_G)
def fermo_():
    P=disegna(SF,'zitta' in sys.argv); c=prendi('t_riposo'); c=chiudi(c,0,100); d,_=vita(P,c,1.2,(1,1,.6),dict(Head=.8)); T=len(d['R']); b=soffio(T); f=2*np.pi*np.arange(T)/T; d=respira(d,b,dict(Spine1=('x',-.9),Spine2=('x',-1.3),LeftShoulder=('z',2.2),RightShoulder=('z',-2.2),LeftArm=('z',-1.2),RightArm=('z',1.2),Neck=('x',1.5)))
    d=respira(d,np.sin(f+.5),dict(Hips=('z',.7),Spine=('z',-.9),Spine2=('y',1.1),Head=('y',1.6))); d['H'][:,0]+=.007*np.sin(f); d['H'][:,1]+=.002*b; d=apri(d,.006,per=True); return fermi(d,PIEDI_F)
# parata tenuta: lama di traverso davanti al viso, la sinistra la sostiene col palmo
SP=dict(bacino=(-.005,.812,-.020),bacino_g=(-30,8,0),petto_g=(-10,12,0),testa_g=(2,8,0),piedi=PIEDI_G,ginocchio=dict(Left=9,Right=-27),spalla=dict(Left=(8,16),Right=(6,14)),
    braccia=dict(Right=dict(m=(-.205,1.150,.300),polo=(-.80,-.60,-.10),lama=dire(74,24)),Left=dict(m=(.15,1.28,.36),polo=(.80,-.55,-.10),palmo=(-.25,-.15,.95),dita=(.12,.92,.30))),dita=dict(Left=[.12,.06,.08,.12,.18],Right=SPADA))
def para_():
    P=disegna(SP,True); R=pieno(P['R'],P['C']); X=diretta(R,P['H'],Pd)[0]; a,b=spada(R[0],X,l=.38); v=u(b-a); q=SP['braccia']['Left']; d_=u(np.array(q['dita'])); pa=np.array(q['palmo'],float); pa=u(pa-v*(pa@v)); m=b-d_*.080-pa*.030; sp={**SP,'braccia':{**SP['braccia'],'Left':dict(q,m=tuple(m),palmo=tuple(pa))}}; print('  sinistra sulla lama',m.round(3)); P=disegna(sp,'zitta' in sys.argv)
    c=prendi('Combat_Stance'); c=chiudi(c,0,50); d,_=vita(P,c,.35,(.5,.4,.5),dict(Head=.3,LeftArm=.2,LeftForeArm=.15,LeftHand=.1,RightArm=.2,RightForeArm=.15,RightHand=.1)); T=len(d['R']); d=respira(d,soffio(T),dict(Spine1=('x',-.7),Spine2=('x',-.9),Neck=('x',1.))); return fermi(d,PIEDI_G)
_f=D+'pose.npz'
def pose(rifai=False):
    if rifai or not os.path.exists(_f): g,f=guardia_(),fermo_(); np.savez(_f,**{'g'+k:g[k] for k in 'RHC'},**{'f'+k:f[k] for k in 'RHC'})
    d=np.load(_f); return [dict(R=d[z+'R'],H=d[z+'H'],C=d[z+'C'],app={s:[(0,len(d[z+'R'])-1)] for s in LATI}) for z in 'gf']
GU,FE=pose('rifai' in sys.argv); G0,F0=posa(GU,0),posa(FE,0)
if __name__=='__main__':
    for n,P in(('guardia',G0),('fermo',F0)): print(n,'bacino',P['H'][0].round(3),'piedi',[piedi_di(P,s).round(3).tolist() for s in LATI],'yaw/pend',{o:tuple(np.degrees(yawp(P['R'][0,KC[o]])).round(0)) for o in('Hips','Spine2','Head')},'braccia mm',(1000*distanze(P)[0]).round(0).tolist())
    salva('guardia',GU,None,True,0.,{},GU['app']); salva('fermo',FE,None,True,0.,{},FE['app']); print(scrivi(controlla('guardia'))); print(scrivi(controlla('fermo')))
