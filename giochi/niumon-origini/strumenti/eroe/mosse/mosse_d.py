# colpi subiti, cadute, rialzo, sconfitta, gesti con i Niumon e col Sistema
from mosse_c import *; from braccia import _tab
MDD={}
def mossa(f): MDD[f.__name__]=f; return f
TUTTI=dict(Left=[(0,999)],Right=[(0,999)])
def a_terra_corpo(c,w,bersaglio=0.,giri=2,sig=1.2): # il punto piu' basso della pelle tocca terra dove w>0
    ap=c.get('app'); c=arr(c)
    for _ in range(giri): y=basso(c); g=y-bersaglio; k=a_filo(c,y,bersaglio,sig); c['H'][:,1]-=np.where(g<0,g,k*w)
    if ap: c['app']=ap
    return c
def giu(c,lati,w,y=.055): # da steso le mani posano a terra: il braccio intero scende (o sale) finche' il polso e' a quota y
    ap=c.get('app'); c=arr(c); w=np.broadcast_to(np.asarray(w,float),(len(c['R']),))
    for s in lati:
        X=fk(c['R'],c['H']); A=X[:,KC[s+'Arm']]; d=X[:,KC[s+'Hand']]-A; L=np.linalg.norm(d,axis=1); g=np.arcsin(np.clip((y-A[:,1])/L,-1,1))-np.arcsin(np.clip(d[:,1]/L,-1,1)); a=u(np.cross(d*np.array([1.,0,1.]),np.array([0,1.,0]))); q=rm(a*(np.clip(g,-rad(50),rad(50))*w)[:,None])
        for k in('Arm','ForeArm','Hand'): c['R'][:,KC[s+k]]=q@c['R'][:,KC[s+k]]
        X=fk(c['R'],c['H']); print('  giu',s,'polso',X[-1,KC[s+'Hand']].round(2),'gomito',X[-1,KC[s+'ForeArm']].round(2),'spalla',X[-1,KC[s+'Arm']].round(2))
    if ap: c['app']=ap
    return c
def frontale(c,k): # il bacino gira meno di lato (k = quota di giro tolta), con tutto il corpo sopra
    ap=c.get('app'); c=arr(c); y=np.unwrap(yawp(c['R'][:,0])[0]); y=gau(y-y[0],1.); M=Ry(-k*y); c['R']=M[:,None]@c['R']
    if ap: c['app']=ap
    return c
@mossa
def colpito(): # la reazione vera (Hit_Reaction) sommata alla guardia: gambe ferme, il colpo piega busto, testa e braccia, il bacino arretra
    n=19; k_=np.arange(n+1); t=curva([(0,0),(1.5,3),(3.5,7),(6,10.5),(n,13)],n); s=campiona(prendi('Hit_Reaction'),t); LS=loc(s['R']); L0=loc(G0['R'])[0]; f=ss(n,5.5,k_)**.9; D=rv(np.swapaxes(LS[0],-1,-2)@LS); a=dict(R=np.repeat(G0['R'],n+1,0),H=np.repeat(G0['H'],n+1,0),C=np.repeat(G0['C'],n+1,0)); L=np.repeat(L0[None],n+1,0)
    for o in SU: L[:,KC[o]]=L0[KC[o]]@rm(D[:,KC[o]]*(f*(.55 if 'Right' in o else 1.05))[:,None])
    a['R']=glo(L); e=curva([(0,0),(1,.45),(2.6,1),(5,.92),(9,.45),(14,.06),(n,0)],n); a['H'][:,2]-=.155*e; a['H'][:,0]+=.03*e; a['H'][:,1]-=.045*e; g=curva([(0,0),(1,.55),(2.3,1),(5,.55),(9,.12),(n,0)],n)
    for o,p,y in(('Hips',-4,5),('Spine',-3,8),('Spine1',2,13),('Spine2',7,17)): a['R'][:,KC[o]]=Ry(rad(y*g))@Rx(rad(p*g))@a['R'][:,KC[o]]
    for o in SU:
        if o not in('Spine','Spine1','Spine2'): q=1.15 if o in('Neck','Head') else 1.; a['R'][:,KC[o]]=Ry(rad(17*g*q))@Rx(rad((9 if q==1 else 15)*g))@a['R'][:,KC[o]]
    a=dita(a,sx=[(0,G0['C'][0,0]),(3,[.35,.4,.45,.48,.5]),(n,G0['C'][0,0])]); a=apri(a,.012); a=pianta(a,app={s_:[(0,n)] for s_ in LATI},anc={s_:{0:tuple(piedi_di(G0,s_))} for s_ in LATI},terra=0.,yawfisso=999); c,_=lama_su(a); c,g_=lama_via(c); print('  lama tolta',np.max(g_).round(1)); finisci('colpito',c,Q=guardia_a(0,0),ev=dict(impatto=0,libera=9),sig=2.5)
