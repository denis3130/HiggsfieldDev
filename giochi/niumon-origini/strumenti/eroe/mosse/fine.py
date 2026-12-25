# salvataggio nel formato del gioco, controlli con i numeri, fogli con la pelle vera
from cicli import *; import os
G='/tmp/claude-0/s/894799763055/scratchpad/eroe/mosse_n/gioco/'; OSS_L=np.array(CO)
def amplifica(c,ossa,f,per=True): # esagera l'oscillazione attorno alla media
    c=copia({k:v for k,v in c.items() if isinstance(v,np.ndarray)}); L=loc(c['R'])
    for o in ossa: b=KC[o]; M=Ro.from_matrix(L[:,b]).mean().as_matrix(); L[:,b]=M@rm(rv(M.T@L[:,b])*f)
    c['R']=glo(L); return c
def stendi(c,f,med=0.,piede=.5): # passo piu' lungo: ruota tutta la gamba attorno all'anca (ginocchio invariato)
    c=copia({k:v_ for k,v_ in c.items() if isinstance(v_,np.ndarray)}); R=c['R']; X=fk(R,c['H'])
    for s in LATI: U,L,F,T_=[KC[s+k] for k in('UpLeg','Leg','Foot','ToeBase')]; d=X[:,F]-X[:,U]; ph=np.arctan2(d[:,2],-d[:,1]); dl=(f-1)*(ph-rad(med)); D=Rx(-dl); De=Rx(-dl*piede); R[:,U]=D@R[:,U]; R[:,L]=D@R[:,L]; R[:,F]=De@R[:,F]; R[:,T_]=De@R[:,T_]
    return c
def vstella(c,app): # velocita' che fa stare fermi i piedi negli appoggi dati (ciclo sul posto)
    T=len(c['R']); X=fk(c['R'],c['H']); r=[]
    for s in LATI:
        for a,b in app[s]: i=np.arange(a,b+1)%T; z=X[i,KC[s+'ToeBase'],2]; r.append(-np.polyfit(np.arange(len(i)),z,1)[0]*30)
    return r
def salva(nome,c,root=None,giro=False,vel=0.,ev=None,app=None):
    T=len(c['R']); root=np.zeros((T,3)) if root is None else np.asarray(root,float); Y=Ry(-root[:,2]); R=Y[:,None]@c['R']; B=np.einsum('tij,tj->ti',Y,c['H']-np.stack([root[:,0],0*root[:,0],root[:,1]],1)); app=app or c.get('app') or {'Left':[],'Right':[]}
    P=np.zeros((T,2))
    for k,s in enumerate(LATI):
        for a,b in app[s]: P[max(a,0):b+1,k]=1
    P=np.clip(gau(P,.7,giro)*1.0,0,1); C=np.clip(gau(c['C'],1.5,giro),0,1); X=fk(c['R'],c['H']); q=np.min([suola(s,c['R'][:,KC[s+'Foot']],X[:,KC[s+'Foot']],c['R'][:,KC[s+'ToeBase']],X[:,KC[s+'ToeBase']])[...,1].min(1) for s in LATI],0)
    np.savez_compressed(G+nome+'.npz',Q=quat(R).astype(np.float32),bacino=B.astype(np.float32),radice=root.astype(np.float32),dita=C.astype(np.float32),piedi=P.astype(np.float32),quota=q.astype(np.float32),giro=np.array(bool(giro)),vel=np.float32(vel),fps=np.int32(30),ossa=OSS_L,eventi=np.array(json.dumps(ev or {})),appoggi=np.array(json.dumps({s:[[int(a),int(b)] for a,b in app[s]] for s in LATI})))
def apriF(nome): # dal file al mondo
    d=np.load(G+nome+'.npz'); r=d['radice'].astype(float); R=Ro.from_quat(d['Q'].reshape(-1,4)).as_matrix().reshape(-1,NB,3,3); Y=Ry(r[:,2]); H=np.einsum('tij,tj->ti',Y,d['bacino'].astype(float))+np.stack([r[:,0],0*r[:,0],r[:,1]],1); return dict(R=Y[:,None]@R,H=H,C=d['dita'].astype(float)),r,d
def fuori(p,c): # distanza di c dal contorno convesso dei punti di contatto (0 se il perno e' dentro l'area che tocca)
    from scipy.spatial import ConvexHull
    if len(p)<4 or np.linalg.matrix_rank(p-p.mean(0),tol=1e-3)<2: return max(0.,np.linalg.norm(p-c,axis=1).min()-.01)
    h=p[ConvexHull(p).vertices]; a=h; b=np.roll(h,-1,0); e=b-a; n=np.stack([e[:,1],-e[:,0]],1); 
    if ((c-a)*n).sum(1).max()<=0: return 0.
    t=np.clip(((c-a)*e).sum(1)/(e*e).sum(1),0,1); return float(np.linalg.norm(a+t[:,None]*e-c,axis=1).min())
