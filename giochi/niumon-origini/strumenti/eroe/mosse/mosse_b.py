# guardia che cammina (passi veri costruiti dalla guardia), schivate, capriola
from mosse_a import *; from lama_c import lama_via,lama_corpo
def passo_guardia(nome,ang,v,T,primo,larg=1.,inc=4.): # passo accostato: un piede va, l'altro lo segue, senza mai incrociare. ang: direzione (0 avanti, 90 verso la sua sinistra)
    d=np.array([np.sin(rad(ang)),np.cos(rad(ang))]); N=3*T; t=np.arange(N); f=(t%T)/T; sec='Right' if primo=='Left' else 'Left'; G=taglia({k:GU[k] for k in 'RHC'},0,0); c=dict(R=np.repeat(G['R'],N,0),H=np.repeat(G['H'],N,0),C=np.repeat(G['C'],N,0))
    vol=.36; att={primo:0.,sec:.46}; w2=2*np.pi # stacco di ogni piede (frazione del ciclo) e durata del volo
    s1=np.cos(w2*(f-.18)); s2=np.cos(2*w2*(f-.18)); c['H'][:,1]+=-.012+.009*s2; av=v*(t-T)/30; onda=.022*np.sin(w2*(f-.05)); c['H'][:,0]+=d[0]*(av+onda); c['H'][:,2]+=d[1]*(av+onda)
    lat={'Left':1,'Right':-1}[sec]; c['H'][:,0]+=lat*.012*s1*abs(d[1]); a=np.array([d[1],0,-d[0]]); # asse laterale rispetto al moto: rotazione positiva = si inclina in avanti lungo il moto
    lean=rm(a[None]*rad(inc+1.6*np.sin(w2*(f-.1)))[:,None]); yy=Ry(rad(3.2*np.sin(w2*(f-.05))*(1 if primo=='Left' else -1)))
    c['R'][:,KC['Hips']]=yy@c['R'][:,KC['Hips']]; R=c['R']
    for n,k in(('Spine',.4),('Spine1',.7),('Spine2',1.)): R[:,KC[n]]=rm(rv(lean)*k)@np.swapaxes(rm(rv(yy)*.8*k),-1,-2)@R[:,KC[n]]
    D_=lean@np.swapaxes(rm(rv(yy)*.8),-1,-2)
    for n in SU: R[:,KC[n]]=(D_ if n not in('Neck','Head') else rm(rv(D_)*.25))@R[:,KC[n]]
    for s,ph in(('Left',.12),('Right',.2)): # le braccia arrivano un attimo dopo
        q=rm(np.array([1.,0,0])[None]*rad(2.6*np.sin(2*w2*(f-ph)))[:,None])
        for n in('ForeArm','Hand'): R[:,KC[s+n]]=q@R[:,KC[s+n]]
        R[:,KC[s+'Hand']]=q@R[:,KC[s+'Hand']]
    app={}; anc={}; ps={}
    for s in LATI:
        g=piedi_di(G0,s); A_=[]; an={}; pp=[]; k0=int(round(att[s]*T)); n=int(round(vol*T)); st=T-n # atterra a k0+n, resta giu' st fotogrammi
        for q in range(-1,4):
            a_=k0+n+(q-1)*T; b_=k0+q*T; m=(a_+b_)/2 # meta' appoggio: il piede e' al suo posto rispetto alla radice
            if b_<0 or a_>N-1: continue
            x=np.array(g[:2]); x[0]*=larg; pos=x+d*v*(m-T)/30; an[len(A_)]=(pos[0],pos[1],g[2]); A_.append((max(a_,0),min(b_,N-1))); pp.append((b_,b_+n,.055,14 if d[1]>.3 else 8 if d[1]>-.3 else 16))
        app[s]=A_; anc[s]=an; ps[s]=[x for x in pp if x[0]>=0 and x[1]<=N-1]
    for s in LATI: # tallone che si alza (o punta, andando indietro) alla fine dell'appoggio
        for a_,b_ in app[s]:
            if b_>=N-1 and a_<=N-1-st: continue
            k=np.arange(max(a_,b_-int(.45*st)),b_+1); q=ss(b_-.5*st,b_+1,k); g=np.where(d[1]>-.3,(26 if d[1]>.3 else 15),-9)*q; ax=c['R'][k,KC[s+'Foot']][:,:,0]; W=rm(ax*rad(g)[:,None]); 
            for n in('Foot','ToeBase'): c['R'][k,KC[s+n]]=W@c['R'][k,KC[s+n]]
    e=pianta(c,app=app,anc=anc,terra=0.,passi=ps,sb=2.); o={k:e[k][T:2*T].copy() for k in 'RHC'}; ap={s:[(a-T,b-T) for a,b in app[s] if b>=T and a<2*T] for s in LATI}; r=np.stack([d[0]*v*np.arange(T)/30,d[1]*v*np.arange(T)/30,np.zeros(T)],1); salva(nome,o,r,True,v,dict(passi={s:[int(a%T) for a,b in ap[s]] for s in LATI},direzione=ang),ap)