@mossa
def atterrato():
    n=40; k_=np.arange(n+1); tt=[(0,0),(2.5,4),(6,9),(10.5,15),(15.5,21.5),(19,26),(21.5,29),(26,35),(31,42),(35,48),(n,57)]
    def via(c): c=arr(c); y=c['H'][:,1]; y0=.84; c['H'][:,1]=np.where(y>y0,y0+(y-y0)*.27,y); z=c['H'][:,2]; c['H'][:,2]=z[0]+(z-z[0])*1.25; x=c['H'][:,0]; c['H'][:,0]=x[0]+(x-x[0])*.3; return dita(c,dx=[(0,SPADA),(n,SPADA)],sx=[(0,G0['C'][0,0]),(8,APERTA),(24,MORB),(n,RILA)])
    a=colpo('Knock_Down',tt,dict(Left=[(0,3.6)],Right=[(0,4.2)]),G0,4,sch=0,kp=0,ky=0,dopo=via,uscita=5,vert=0.); a=a_terra_corpo(a,ss(14,19.5,k_)); print('  piu\' basso mm',(1000*basso(a)).round(0).astype(int).tolist()); a=doma(giu(giu(a,('Right',),ss(25,34,k_),.075),('Left',),ss(25,34,k_),.055),12.); a,_=lama_su(a,.02); finisci('atterrato',a,ev=dict(stacco=3,impatto=20,fermo=n),o1=np.zeros(2),sig=3.)
def _steso(): c,r,d=apriF('atterrato'); P=posa(c); return muovi(P,-P['H'][0,0],-P['H'][0,2])
@mossa
def rialzo():
    n=43; k_=np.arange(n+1); S=_steso(); tt=[(0,50),(4,59),(8,68),(12,77),(16,86),(20,95),(23.5,102),(26.5,106.3),(30,110.8),(33.5,116),(n,128)]
    def via(c): x=c['H'][:,0]; c['H'][:,0]=x[0]+(x-x[0])*.8; return dita(c,dx=[(0,SPADA),(n,SPADA)],sx=[(0,S['C'][0,0]),(8,MORB),(18,LARGA),(26,MORB),(n,G0['C'][0,0])])
    a=colpo('t_rialzo',tt,dict(Left=[],Right=[]),S,9,fine=G0,fpiede='Left',nf=12,sch=0,kp=.55,ky=.6,w=ss(8,20,k_),dopo=via,vert=0.); a=arr(a); a=a_terra_corpo(a,np.ones(n+1),np.interp(k_,[0,26,28,29.8,31.6,33.5,n],[0,0,.07,.095,.07,0,0]),giri=3); P=posa(a); app=dict(Left=[(20,26),(33,n)],Right=[(34,n)]); Q=a_terra(P,G0,'Left'); a['H'][-9:]+=ss(n-9,n,k_[-9:])[:,None]*(Q['H'][0]-a['H'][-1]); a=pianta(a,app=app,anc={s:{-1:tuple(piedi_di(Q,s))} for s in LATI},terra=0.,vert=0.,uscita=4); y=basso(a); print('  piu\' basso mm',(1000*y).round(0).astype(int).tolist()); a,_=lama_su(doma(a,12.)); a,_=lama_via(a,.02); Q['r']=np.array([Q['H'][0,0]-G0['H'][0,0],Q['H'][0,2]-G0['H'][0,2]]); finisci('rialzo',a,o0=S['H'][0,[0,2]],Q=Q,ev=dict(invulnerabile=[0,33],stacco=27,atterra=33,libera=36),sig=3.)
