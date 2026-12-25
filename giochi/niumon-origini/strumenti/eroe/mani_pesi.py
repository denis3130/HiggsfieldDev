# passo 2: articolazioni vere e pesi armonici della mano -> gioco_pesi2.npz, riposo_gioco.npy
import sys,json,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from posa2 import *; from dita2 import AX; from dita_asse import *; from scipy.sparse import diags,coo_matrix; from scipy.sparse.linalg import splu
import trimesh; from trimesh.ray.ray_pyembree import RayMeshIntersector; t0=time.time(); print('avvio'); S=np.load('mani_passo1.npy',allow_pickle=True).item(); ry=RayMeshIntersector(trimesh.Trimesh(PV,I,process=False)); Pn=dict(Pd)
DAP={'Index':(.0225,.0465,.090),'Middle':(.0245,.0515,.098),'Ring':(.0235,.0485,.092),'Pinky':(.0200,.0385,.0735),'Thumb':(.0285,.0605,None)}   # punta->ultima, media, nocca
def esce(p,d): q,_,_=ry.intersects_location([p],[d],multiple_hits=True); return float(np.min(np.linalg.norm(q-p,axis=1))) if len(q) else np.nan
HO,HW=hh['o'],hh['ww']; o2=hh['o'].astype(int).copy(); w2=hh['ww'].astype(float).copy(); RAG={}
for s in('Left','Right'):
    D=S[s]; pal,H,G,lab,ar,T,e=D['pal'],D['H'],D['G'],D['lab'],D['ar'],D['T'],D['e']; DD=D['D']; LI={}
    for d in DITA:
        tip,q,a,r0=G[d]; fine=q[-1]; dr=u(q[-1]-q[-7]); x3,x2,x1=DAP[d]
        if d=='Thumb': cmc=np.array(Pd[s+'HandThumb1']); ve=u(cmc-fine); f=lambda x:np.array([np.interp(x,a,q[:,j]) for j in range(3)]) if x<=a[-1] else fine+ve*(x-a[-1]); J3,J2,J1=f(x3),f(x2),cmc
        else:
            ve=u(u(H-fine)*.55+dr*.45); f=lambda x:np.array([np.interp(x,a,q[:,j]) for j in range(3)]) if x<=a[-1] else fine+ve*(x-a[-1]); J3,J2,J1=f(x3),f(x2),f(x1); n=u(pal-ve*(pal@ve)); pa,do=esce(J1,n),esce(J1,-n); bers=.0130 if s=='Left' else .0178; J1=J1+n*(min(bers,(pa+do)*.45)-do); print(s[0],d,'nocca: dorso',round(do*1000,1),'palmo',round(pa*1000,1),'mm')
        LI[d]=np.array([tip,J3,J2,J1]); 
        for i,j in((1,J1),(2,J2),(3,J3),(4,tip)): Pn[f'{s}Hand{d}{i}']=j.copy()
        RAG[s+d]=r0
    # ascissa dalla punta e distanza dall'asse, per il dito a cui il punto appartiene
    n=np.where(ar>0)[0]; m=len(n); inv=np.full(ns,-1); inv[n]=np.arange(m); P=Pw[n]; la=lab[n]; asc=np.full((5,m),9.); lat=np.full((5,m),9.)
    for di,d in enumerate(DITA):
        L=LI[d]; tip,q,a,r0=G[d]; C=[tip]+[q[i] for i in range(0,40,3) if a[i]<DAP[d][1]+.004]+([L[2]] if d!='Thumb' else [])+[L[3]]; C=np.array(C); s_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; C=np.r_[C,[C[-1]+u(H-C[-1])*.05]]; s_=np.r_[s_,s_[-1]+.05]; b=np.full(m,9.)
        for i in range(len(C)-1):
            v=C[i+1]-C[i]; l=np.linalg.norm(v); t=np.clip((P-C[i])@v/l/l,0,1); ds=np.linalg.norm(P-C[i]-t[:,None]*v,axis=1); k=ds<b; b[k]=ds[k]; asc[di][k]=s_[i]+t[k]*l
        lat[di]=b
    fix=np.full(m,-1); names=[s+'Hand']+[f'{s}Hand{d}{i}' for d in DITA for i in(1,2,3)]
    for di,d in enumerate(DITA):
        x3,x2,x1=DAP[d]; x1=x1 or .105; k=la==di; A_=asc[di]; dit=DD[di][n]; b0=1+3*di; lib=k&(dit<x2+.012)
        fix[lib&(A_<x3-.0045)]=b0+2; fix[lib&(A_>x3+.0050)&(A_<x2-.0060)]=b0+1
        if d!='Thumb': fix[k&(A_>x2+.0065)&(A_<x1-.0230)]=b0; fix[(lat[1:].argmin(0)==di-1)&(A_>x1-.0230)&(A_<x1-.0085)&(lat[di]<.0125)&(np.abs((P-LI[d][3])@pal)<.03)&(((P-LI[d][3])@pal)<0)]=b0
        else: fix[k&(A_>x2+.0090)&(A_<x1-.022)&(lat[di]<(.026 if s=='Left' else .032))&(((P-LI[d][3])@u(LI['Index'][3]-LI['Pinky'][3]))>-.004)]=b0
    vic=lat[1:].argmin(0)+1; oltre=asc[vic,np.arange(m)]; xm=np.array([.105]+[DAP[d][2] for d in DITA[1:]]); th=np.linalg.norm(P-LI['Thumb'][3],axis=1); seg=LI['Thumb'][2]-LI['Thumb'][3]; tt=np.clip((P-LI['Thumb'][3])@seg/(seg@seg),0,1); dth=np.linalg.norm(P-LI['Thumb'][3]-tt[:,None]*seg,axis=1); palmo=(oltre>xm[vic]+.0085)&(dth>.030)&(fix<0)&(lat[0]>.022); fix[palmo]=0; fix[(((P-H)@u(LI['Middle'][3]-H))<.012)&(dth>.017)]=0
    # cotangenti
    Q=inv[T]; Q=Q[(Q>=0).all(1)]; r=[];c=[];v=[]
    for j in range(3): a_,b_,c_=Q[:,j],Q[:,(j+1)%3],Q[:,(j+2)%3]; x,y=P[b_]-P[a_],P[c_]-P[a_]; ct=np.clip((x*y).sum(1)/np.maximum(np.linalg.norm(np.cross(x,y),axis=1),1e-12),.02,20)*.5; r+=[b_,c_]; c+=[c_,b_]; v+=[ct,ct]
    M=coo_matrix((np.concatenate(v),(np.concatenate(r),np.concatenate(c))),shape=(m,m)).tocsr(); Lp=diags(np.asarray(M.sum(1)).ravel()+1e-9)-M; fr=fix<0; X=np.zeros((m,16)); X[np.where(~fr)[0],fix[~fr]]=1; lu=splu(Lp[fr][:,fr].tocsc()); print('  t',round(time.time()-t0,1)); X[fr]=np.maximum(lu.solve(-(Lp[fr][:,~fr]@X[~fr])),0); X/=np.maximum(X.sum(1,keepdims=True),1e-9); g_=np.asarray(M.sum(1)).ravel()
    for _ in range(14): X=.45*X+.55*(M@X)/np.maximum(g_,1e-9)[:,None]
    X/=X.sum(1,keepdims=True); print('  t',round(time.time()-t0,1)); print(s,'punti',m,'fissati',int((~fr).sum()),{nn.replace(s+'Hand','') or 'palmo':int((fix==i).sum()) for i,nn in enumerate(names)})
    # scrive: la quota della famiglia mano resta quella di prima
    ids=np.array([KT[x] for x in names]); mano=np.isin(HO,ids); fam=(HW*mano).sum(1); vs=np.where((inv[wm]>=0)&(fam>1e-4))[0]
    for i in vs:
        x=X[inv[wm[i]]]; al=[(int(HO[i,j]),float(HW[i,j])) for j in range(4) if not mano[i,j] and HW[i,j]>0]; al+= [(int(ids[j]),float(x[j]*fam[i])) for j in np.argsort(-x)[:4]]; al.sort(key=lambda z:-z[1]); al=al[:4]; tot=sum(z[1] for z in al); o2[i]=0; w2[i]=0
        for j,(b_,z) in enumerate(al): o2[i,j]=b_; w2[i,j]=z/tot
o2=np.where(w2>1e-4,o2,0); z={k:hh[k] for k in hh.files}; z['o']=o2.astype(hh['o'].dtype); z['ww']=w2.astype(hh['ww'].dtype); np.savez('gioco_pesi2.npz',**z); np.save('riposo_gioco.npy',{k:np.array(v) for k,v in Pn.items()},allow_pickle=True); json.dump(RAG,open('raggi.json','w')); print(round(time.time()-t0,1))