def guardia_avanti(): passo_guardia('guardia_avanti',0,1.45,16,'Left')
def guardia_indietro(): passo_guardia('guardia_indietro',180,1.3,16,'Right',inc=2.)
def guardia_sinistra(): passo_guardia('guardia_sinistra',90,1.35,13,'Left',larg=1.08)
def guardia_destra(): passo_guardia('guardia_destra',-90,1.35,13,'Right',larg=1.08)
def _lato(nome,sp): # schivata bassa di lato: spinta, volo raso, atterraggio largo, rientro. sorgente: t_sinistra (a destra = specchio)
    k='t_sinistra'; ter=terreno(k)[1]; c=prendi(k); c['H'][:,1]-=ter
    if sp: c=specchia(c)
    n=17; t=curva([(0,37),(3,41),(5,44.5),(6.5,47.5),(8,51),(10.5,54.5),(13,58),(n,66)],n); c=campiona(c,t); g=-1 if sp else 1; av,di=('Right','Left') if sp else ('Left','Right') # av: piede dalla parte dove si va
    c=correggi(c,sch=6,kp=.8,ky=.8,lim=70); c=aggancia(c,G0,6); h0=G0['H'][0]; c['H'][:,0]=h0[0]+g*curva([(0,0),(1,.02),(2,.08),(3,.19),(4,.38),(5,.64),(6,.93),(7,1.22),(8,1.46),(9,1.62),(10,1.71),(12,1.79),(14,1.82),(n,1.84)],n); c['H'][:,2]=h0[2]+curva([(0,0),(4,.0),(9,.05),(n,.06)],n)
    k_=np.arange(n+1); c['H'][:,1]-=.05*np.sin(np.pi*np.clip(k_/5,0,1)); c['R']=rm(np.array([0,0,1.])[None]*rad(-g*8*(ss(0,3,k_)-ss(5,10,k_)))[:,None])[:,None]@c['R'] # il corpo si inclina dove va
    app={av:[(0,1),(8,n)],di:[(0,3),(11,n)]}; an={s:{0:tuple(piedi_di(G0,s))} for s in LATI}; F,T_=[KC[di+o] for o in('Foot','ToeBase')]; W=rm(c['R'][:,F,:,0]*rad(26*(ss(1,3,k_)-ss(4,8,k_)))[:,None]) # il piede che spinge si alza sulla punta
    for o in(F,T_): c['R'][:,o]=W@c['R'][:,o]
    X=fk(c['R'],c['H']); an[di][1]=(c['H'][n,0]-g*.46,X[n,KC[di+'ToeBase'],2],None)
    a=pianta(c,app=app,anc=an,terra=0.,sb=2.,clr=.02,uscita=6,passi={av:[(1,8,.05,0)],di:[(3,11,.05,0)]}); P=posa(a); b,Q=recupera(P,None,13,{di:[(0,8,.04,10)],av:[(6,12,.04,8)]},velocita(a),dx=-g*.02,dz=-.06); c,_=lama_su(attacca(a,b)); c,_=lama_via(c); finisci(nome,c,Q=Q,ev=dict(invulnerabile=[2,11],stacco=3,atterra=8,libera=15,scia=[8,13]),sig=2.5)
def schiva_sinistra(): _lato('schiva_sinistra',False)
def schiva_destra(): _lato('schiva_destra',True)
def schiva_indietro(): # balzo all'indietro raso terra: t_indietro allo specchio (piede sinistro davanti, come la guardia), cammino rivolto all'indietro
    k='t_indietro'; c=prendi(k); c['H'][:,1]-=terreno(k)[1]; c=specchia(c); n=19; p=np.array([(0,24),(3,29.5),(5,33),(8,38.5),(11,43.5),(13,47),(16,50.5),(n,54)],float); c=campiona(c,PchipInterpolator(p[:,0],p[:,1])(np.arange(n+1))); c=correggi(c,sch=8,kp=.8,ky=.8,lim=70); h0=c['H'][0].copy(); r=c['H'][:,[0,2]]-h0[[0,2]]; k_=np.arange(n+1)
    lung=np.linalg.norm(r[-1]); e=ss(2.2,12.5,k_)*.86+ss(9,n,k_)*.14; c['H'][:,0]=G0['H'][0,0]; c['H'][:,2]=G0['H'][0,2]-2.05*e; c=aggancia(c,G0,4); c['R']=rm(np.array([1.,0,0])[None]*rad(9*np.sin(np.pi*np.clip((k_-2)/10,0,1)))[:,None])[:,None]@c['R'] # busto un po' in avanti mentre va indietro
    app=dict(Right=[(0,4),(11,n)],Left=[(0,5),(13,n)]); an={s:{0:tuple(piedi_di(G0,s))} for s in LATI}; q=piedi_di(G0,'Right'); an['Right'][1]=(q[0],q[1]-1.98,q[2]); q=piedi_di(G0,'Left'); an['Left'][1]=(q[0],q[1]-1.98,q[2])
    a=pianta(c,app=app,anc=an,terra=0.,sb=2.,clr=.02,uscita=6); P=posa(a); b,Q=recupera(P,'Right',9,None,velocita(a)); c,_=lama_su(attacca(a,b)); c,_=lama_via(c,.05); finisci('schiva_indietro',c,Q=Q,ev=dict(invulnerabile=[2,12],stacco=5,atterra=11,libera=16,scia=[11,17]),sig=2.5)