@mossa
def sconfitta():
    n=42; k_=np.arange(n+1); tt=[(0,9),(4,13),(9,18.5),(14,24.5),(18,30),(22,35.5),(26,40.5),(31,46),(n,58)]
    a=colpo('dying_backwards',tt,dict(Left=[(9,10),(16.5,33)],Right=[(0,31.5)]),G0,10,sch=0,kp=0,ky=0,uscita=5,dopo=lambda c:dita(c,dx=[(0,SPADA),(13,SPADA),(21,MORB),(n,RILA)],sx=[(0,G0['C'][0,0]),(14,MORB),(n,RILA)])); a=a_terra_corpo(a,ss(19,24,k_)); print('  piu\' basso mm',(1000*basso(a)).round(0).astype(int).tolist()); a=giu(a,('Right','Left'),ss(24,31,k_)); finisci('sconfitta',a,ev=dict(spada_cade=17,impatto=24,fermo=n),o1=np.zeros(2),sig=3.)
@mossa
def lancio():
    n=25; tt=[(0,8.5),(4,17),(7.5,25.5),(10.3,33),(12.7,40),(14.6,46),(16.3,50.5),(19,55.5),(n,63)]
    def via(c): c=arr(c); z=c['H'][:,2]; c['H'][:,2]=z[0]+(z-z[0])*.40; x=c['H'][:,0]; c['H'][:,0]=x[0]+(x-x[0])*.4; return dita(c,dx=[(0,RILA),(3,PALLA),(15,PALLA),(17,LARGA),(n,MORB)],sx=[(0,RILA),(5,MORB),(12,LARGA),(n,MORB)])
    a=colpo('t_lancio',tt,dict(Left=[(0,10.5),(37,108)],Right=[(0,34)]),F0,7,sch=6,kp=.75,ky=.8,far=(120,170),lim=70,dx=None,dopo=via); b,Q=recupera(posa(a),'Left',14,dict(Right=[(1,11,.04,8)],Left=[]),velocita(a),base=F0); c=sicure(doma(attacca(a,b),14.)); X=fk(c['R'],c['H']); v=np.linalg.norm(np.gradient(X[:,KC['RightHand']]-c['H'],axis=0),axis=1)*30; f=int(8+v[8:22].argmax()); print('  mano destra m/s',v[8:22].round(1).tolist(),'max',f); finisci('lancio',c,Q=Q,ev=dict(rilascio=f,libera=24,palla=[3,f]))
FER=dict(Q=None); _f0=lambda: muovi(F0,0,0)|dict(r=np.zeros(2))
@mossa
def evoca(): # raccoglie l'energia a terra e la solleva a braccia aperte
    n=52; tt=[(0,0),(5,8.5),(9.5,16),(15,24),(20,38),(23.5,47),(26.5,54),(33,61),(41,69),(n,86)]
    a=colpo('Charged_Spell_Cast',tt,TUTTI,F0,7,fine=F0,nf=13,sch=4,kp=.5,ky=.8,pend=0,dx=None,prima=lambda c:frontale(c,.75),yawfisso=999,dopo=lambda c:dita(c,dx=[(0,RILA),(5,LARGA),(18,MORB),(26,LARGA),(37,LARGA),(n,RILA)],sx=[(0,RILA),(5,LARGA),(18,MORB),(26,LARGA),(37,LARGA),(n,RILA)])); finisci('evoca',sicure(doma(a,9.,12)),Q=_f0(),ev=dict(raccoglie=[15,20],evoca=26,libera=36))
