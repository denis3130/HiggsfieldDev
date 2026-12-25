# passo 1: a quale dito appartiene ogni punto (distanza camminando sulla pelle da ogni punta) e linea di mezzo
import sys,json,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from posa2 import *; from dita2 import AX; from dita_asse import *; t0=time.time(); nuovi={}
for s in('Left','Right'):
    W=np.stack([sum(pesow(f'{s}Hand{d}{i}') for i in(1,2,3)) for d in DITA],1); HA=pesow(s+'Hand'); fam=W.sum(1)+HA; Jw=wm[I]; reg=fam>.02; T=Jw[reg[Jw].all(1)]; T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]; pal=AX[s+'pal']; H=np.array(Pd[s+'Hand'])
    e=np.unique(np.sort(np.r_[T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]],1),axis=0); l=np.linalg.norm(Pw[e[:,0]]-Pw[e[:,1]],axis=1); ar=np.zeros(ns); a_=np.linalg.norm(np.cross(Pw[T[:,1]]-Pw[T[:,0]],Pw[T[:,2]]-Pw[T[:,0]]),axis=1)/6; [np.add.at(ar,T[:,j],a_) for j in range(3)]
    tips=[]
    for di,d in enumerate(DITA): q=np.where((W[:,di]>.9)&(ar>0))[0]; dd=u(np.array(Pd[f'{s}Hand{d}4'])-np.array(Pd[f'{s}Hand{d}2'])); tips.append(q[(Pw[q]@dd).argmax()])
    A=coo_matrix((np.r_[l,l],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(ns,ns)).tocsr(); 
    for giro in range(3):
        D=dijkstra(A,indices=tips); D[:,ar==0]=np.inf; lab=np.where(np.isfinite(D.min(0)),D.argmin(0),-1); v_=[]
        for di in range(5): q=np.where((lab==di)&(D[di]<.075))[0]; dd=u(Pw[tips[di]]-Pw[np.where((lab==di)&(np.abs(D[di]-.045)<.004))[0]].mean(0)); v_.append(q[(Pw[q]@dd).argmax()])
        print('  punte spostate mm',[round(np.linalg.norm(Pw[a]-Pw[b])*1000,1) for a,b in zip(tips,v_)]); tips=v_
    E=e[(lab[e]>=0).all(1)]; dv=lab[E[:,0]]!=lab[E[:,1]]; 
    for a in range(5):
        for b in range(a+1,5):
            k=dv&(((lab[E]==[a,b]).all(1))|((lab[E]==[b,a]).all(1))); 
            if k.any(): x=D[:,E[k,0]].min(0)*1000; print(s[0],DITA[a],DITA[b],'confine: distanza dalla punta mm min',round(x.min(),1),'5%',round(np.percentile(x,5),1),'mediana',round(np.median(x),1),'spigoli',int(k.sum()),'vicino alla punta (<50mm)',int((x<50).sum()))
    G={}; gg=np.arange(.012,.115,.002)
    for di,d in enumerate(DITA):
        c=[];ra=[]
        for x in gg: k=(np.abs(D[di]-x)<.0016)&(ar>0)&(lab==di); p=Pw[k]; w=ar[k]; m=(p*w[:,None]).sum(0)/w.sum(); c.append(m); ra.append((np.linalg.norm(p-m,axis=1)*w).sum()/w.sum())
        c=np.array(c); ra=np.array(ra); r0=np.median(ra[4:14]); lim=np.where(ra>r0*1.28)[0]; lim=lim[lim>14]; w0=gg[lim[0]] if len(lim) else .08; k=(gg<w0-.002)&(ra<r0*1.22); f=[np.polyfit(gg[k],c[k][:,j],3) for j in range(3)]; q_=np.stack([np.polyval(f[j],np.linspace(gg[k][0],gg[k][-1],40)) for j in range(3)],1); a=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q_,axis=0),axis=1))]+(Pw[tips[di]]-q_[0])@u(q_[0]-q_[4]); G[d]=(Pw[tips[di]],q_,a,r0); print(s[0],d,'libero mm',round(a[-1]*1000,1),'raggio',round(r0*1000,1),'raggi',' '.join(f'{v*1000:.0f}' for v in ra[::3]))
    nuovi[s]=dict(G=G,dom=np.where(D.min(0)<.075,lab,-1),lab=lab,D=D,W=W,HA=HA,fam=fam,T=T,e=e,H=H,pal=pal,ar=ar)
np.save('mani_passo1.npy',nuovi,allow_pickle=True); print(round(time.time()-t0,1))
