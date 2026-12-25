# piedi piantati: contatti, ancore, suola a terra, gambe con IK, bacino che scende se serve
from base import *; from scipy.ndimage import maximum_filter1d
def _suole():
    d=dati(); P=d['P'].astype(float); Z=d['Z']; o,w=d['o'],d['w'].astype(float); S={}
    for s in LATI:
        i=np.flatnonzero((Z==4)&(P[:,0]>0 if s=='Left' else P[:,0]<0)&(P[:,1]<.03)); wt=(w[i]*(o[i]==KT[s+'ToeBase'])).sum(1); q=P[i]; k=np.unique(np.concatenate([np.unique((q[:,[0,2]]/.012).round(),axis=0,return_index=True)[1]]+[np.array([np.argmin(q@v)]) for v in([0,1,.3],[0,1,-.3],[0,1,-1],[0,1,.8],[.5,1,0],[-.5,1,0],[0,1,0],[0,0,1],[0,0,-1])])); S[s]=dict(P=q[k],wt=wt[k]/np.maximum(wt[k]+(w[i[k]]*(o[i[k]]!=KT[s+'ToeBase'])).sum(1),1e-9))
    return S
SUO=_suole(); PF={s:Pd[s+'Foot'] for s in LATI}; PT={s:Pd[s+'ToeBase'] for s in LATI}; HT={s:PT[s][1] for s in LATI}; TAL={s:np.array([PF[s][0]*.96,.0045,-.088]) for s in LATI}; PUN={s:np.array([PT[s][0]*1.02,.0,.105]) for s in LATI}
def suola(s,RF,XF,RT,XT): # punti veri della suola [T,n,3]
    q=SUO[s]; a=XF[:,None]+(q['P']-PF[s])@np.swapaxes(RF,-1,-2); b=XT[:,None]+(q['P']-PT[s])@np.swapaxes(RT,-1,-2); w=q['wt'][None,:,None]; return a*(1-w)+b*w
def punti(s,R,X): F,T_=KC[s+'Foot'],KC[s+'ToeBase']; return X[:,F]+(TAL[s]-PF[s])@np.swapaxes(R[:,F],-1,-2),X[:,T_]+(PUN[s]-PT[s])@np.swapaxes(R[:,T_],-1,-2) # tallone, avampiede
def tratti(m,buco=2,corto=3,per=False):
    m=m.copy(); T=len(m)
    for val,n in((False,buco),(True,corto-1)): # chiude i buchi, toglie i tratti corti
        i=0
        while i<T:
            if m[i]==val:
                j=i
                while j+1<T and m[j+1]==val: j+=1
                if j-i+1<=n and i>0 and j<T-1: m[i:j+1]=not val
                i=j+1
            else: i+=1
    r=[]; i=0
    while i<T:
        if m[i]:
            j=i
            while j+1<T and m[j+1]: j+=1
            r.append((i,j)); i=j+1
        else: i+=1
    return r
def contatti(c,h=.035,v=.45,fps=30,terra=None): # -> intervalli per piede, quota di terra stimata; ogni piede ha la sua quota di base (il ricalco puo' lasciarne uno piu' alto)
    X=fk(c['R'],c['H']); T=len(X); q={s:punti(s,c['R'],X) for s in LATI}; m=np.minimum.reduce([q[s][i][:,1] for s in LATI for i in(0,1)]); terra=np.percentile(m,25) if terra is None else terra; o={}
    for s in LATI:
        k=np.zeros(T,bool); V=[np.linalg.norm(np.gradient(gau(p,.7),axis=0),axis=1)*fps if T>2 else np.zeros(T) for p in q[s]]; lento=np.minimum(*V)<.28; hh=np.minimum(q[s][0][:,1],q[s][1][:,1])-terra; z=lento&(hh<.12); base=np.percentile(hh[z],35) if z.sum()>2 else 0.; base=np.clip(base,-.03,.10)
        for p,ve in zip(q[s],V): k|=(p[:,1]-terra-base<h)&(ve<v)
        o[s]=tratti(k)
    return o,terra
def piatto(s,a,psi,th,toe): # piede in appoggio: ancora (x,z) dell'articolazione delle dita, yaw, pendenza (>0 tallone su)
    T=len(psi); Y=Ry(psi); RF=Y@Rx(th); W=np.stack([a[:,0],np.full(T,HT[s]),a[:,1]],1); su=np.degrees(th)
    ecc=np.maximum(0,su-52); RT=np.where((th>=0)[:,None,None],Y@Rx(rad(ecc)),RF@Rx(toe)); XF=W-(PT[s]-PF[s])@np.swapaxes(RF,-1,-2); Wh=W+(TAL[s]-PT[s])@np.swapaxes(Y,-1,-2); XH=Wh-(TAL[s]-PF[s])@np.swapaxes(RF,-1,-2); XF=np.where((th>=0)[:,None],XF,XH)
    XT=XF+(PT[s]-PF[s])@np.swapaxes(RF,-1,-2); y=suola(s,RF,XF,RT,XT)[...,1].min(1); XF=XF-np.stack([0*y,y,0*y],1); return RF,XF,RT