@mossa
def magia(): # la mano sinistra comanda verso il bersaglio, la destra tiene la spada
    n=30; tt=[(0,4),(3,9.3),(6,14.5),(8.5,19),(13,27),(18,35),(23,42),(n,52)]
    a=colpo('mage_soell_cast',tt,TUTTI,G0,5,fine=G0,nf=10,prima=lambda c:gira(specchia(c),-72),sch=4,kp=.8,ky=.8,yawfisso=999,dopo=lambda c:dita(c,sx=[(0,G0['C'][0,0]),(4,MORB),(7,LARGA),(16,LARGA),(n,G0['C'][0,0])])); c,_=lama_su(doma(a,10.)); c,_=lama_via(c); X=fk(c['R'],c['H']); z=X[:,KC['LeftHand'],2]; print('  mano sinistra z cm',(100*z).round(0).astype(int).tolist()); finisci('magia',c,Q=guardia_a(0,0),ev=dict(lancio=int(z[:16].argmax()),libera=18))
@mossa
def raccogli():
    n=23; a=colpo('Collect_Object',[(0,11),(5,19),(11,29),(15,38),(19,50),(n,62)],TUTTI,F0,7,sch=0,kp=0,ky=0,dx=None,yawfisso=999); P=posa(a); m=21; b=colpo('Collect_Object',[(0,97),(6,106),(12,115.5),(m,130)],TUTTI,P,9,fine=F0,nf=10,sch=0,kp=0,ky=0,dx=None,yawfisso=999); c=attacca(a,b); N=len(c['R'])-1; c=dita(doma(c,9.,10),dx=[(0,RILA),(10,APERTA),(17,LARGA),(22,PALLA),(36,PALLA),(N,RILA)],sx=[(0,RILA),(10,APERTA),(17,LARGA),(22,PALLA),(36,MORB),(N,RILA)]); finisci('raccogli',sicure(c),Q=_f0(),ev=dict(presa=22,libera=35))
@mossa
def saluta():
    n=62; tt=[(0,12),(4,18),(9,27),(14,36),(19,45),(25,56),(33,68),(41,82),(49,96),(55,106),(n,118)]
    a=colpo('Big_Wave_Hello',tt,dict(Left=[(0,16),(22,160)],Right=[(0,20),(47,160)]),F0,5,fine=F0,nf=10,sch=0,kp=.5,ky=.6,dx=None,dopo=lambda c:dita(c,dx=[(0,RILA),(5,LARGA),(48,LARGA),(n,RILA)],sx=[(0,RILA),(9,MORB),(48,MORB),(n,RILA)])); finisci('saluta',sicure(doma(a,9.)),Q=muovi(F0,0,0)|dict(r=np.zeros(2)),ev=dict(saluta=[9,48],libera=50))
@mossa
def finestra(): # apre la finestra del Sistema e la tocca; tratto ripetibile
    n=76; tt=[(0,3),(6,12),(11,23),(17,36),(24,46),(60,118),(66,130),(n,149)]
    a=colpo('t_finestra',tt,TUTTI,F0,6,yawfisso=999,fine=F0,nf=9,sch=0,kp=0,ky=0,dx=None,dopo=lambda c:dita(c,dx=[(0,RILA),(6,MORB),(12,INDICE),(60,INDICE),(n,RILA)],sx=[(0,RILA),(n,RILA)])); p=min(((dist_pose(a,i,j)-.02*(j-i),i,j) for i in range(16,30) for j in range(i+24,60)),key=lambda z:z[0]); print('  ciclo',p); finisci('finestra',sicure(doma(a,9.)),Q=muovi(F0,0,0)|dict(r=np.zeros(2)),ev=dict(apre=12,ciclo=[p[1],p[2]],libera=62))
@mossa
def pugno():
    n=58; tt=[(0,3),(7,16),(12,28),(22,50),(34,80),(44,108),(51,128),(n,146)]
    a=colpo('t_pugno',tt,TUTTI,F0,6,yawfisso=999,fine=F0,nf=10,sch=0,kp=0,ky=0,dx=None,dopo=lambda c:dita(c,dx=[(0,RILA),(8,APERTA),(14,MORB),(19,[.8,1,1,1,1]),(44,[.8,1,1,1,1]),(n,RILA)],sx=[(0,RILA),(n,RILA)])); finisci('pugno',sicure(doma(a,9.)),Q=muovi(F0,0,0)|dict(r=np.zeros(2)),ev=dict(stringe=17,libera=44))
