# capelli lunghi mossi: ciocche guida che scendono dalla riga, scivolano su testa e stoffa, poi migliaia di capelli per ciocca
def capelli_lunghi(ostacoli,NG=3000,NF=36,LU=440,seme=4):
    rg=np.random.default_rng(seme); w=A['capel']**1.2*(can[:,1]>655)*(1+3.5*np.exp(-((can[:,0]-9)/5)**2)*(can[:,2]>-10)); p,no,ii=semina(w,NG); cn=can[fc[ii,0]]
    allV=[co[np.abs(can[:,1]-640)<330]]; 
    k=(can[:,1]>380); ff=fc[k[fc].all(1)]; u_,i_=np.unique(ff,return_inverse=True); VV=[co[u_]]; FF=[i_.reshape(-1,4)]; n0=len(u_)
    for P_,F_ in ostacoli: VV.append(P_); FF.append(np.asarray(F_)+n0); n0+=len(P_)
    bt=BVHTree.FromPolygons(np.concatenate(VV).tolist(),np.concatenate(FF).tolist())
    riga=9.; sg=np.where(p[:,0]>riga,1.,-1.); ns_=64; st=LU*rg.uniform(.86,1.05,NG)/ns_
    alto=ss(700,800,cn[:,1]); strato=2.+rg.random(NG)**1.3*6.5*(.35+.65*alto)      # volume: ogni ciocca viaggia alla sua distanza
    fr_=ss(20,75,cn[:,2]); av=(p[:,2]>-22+18*N3(cn,40,55)).astype(float)                                # quelle davanti scendono davanti alle spalle
    d=no*.55+np.c_[sg*.75,.10+0*sg,-.42*fr_-.1]; d/=np.linalg.norm(d,axis=1,keepdims=True)
    P_=np.zeros((NG,ns_+1,3)); P_[:,0]=p-no*.6; cur=p.copy(); fase=rg.uniform(0,2*np.pi,NG); f2=N3(cn,48,50)*2.0
    for s in range(1,ns_+1):
        q=s/ns_; g=np.c_[sg*(.20*np.exp(-q*6)-.16*ss(.16,.34,q)*(1-ss(.36,.5,q))+.05*ss(.5,.8,q)),-np.ones(NG),(-.30*np.exp(-q*9)*fr_+.50*av*ss(.16,.38,q)*(1-ss(.50,.70,q))-.45*(1-av)*ss(.12,.35,q))]; g/=np.linalg.norm(g,axis=1,keepdims=True)
        a=.17+.16*q; d=d*(1-a)+g*a; d/=np.linalg.norm(d,axis=1,keepdims=True); cur=cur+d*st[:,None]
        for j in range(NG):
            h=bt.find_nearest(Vector(cur[j]),60)
            if h[0] is None: continue
            n_=np.array(h[1]); v=cur[j]-np.array(h[0]); ds=v@n_; m_=strato[j]*min(1,.25+s/7)+1.0
            if h[2]<14 and h[3]<60 and ds<m_ or (ds<m_ and h[3]<m_):
                cur[j]+=n_*(m_-ds); dn=d[j]@n_
                if dn<0: d[j]-=n_*dn*.9; d[j]/=np.linalg.norm(d[j])+1e-9
        P_[:,s]=cur
    P_=np.stack([G(P_[...,k],(0,1.3),mode='nearest') for k in range(3)],-1); P_[:,0]=p-no*.6
    # onde morbide, in fase tra ciocche vicine
    t=np.linspace(0,1,ns_+1); tg=np.gradient(P_,axis=1); tg/=np.linalg.norm(tg,axis=2,keepdims=True)+1e-9; ou=np.zeros_like(P_); ou[...,0]=sg[:,None]*.8; ou[...,2]=.6; la=np.cross(tg,ou); la/=np.linalg.norm(la,axis=2,keepdims=True)+1e-9; ou=np.cross(la,tg)
    ph=f2[:,None]+t[None]*LU/118*2*np.pi*(1+.05*N3(cn,48,51)[:,None]); am=(9.5*ss(.25,.70,t))[None]*(1+.25*N3(cn,20,52)[:,None])
    P_=P_+la*(np.sin(ph)*am)[...,None]+ou*((np.cos(ph)*.55+.55)*am)[...,None]
    # capelli veri attorno a ogni ciocca
    n=NG*NF; g_=np.repeat(np.arange(NG),NF); ra=np.sqrt(rg.random(n))*1.0; an=rg.uniform(0,2*np.pi,n); punta=rg.uniform(.80,1.0,n)
    la_,ou_=la[g_],ou[g_]; R0_=(5.2*(1-ss(0,.35,t))+2.7*ss(0,.35,t)+1.6*ss(.6,1,t))[None]; tw=an[:,None]+t[None]*rg.normal(0,1.6,n)[:,None]
    fr=rg.normal(0,1,(n,2))[:,None]*np.c_[ss(.1,1,t),ss(.1,1,t)][None]*1.7; vol=(rg.random(n)<.05)[:,None]*1.; 
    X_=P_[g_]+la_*(np.cos(tw)*ra[:,None]*R0_+fr[...,0]*(1+3*vol))[...,None]+ou_*(np.sin(tw)*ra[:,None]*R0_*.6+np.abs(fr[...,1])*(1+3*vol))[...,None]
    # radice: ogni capello parte dalla pelle
    kd=cKDTree(co[(A['capel']>.25)]); cc_=co[(A['capel']>.25)]; dd,jj=kd.query(X_[:,0]); X_[:,0]=cc_[jj]+rg.normal(0,.35,(n,3)); X_[:,1]=.5*X_[:,1]+.5*(X_[:,0]+X_[:,2])/2
    tt=t[None]*punta[:,None]*ns_; i0=np.clip(tt.astype(int),0,ns_-1); f_=(tt-i0)[...,None]; ix=np.arange(n)[:,None]; X_=X_[ix,i0]*(1-f_)+X_[ix,i0+1]*f_
    X_=X_[:,::2]; t2=t[::2]; mc=bpy.data.materials.new('capelli'); mc.use_nodes=True; nt=mc.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); hb=nt.nodes.new('ShaderNodeBsdfHairPrincipled'); hb.parametrization='MELANIN'
    for k_,v_ in (('Melanin',.80),('Melanin Redness',.42),('Roughness',.26),('Radial Roughness',.34),('Random Color',.35),('Random Roughness',.2),('IOR',1.5)):
        if k_ in hb.inputs: hb.inputs[k_].default_value=v_
    nt.links.new(hb.outputs[0],o.inputs[0]); hairN('capelli lunghi',X_,rg.uniform(.034,.050,n)[:,None]*(1-.75*t2**4)[None],mc); print('capelli',n,time.time()-T0)