def ik(c,R0,X0,s,A,RF,RT): # gamba a due ossa verso la caviglia A; piano del ginocchio dalla sorgente
    R=c['R']; U,L,F,T_=[KC[s+k] for k in('UpLeg','Leg','Foot','ToeBase')]; X=fk(R,c['H']); J=X[:,U]; l1,l2=np.linalg.norm(QC[L]-QC[U]),np.linalg.norm(QC[F]-QC[L]); D=A-J; n=np.linalg.norm(D,axis=1); m=np.minimum(n,(l1+l2)*.9985); dn=D/n[:,None]; 
    l0=X0[:,F]-X0[:,U]; d0=u(l0); e=X0[:,L]-X0[:,U]; e=e-d0*(e*d0).sum(1,keepdims=True); M=tras(d0,dn); e0=np.einsum('tij,tj->ti',M,e); e1=np.einsum('tij,tj->ti',M,R0[:,U,:,2]); e1=u(e1-dn*(e1*dn).sum(1,keepdims=True)); w=ss(.012,.045,np.linalg.norm(e0,axis=1))[:,None]; e0=u(e0); e0=np.where((e0*e1).sum(1,keepdims=True)<-.2,e1,e0); po=u(e0*w+e1*(1-w)); po=u(po-dn*(po*dn).sum(1,keepdims=True))
    ca=np.clip((l1*l1+m*m-l2*l2)/(2*l1*m),-1,1); G=J+dn*(l1*ca)[:,None]+po*(l1*np.sqrt(1-ca*ca))[:,None]; Af=J+dn*m[:,None]
    a0=np.einsum('tij,j->ti',R0[:,U],QC[L]-QC[U]); b0=np.einsum('tij,j->ti',R0[:,L],QC[F]-QC[L]); R[:,U]=tras(a0,G-J)@R0[:,U]; R[:,L]=tras(b0,Af-G)@R0[:,L]; R[:,F]=RF; R[:,T_]=RT; return Af
def rotola(s,RF,XF,RT,i0): # corregge l'ancora fotogramma per fotogramma: il punto della suola che tocca non striscia mai
    XF=XF.copy(); XT=XF+np.einsum('tij,j->ti',RF,PT[s]-PF[s]); S=suola(s,RF,XF,RT,XT); n=len(XF); d=np.zeros((n,3))
    for verso in(1,-1):
        for k in range(i0+verso,n if verso>0 else -1,verso):
            p=k-verso; w=np.exp(-np.maximum(S[k,:,1],0)/.0022-np.maximum(S[p,:,1],0)/.0022)+1e-12; e=(S[k]-S[p])*np.array([1,0,1]); d[k]=d[p]-(e*w[:,None]).sum(0)/w.sum()
    return XF+d
def volo_(n,da,ma,db,mb,tau=1.7): # offset (relativo al bacino) nel volo: torna alla sorgente a meta' se c'e' tempo, code brevi per la continuita' della velocita'
    x=np.arange(1,n)[:,None]; L=n if n<=8 else max(8,.65*n); tau=min(tau,n/5); return da*(1-ss(0,L,x))+db*ss(n-L,n,x)+ma*x*np.exp(-x/tau)-mb*(n-x)*np.exp(-(n-x)/tau)