@mossa
def sorgi(): # braccio teso davanti, palmo in giu'; poi il palmo si gira e solleva: alzati
    n=60; k_=np.arange(n+1); tt=[(0,20),(5,28),(11,39),(22,58),(40,86),(46,97),(52,106),(n,118)]
    def via(c):
        c=arr(c); L=loc(c['R']); al=curva([(0,0),(5,3),(12,8),(17,7),(32,27),(42,27),(52,5),(n,0)],n); el=curva([(0,0),(12,1),(42,1),(54,0),(n,0)],n); pr=curva([(0,0),(5,-20),(12,-68),(17,-68),(31,72),(42,68),(53,8),(n,0)],n); R=c['R']; ax=u(np.cross(fk(R,c['H'])[:,KC['RightHand']]-fk(R,c['H'])[:,KC['RightArm']],np.array([0,1.,0]))); q=rm(ax*rad(al)[:,None])
        for o in('Arm','ForeArm','Hand'): R[:,KC['Right'+o]]=q@R[:,KC['Right'+o]]
        L=loc(R); v=rv(L[:,KC['RightForeArm']]); L[:,KC['RightForeArm']]=rm(v*(1-.45*el)[:,None]); b0=u(Pd['RightHand']-Pd['RightForeArm']); L[:,KC['RightForeArm']]=L[:,KC['RightForeArm']]@rm(b0[None]*rad(pr*.6)[:,None]); L[:,KC['RightHand']]=L[:,KC['RightHand']]@rm(b0[None]*rad(pr*.4)[:,None]); c['R']=glo(L); return dita(c,dx=[(0,RILA),(6,MORB),(12,LARGA),(18,[.05,.1,.12,.14,.16]),(32,[.12,.2,.24,.27,.3]),(42,MORB),(n,RILA)],sx=[(0,RILA),(n,RILA)])
    a=colpo('t_sorgi',tt,TUTTI,F0,6,yawfisso=999,fine=F0,nf=11,sch=0,kp=.6,ky=.8,pend=-2,dx=None,dopo=via); a=sicure(doma(a,9.)); X=fk(a['R'],a['H']); print('  mano destra',X[[8,12,20,32,42],KC['RightHand']].round(2).tolist()); finisci('sorgi',a,Q=_f0(),ev=dict(comanda=12,solleva=[18,32],libera=44))
def _palmo(s): # assi della mano a riposo: verso le dita, verso il palmo, spessore del palmo sulla pelle
    h=u(Pd[s+'HandMiddle1']-Pd[s+'Hand']); p=u(np.cross(ASSE[s],h)); D=dati(); V=D['P'].astype(float); m=(D['w'].astype(float)*np.isin(D['o'],[KT[s+'Hand']])).sum(1)>.8; q=(V[m]-Pd[s+'Hand']); a=q@h; k=(a>.04)&(a<.09); return h,p,float(np.percentile(q[k]@p,96)),float(np.linalg.norm(Pd[s+'HandMiddle1']-Pd[s+'Hand']))