def controlla(nome,braccia=True):
    c,r,d=apriF(nome); T=len(c['R']); giro=bool(d['giro']); X=fk(c['R'],c['H']); app=json.loads(str(d['appoggi'])); o=dict(nome=nome,T=T,s=round(T/30,2),vel=round(float(d['vel']),2),giro=giro); sl=0; av=0; sotto=0; sopra=0; volo=9; kn=[]; ks=0
    for k,s in enumerate(LATI):
        F,T_=KC[s+'Foot'],KC[s+'ToeBase']; S=suola(s,c['R'][:,F],X[:,F],c['R'][:,T_],X[:,T_]); y=S[...,1].min(1); m=np.zeros(T,bool)
        for a,b in app[s]:
            a,b=max(a,0),min(b,T-1); m[a:b+1]=True; Z=S[a:b+1]; tt=0
            for i in range(b-a): # moto rigido piano della suola tra due fotogrammi: quanto si muove il punto che si muove meno (il perno), dentro l'area di contatto
                lo=(Z[i,:,1]<.004)&(Z[i+1,:,1]<.004)
                if lo.sum()<1: continue
                p=Z[i][lo][:,[0,2]]; q=Z[i+1][lo][:,[0,2]]; dd=np.linalg.norm(q-p,axis=1); v_=dd.min()
                if lo.sum()>2:
                    p0,q0=p.mean(0),q.mean(0); e=p-p0; g=q-q0; an=np.arctan2((e[:,0]*g[:,1]-e[:,1]*g[:,0]).sum(),(e*g).sum()); 
                    if abs(an)>.004: A_=np.array([[np.cos(an)-1,-np.sin(an)],[np.sin(an),np.cos(an)-1]]); c0=p0-np.linalg.solve(A_,q0-p0); v_=min(v_,fuori(p,c0)*abs(an))
                tt+=v_
            sl=max(sl,tt); G_=X[a:b+1,T_][:,[0,2]]; av=max(av,float(np.linalg.norm(G_-np.median(G_,0),axis=1).max()))
        sotto=min(sotto,y.min()); sopra=max(sopra,y[m].max() if m.any() else 0); volo=min(volo,y[~m].min() if (~m).any() else 9); a=X[:,KC[s+'Leg']]-X[:,KC[s+'UpLeg']]; b=X[:,F]-X[:,KC[s+'Leg']]; kn.append(np.degrees(np.arccos(np.clip((u(a)*u(b)).sum(1),-1,1))))
    o.update(scivola_cm=round(100*sl,2),avamp_cm=round(100*av,1),sotto_mm=round(-1000*sotto,1),sopra_mm=round(1000*sopra,1),ginocchio=(int(np.min(kn)),int(np.max(kn))))
    L=loc(c['R']); n=len(L); ix=lambda k:(np.arange(n)+k)%n if giro else np.clip(np.arange(n)+k,0,n-1); Lt=np.swapaxes(L,-1,-2); W={k:np.degrees(rv(Lt@L[ix(k)])) for k in(-2,-1,1,2)}; e=np.linalg.norm((-W[-2]+4*W[-1]+4*W[1]-W[2])/6,axis=2); vm=np.linalg.norm(W[1],axis=2)
    if not giro: e[:2]=0; e[-2:]=0; vm[-1]=0
    e[:,[KC['LeftToeBase'],KC['RightToeBase']]]*=.5; i=np.unravel_index(e.argmax(),e.shape); o['guizzo']=(round(float(e[i]),1),CO[i[1]],int(i[0])); o['giro_max']=(int(vm.max()),CO[int(vm.max(0).argmax())])
    if giro: q=np.concatenate([e[-2:],e[:2]]).max(); o['cucitura']=(round(float(q),2),round(float(np.delete(e,[0,1,n-2,n-1],0).max()),2)); hv=np.diff(np.concatenate([d['bacino'][-2:],d['bacino'][:3]]),axis=0); o['cuc_bacino_mm']=round(float(1000*np.linalg.norm(np.diff(hv,axis=0),axis=1).max()),1)
    o['bacino_xz_cm']=round(float(100*np.abs(d['bacino'][:,[0,2]]).max()),1)
    if braccia: D=distanze(c,testa=False)[0]; o['braccia_mm']=tuple(int(x) for x in (1000*D.min(0)).round())
    return o
def scrivi(o): return f"{o['nome']:18s} {o['T']:3d}f {o['s']:.2f}s v{o['vel']:.2f} scivola {o['scivola_cm']}cm (avampiede {o['avamp_cm']}) sotto {o['sotto_mm']} sopra {o['sopra_mm']}mm ginocchio {o['ginocchio']} guizzo {o['guizzo']} max {o['giro_max']} braccia {o.get('braccia_mm')} bacino xz {o.get('bacino_xz_cm')}cm"+(f" cucitura {o['cucitura']} bacino {o['cuc_bacino_mm']}mm" if 'cucitura' in o else '')
ARMATE=('guardia','combo','affondo','colpo','montante','giudizio','para','estrae','schiva','capriola')