def basso(c): # punto piu' basso di tutta la pelle, per fotogramma
    R=pieno(c['R'],c['C']); return np.array([pelle(R[t],c['H'][t])[0][:,1].min() for t in range(len(R))])
def fase(P,nome='corri'): # fotogramma del ciclo che somiglia di piu' alla posa P (per ripartire senza strisciare)
    c,r,d=apriF(nome); L=loc(c['R']); LP=loc(P['R'])[0]; w=PESI.copy(); w[KC['LeftUpLeg']:]*=2; e=np.degrees(np.linalg.norm(rv(np.swapaxes(L,-1,-2)@LP[None]),axis=-1)); e=np.sqrt((e*e*w).sum(1)/w.sum()); return int(e.argmin()),float(e.min())
def a_filo(c,y,bersaglio,sig=1.2): # abbassa il corpo cosi' che il punto piu' basso segua il bersaglio, senza mai affondare
    from scipy.ndimage import minimum_filter1d
    g=y-bersaglio; k=np.minimum(gau(minimum_filter1d(g,3),sig),g+.004); return k
def capriola(): # tuffo e capriola dalla corsa alla corsa: il corpo rotola a filo di terra
    k='Roll_Dodge_1'; c=prendi(k); n=23; t=curva([(0,0),(3,5),(6,10.5),(9,16.5),(12,22),(15,27.5),(18,32),(n,38)],n); c=campiona(c,t); c['H'][:,0]-=c['H'][0,0]; z=c['H'][:,2]; c['H'][:,2]=(z-z[0])*.80; k_=np.arange(n+1)
    c=liscia(c,1.,0,ossa=[KC['LeftHand'],KC['RightHand']]); c=mano(c,SPADA,PUGNO,1.); c=mano(c,None,APERTA,ss(5,8,k_)-ss(15,18,k_)); c=apri(c,.0,mx=26); w=ss(4,0,k_)+ss(n-7,n-1,k_); c=sguardo(c,.7,.7,-5,w=w,liscio=0); y=basso(c); c['H'][:,1]-=a_filo(c,y,np.interp(k_,[0,5,7,9,23],[0,0,.03,0,0]))
    app=dict(Right=[(0,3),(17,n)],Left=[(4,5),(18,20)]); a=pianta(c,app=app,terra=0.,vert=0.,clr=.0,uscita=5); y=basso(a); print('  capriola: punto piu\' basso mm',(1000*y).round(0).astype(int).tolist()); v,p=lama_v(a); print('  punta spada cm',(100*p[:,1]).round(0).astype(int).tolist()); f=fase(posa(a)); print('  fase corsa',f); a,g_=lama_via(a,.02,mx=62); print('  polso',g_.round(0)); finisci('capriola',a,o1=np.array([0,0.]),ev=dict(invulnerabile=[4,17],tuffo=6,terra=[9,16],libera=19,fase_corri=f[0]),sig=3.)
MB=dict(guardia_avanti=guardia_avanti,guardia_indietro=guardia_indietro,guardia_sinistra=guardia_sinistra,guardia_destra=guardia_destra,schiva_sinistra=schiva_sinistra,schiva_destra=schiva_destra,schiva_indietro=schiva_indietro,capriola=capriola)
def gira_mosse(M,nn):
    for n in nn or list(M):
        try:
            k_=M[n]() or [n]
            for k in k_: c,r,d=apriF(k); print(scrivi(controlla(k)),'|',str(d['eventi']),'| radice fine',r[-1].round(2).tolist(),flush=True)
        except Exception as e: import traceback; print(n,'ERRORE',traceback.format_exc()[-900:])
if __name__=='__main__': gira_mosse(MB,sys.argv[1:])