LL={s:float(np.linalg.norm(QC[KC[s+'Leg']]-QC[KC[s+'UpLeg']])+np.linalg.norm(QC[KC[s+'Foot']]-QC[KC[s+'Leg']])) for s in LATI}
def pianta(c,app=None,anc=None,h=.035,v=.45,terra=None,lm=.9935,morb=.95,yawfisso=9,d1=3.5,d2=11,sb=3.,alza=0.,quiet=True,clr=.006,uscita=8,vert=1.,passi=None,piatti=None,perno=0.): # perno = gradi di tallone alzato quando il piede a terra gira su se stesso. passi={'Left':[(a,b,alto,gradi)]} arco in piu' nel volo tra a e b. piedi puliti. anc={'Left':{i:(x,z,yaw)}}: ancora imposta all'appoggio i (-1 = ultimo)
    c=copia({k:v_ for k,v_ in c.items() if isinstance(v_,np.ndarray)}); T=len(c['R'])
    if app is None or terra is None: auto,ter=contatti(c,h,v,terra=terra)
    else: auto,ter={},terra
    app=dict(auto) if app is None else {s:(app[s] if app.get(s) is not None else auto[s]) for s in LATI}; anc=anc or {}; c['H'][:,1]-=ter; R0=c['R'].copy(); H0=c['H'].copy(); X0=fk(R0,H0); fin={}; wy=np.zeros(T); dy=np.zeros(T); peso={}; dat={}
    for s in LATI: # 1. appoggi: suola a terra, ancora ferma
        F,T_=KC[s+'Foot'],KC[s+'ToeBase']; SF,SR,ST=X0[:,F],R0[:,F],R0[:,T_]; lt=rv(np.swapaxes(SR,-1,-2)@ST)[:,0]; lt=np.clip(lt,rad(-50),rad(18)); psi,pen=yawp(SR); th=-pen; sel=np.zeros(T,bool); CF=SF.copy(); CR=SR.copy(); CT=SR@Rx(lt); tal,av=punti(s,R0,X0); A_={(i%len(app[s])):w for i,w in anc.get(s,{}).items()} if app[s] else {}
        for i,(a,b) in enumerate(app[s]):
            k=np.arange(a,b+1); p=np.unwrap(psi[k]); t_=th[k]; t2=t_*ss(rad(d1),rad(d2),np.abs(t_)); flat=np.exp(-(np.degrees(np.abs(t_))/9)**2)+1e-3
            if i in A_ and A_[i][2] is not None: p=np.full(len(k),A_[i][2]) if np.degrees(np.ptp(p))<yawfisso else disp(p,1.2)+(np.angle(np.exp(1j*(A_[i][2]-p[0])))*(1-ss(0,min(8,len(k)-1),k-a)) if a==0 else np.angle(np.exp(1j*(A_[i][2]-p[-1])))*ss(-min(8,len(k)-1),0,k-b) if b==T-1 else 0)
            elif np.degrees(np.ptp(p))<yawfisso: p=np.full(len(k),(p*flat).sum()/flat.sum())
            else: p=gau(p,1.2)
            t2=t2*(1-(piatti or {}).get(s,{}).get(i,0))
            if perno and len(k)>3:
                al=gau(ss(rad(2.2),rad(8),np.abs(np.gradient(p))),1.); al=al*(ss(0,3,k-a) if i in A_ and a==0 else 1)*(ss(0,3,b-k) if i in A_ and b==T-1 else 1); t2=t2*(1-al)+np.maximum(t2,rad(perno))*al
            pd=X0[k,T_][:,[0,2]]; ph=(tal[k]+np.einsum('tij,j->ti',Ry(p),PT[s]-TAL[s]))[:,[0,2]]; q=np.where((t2<0)[:,None],ph,pd); ce=np.exp(-((k-(a+b)/2)/max((b-a)*.35,1))**2)*(flat+.15); an=(q*ce[:,None]).sum(0)/ce.sum()
            if i in A_: an=np.array(A_[i][:2],float)
            RF,XF,RT=piatto(s,np.repeat(an[None],len(k),0),p,t2,np.clip(lt[k],rad(-10),rad(10))); XF=rotola(s,RF,XF,RT,0 if i in A_ and a==0 else len(k)-1 if i in A_ and b==T-1 else int(np.argmax(flat*(1-.01*np.abs(k-(a+b)/2)/max(b-a,1))))); CF[k]=XF; CR[k]=RF; CT[k]=RT; sel[k]=True
        dat[s]=(SF,SR,lt); fin[s]=[CF,CR,CT]; peso[s]=sel.astype(float); wy+=sel; dy+=sel*(CF-SF)[:,1]
    ok=wy>0 # 2. bacino: segue in altezza i piedi a terra, piu' basso se una gamba a terra si stenderebbe troppo
    if ok.any(): q=np.interp(np.arange(T),np.flatnonzero(ok),(dy/np.maximum(wy,1))[ok]); c['H'][:,1]+=vert*(disp(q,sb) if T>8 else q)
    c['H'][:,1]+=alza; tot=np.zeros(T)
    for _ in range(4):
        X=fk(c['R'],c['H']); giu=np.zeros(T)
        for s in LATI: Lm=lm*LL[s]; D=X[:,KC[s+'UpLeg']]-fin[s][0]; hz=np.hypot(D[:,0],D[:,2]); g=D[:,1]-np.sqrt(np.maximum(Lm**2-np.minimum(hz,Lm*.98)**2,0)); giu=np.maximum(giu,np.where(peso[s]>0,g,0))
        if giu.max()<5e-4: break
        k=np.maximum(giu,gau(maximum_filter1d(giu,5),1.8)); c['H'][:,1]-=k; tot+=k
    HO=c['H']-H0; c['giu']=tot
    for s in LATI: # 3. volo: offset relativo al bacino che sfuma, mai sotto terra
        F=KC[s+'Foot']; SF,SR,lt=dat[s]; CF,CR,CT=fin[s]; sel=peso[s]>0; SH=SF+HO; ap=app[s]; Z_=np.concatenate([CF-SH,rv(CR@np.swapaxes(SR,-1,-2)),(rv(np.swapaxes(CR,-1,-2)@CT)[:,0]-lt)[:,None]],1); Z_[~sel]=0
        if ap:
            for (a0,a1),(b0,b1) in zip(ap[:-1],ap[1:]):
                if b0-a1>1: Z_[a1+1:b0]=volo_(b0-a1,Z_[a1],Z_[a1]-Z_[a1-1] if a1>a0 else 0*Z_[a1],Z_[b0],Z_[b0+1]-Z_[b0] if b1>b0 else 0*Z_[b0])
            a,b=ap[0]
            if a>0: x=np.arange(a,0,-1)[:,None]; m=(Z_[a+1]-Z_[a]) if b>a else 0*Z_[a]; Z_[:a]=Z_[a]*(1-ss(0,min(uscita,a),x))-m*x*np.exp(-x/1.4)*(1-x/a)
            a,b=ap[-1]
            if b<T-1: x=np.arange(1,T-b)[:,None]; m=(Z_[b]-Z_[b-1]) if b>a else 0*Z_[b]; Z_[b+1:]=Z_[b]*(1-ss(0,uscita,x))+m*x*np.exp(-x/1.4)
        for a,b,alt,gr,*la in (passi or {}).get(s,[]): x=np.arange(a+1,b); q=(x-a)/(b-a); Z_[x,1]+=alt*np.sin(np.pi*q**.8); Z_[x,0]+=(la[0] if la else 0.)*np.sin(np.pi*q)**1.3; Z_[x,3:6]+=(np.array([1.,0,0])@np.swapaxes(Ry(yawp(SR[x])[0]),-1,-2))*(rad(gr)*(np.sin(np.pi*np.minimum(q/.6,1))-.45*np.sin(np.pi*np.maximum((q-.5)/.5,0))))[:,None]
        CF=np.where(sel[:,None],CF,SH+Z_[:,:3]); CR=np.where(sel[:,None,None],CR,rm(Z_[:,3:6])@SR); CT=np.where(sel[:,None,None],CT,CR@Rx(np.clip(lt+Z_[:,6],rad(-55),rad(20))))
        for _ in range(2): # limite morbido di stesura nel volo, poi suola sopra terra
            X=fk(c['R'],c['H']); Lm=lm*LL[s]; D=CF-X[:,KC[s+'UpLeg']]; n=np.linalg.norm(D,axis=1); n0=np.linalg.norm(X0[:,F]-X0[:,KC[s+'UpLeg']],axis=1); La=np.maximum(morb*LL[s],np.minimum(n0,Lm*.999)-.004); nm=np.where(n>La,Lm-(Lm-La)*np.exp(-(n-La)/np.maximum(Lm-La,1e-4)),n); CF=np.where(sel[:,None],CF,X[:,KC[s+'UpLeg']]+D*(nm/n)[:,None])
            XT=CF+np.einsum('tij,j->ti',CR,PT[s]-PF[s]); y=suola(s,CR,CF,CT,XT)[...,1].min(1); dist=np.array([min([abs(t-e) for ab in ap for e in ab] or [9]) for t in range(T)]); need=np.where(sel,0,np.maximum(0,clr*ss(0,3,dist)-y)); CF[:,1]+=np.maximum(need,gau(maximum_filter1d(need,3),1.)*(~sel))
        ik(c,R0,X0,s,CF,CR,CT); X=fk(c['R'],c['H']); c.setdefault('mod',{})[s]=100*np.linalg.norm((X[:,F]-c['H'])-(X0[:,F]-H0),axis=1)
    c['P']=np.stack([peso[s] for s in LATI],1); c['app']=app; c['terra']=ter
    if not quiet: print('  terra',round(ter,3),'appoggi S',app['Left'],'D',app['Right'],'bacino giu max cm',round(100*tot.max(),1),'piede spostato max',[int(c['mod'][s].max()) for s in LATI])
    return c
def ciclo3(c,passo,f): # lavora su tre giri di fila e tiene quello in mezzo
    T=len(c['R']); d=dict(R=np.concatenate([c['R']]*3),H=np.concatenate([c['H']+np.asarray(passo)*(k-1) for k in range(3)]),C=np.concatenate([c['C']]*3)); d=f(d); d['mod']={s:v[T:2*T] for s,v in d['mod'].items()} if 'mod' in d else {}; return {k:(v[T:2*T].copy() if isinstance(v,np.ndarray) and len(v)==3*T else v) for k,v in d.items()}