def appoggia(c,s,w,lungo=.72,dentro=30.,polo=(.9,-.35,-.25)): # la mano s si posa sulla coscia dello stesso lato (superficie vera della pelle), gomito in fuori
    ap=c.get('app'); c=arr(c); T=len(c['R']); w=np.broadcast_to(np.asarray(w,float),(T,)); L0=loc(c['R']); X=fk(c['R'],c['H']); R=c['R'].copy(); g=1 if s=='Left' else -1; h,p,sp,lm=_palmo(s); A,F,Hn=[KC[s+k] for k in('Arm','ForeArm','Hand')]; a0=u(Pd[s+'ForeArm']-Pd[s+'Arm']); b0=u(Pd[s+'Hand']-Pd[s+'ForeArm']); l1,l2=np.linalg.norm(Pd[s+'ForeArm']-Pd[s+'Arm']),np.linalg.norm(Pd[s+'Hand']-Pd[s+'ForeArm']); e=INS['coscia'][s]; B0=np.stack([h,p,np.cross(h,p)],1); qu=[]
    for t in range(T):
        U,G=X[t,KC[s+'UpLeg']],X[t,KC[s+'Leg']]; d=u(G-U); n=u(np.array([0,1.,0])-d*d[1]); n=u(n+.15*g*np.cross(d,n)*-1); o=U+lungo*(G-U); k=np.linspace(.03,.20,86); z=(o+k[:,None]*n-U)@R[t,KC[s+'UpLeg']]+Pd[s+'UpLeg']; ds=_tab(e['t'],.48,.84,z,e['ax'])[0]; j=int(np.argmax(ds>0)); r=k[j]; P_=o+n*r; dd=u(Ry(np.array([0.]))[0]@d); hd=u(np.cos(rad(dentro))*d+np.sin(rad(dentro))*np.cross(n,d)*(-g)*-1); hd=u(hd-n*(hd@n)); pt=-n; B=np.stack([hd,pt,np.cross(hd,pt)],1); RH=B@B0.T; W=P_+n*(sp+.017)-hd*lm*.75
        S=X[t,A]; D=W-S; m=min(np.linalg.norm(D),(l1+l2)*.995); dn=u(D); yb=yawp(R[t:t+1,0])[0][0]; po=Ry(np.array([yb]))[0]@np.array([polo[0]*g,polo[1],polo[2]]); po=u(po-dn*(po@dn)); ca=np.clip((l1*l1+m*m-l2*l2)/(2*l1*m),-1,1); E=S+dn*l1*ca+po*l1*np.sqrt(1-ca*ca); W2=S+dn*m; va,vb=u(E-S),u(W2-E); cu=R[t,A]@a0; R[t,A]=tras(cu[None],va[None])[0]@R[t,A]; Rf=R[t,A]@(np.eye(3)); Rf=tras((Rf@b0)[None],vb[None])[0]@Rf; q=Rf.T@RH; v=Ro.from_matrix(q).as_quat(); tw=2*np.arctan2(v[:3]@b0,v[3]); tw=(tw+np.pi)%(2*np.pi)-np.pi; R[t,F]=Rf@rm((b0*tw*.55)[None])[0]; R[t,Hn]=RH; qu.append((np.linalg.norm(D)/(l1+l2),np.degrees(tw),r))
    L=loc(R); idx=[A,F,Hn]; L0[:,idx]=L0[:,idx]@rm(rv(np.swapaxes(L0[:,idx],-1,-2)@L[:,idx])*w[:,None,None]); c['R']=glo(L0); qu=np.array(qu); print('  mano appoggiata: stesura',qu[w>.9,0].min().round(2),qu[w>.9,0].max().round(2),'torsione',qu[w>.9,1].min().round(0),qu[w>.9,1].max().round(0),'raggio cm',(100*qu[w>.9,2].mean()).round(1))
    if ap: c['app']=ap
    return c
@mossa
def carezza():
    n=92; tt=[(0,6),(6,15),(13,28),(19,40),(26,50),(66,106),(73,116),(81,128),(n,142)]
    a=colpo('t_carezza',tt,dict(Left=[(0,9),(13,149)],Right=[(0,149)]),F0,7,fine=F0,nf=10,sch=0,kp=0,ky=0,dx=None,dopo=lambda c:dita(c,dx=[(0,RILA),(14,MORB),(24,APERTA),(68,APERTA),(n,RILA)],sx=[(0,RILA),(16,[.06,.05,.05,.07,.1]),(70,[.06,.05,.05,.07,.1]),(n,RILA)])); p=min(((dist_pose(a,i,j)-.02*(j-i),i,j) for i in range(26,44) for j in range(i+18,68)),key=lambda z:z[0]); print('  ciclo',p,'piu\' basso mm',(1000*basso(a)[::6]).round(0).astype(int).tolist()); a=sicure(a); a=appoggia(a,'Left',ss(11,22,np.arange(n+1))*ss(80,69,np.arange(n+1))); X=fk(a['R'],a['H']); print('  mano destra nel ciclo',X[[38,48,59],KC['RightHand']].round(2).tolist(),'sinistra',X[[38,59],KC['LeftHand']].round(2).tolist()); finisci('carezza',a,Q=muovi(F0,0,0)|dict(r=np.zeros(2)),ev=dict(tocca=24,ciclo=[p[1],p[2]],libera=80))
if __name__=='__main__': gira_mosse(MDD,sys.argv[1:])
