# attaccatura del collo: 1) il colore continua a specchio sotto l'orlo, 2) normali lisce, 3) dentro il colletto un piano liscio che scende verso il collo, bianco davanti e blu ai lati
import sys,time; import numpy as np; from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; from scipy.ndimage import gaussian_filter1d, median_filter; from PIL import Image
t=time.time(); z=dict(np.load('gioco_unito0.npz')); P,U,Z,N,na=z['P'].astype(float),z['U'].copy(),z['Z'].copy(),z['N'].astype(float),int(z['na']); G=np.load('collo_griglia.npz'); AX=G['AX']; ss=lambda a,b,x:(lambda u:u*u*(3-2*u))(np.clip((x-a)/(b-a),0,1)); ra=lambda p:np.hypot(p[:,0]-AX[0],p[:,2]-AX[1]); an=lambda p:np.arctan2(p[:,0]-AX[0],p[:,2]-AX[1])
b=np.load('testa_ok.npz'); p,u,I=b['P'],b['U'],b['I']; zt=np.load('zone_testa.npz')['Z']; _,inv,cnt=np.unique(u,axis=0,return_inverse=True,return_counts=True); inv=inv.reshape(-1); st=(cnt[inv]>=8)&(ra(p)<.09)&(p[:,1]<1.47); yo=np.full(inv.max()+1,-9.); np.maximum.at(yo,inv[st],p[st,1]); isola=connected_components(coo_matrix((np.ones(2*len(I),np.int8),(np.r_[I[:,0],I[:,1]],np.r_[I[:,1],I[:,2]])),shape=(len(p),len(p))),directed=False)[1]
h=np.arange(len(P))>=na; d,j=cKDTree(np.c_[p[st],u[st]*.05]).query(np.c_[P[h],U[h]*.05]); q=np.where(h)[0][d<2e-5]; v=np.where(st)[0][j[d<2e-5]]; dep=yo[inv[v]]-P[q,1]; ok=dep>1e-5; q,v,dep=q[ok],v[ok],dep[ok]
s=np.where((zt==0)&(ra(p)<.09)&(p[:,1]<1.50)&(p[:,1]>1.40)&~st)[0]; a=an(p); lo=np.interp(a[s],np.sort(a[st]),yo[inv[st]][np.argsort(a[st])]); y1=yo[inv[v]]+.004+np.minimum(dep*.5,.014); tg=np.stack([np.sin(a[v])*.05,y1,np.cos(a[v])*.05],1); fatti=0
# anche la fascia appena sopra l'orlo si allarga: da li' in giu' il colore viene preso 4 mm piu' su
for k in np.unique(isola[v]):
    m=isola[v]==k; ks=s[isola[s]==k]
    if len(ks)<50: continue
    D,J=cKDTree(np.stack([np.sin(a[ks])*.05,p[ks,1],np.cos(a[ks])*.05],1)).query(tg[m],k=12); w=np.exp(-(D/.0012)**2)+1e-9; w/=w.sum(1)[:,None]; x=(u[ks][J]*w[...,None]).sum(1); g=D[:,0]<.004; U[q[m][g]]=x[g]; fatti+=g.sum()
print('specchiati',fatti,'di',len(q))
# normali lisce vicino all'orlo e sotto
nk=np.where(h&(Z==0)&(ra(P)<.09)&(P[:,1]<1.485))[0]; o=np.argsort(a[st]); yr=np.interp(an(P[nk]),a[st][o],yo[inv[st]][o]); D,J=cKDTree(P[nk]).query(P[nk],k=160,workers=4); w=np.exp(-(D/.0045)**2)+1e-9; nn=(N[nk][J]*w[...,None]).sum(1); nn/=np.linalg.norm(nn,axis=1)[:,None]; kk=(1-ss(.002,.014,P[nk,1]-yr))[:,None]; N[nk]=N[nk]*(1-kk)+nn*kk; N[nk]/=np.linalg.norm(N[nk],axis=1)[:,None]
# cresta del colletto, angolo per angolo
B=np.arange(len(P))<na; R,A,Y=ra(P),an(P),P[:,1]; TH=np.linspace(-np.pi,np.pi,361)[:-1]; rc,yc=np.zeros(360),np.zeros(360); FR=1.33
for i,x in enumerate(TH):
    da=np.abs((A-x+np.pi)%(2*np.pi)-np.pi)<.022
    if abs(x)<FR: m=np.where(B&da&(Z==3)&(R>.050)&(R<.066)&(Y>1.37))[0]; e=m[np.argmax(R[m]*.5+Y[m])]
    else: m=np.where(B&da&(R>.040)&(R<.075)&(Y>1.40)&(Y<1.50))[0]; e=m[np.argmax(R[m]*.5-Y[m])]
    rc[i],yc[i]=R[e],Y[e]
rc,yc=[gaussian_filter1d(median_filter(x,7,mode='wrap'),2.5,mode='wrap') for x in (rc,yc)]; f=lambda X,x:np.interp(x,np.r_[TH,np.pi],np.r_[X,X[0]]); print('cresta davanti',f(rc,0).round(4),f(yc,0).round(4),'lato',f(rc,1.8).round(4),f(yc,1.8).round(4))
c=np.where(B&(R<.085)&(Y>1.385)&(Y<1.50))[0]; dr=f(rc,A[c])-R[c]; m=dr>0; c,dr=c[m],dr[m]; w=ss(0,.0022,dr); giu=f(yc,A[c])-.0004-.62*dr; fr=np.abs(A[c])<FR; tira=.010*ss(.006,.014,dr); rn=R[c]-tira; P[c,1]=Y[c]*(1-w)+(giu-.62*tira)*w; P[c,0]=AX[0]+np.sin(A[c])*rn; P[c,2]=AX[1]+np.cos(A[c])*rn; Z[c[fr]]=3; Z[c[~fr]]=1
nv=np.stack([np.sin(A[c])*-.53,np.full(len(c),.85),np.cos(A[c])*-.53],1); N[c]=N[c]*(1-w[:,None])+nv*w[:,None]; N[c]/=np.linalg.norm(N[c],axis=1)[:,None]; print('piano del colletto',len(c),'bianchi',fr.sum())
# ombra nelle pieghe: attorno all'orlo liscia lungo il giro, un po' piu' scura verso il colletto
ao=np.load('gioco_pesi2.npz')['ao'].astype(float); mod=np.zeros(len(P),bool); mod[nk]=True; mod[c]=True; ye=f(yc,an(P[nk]))-.62*np.maximum(f(rc,an(P[nk]))-ra(P[nk]),0); al=P[nk,1]-ye; b_=(al>.006)&(al<.022); tb=an(P[nk[b_]]); ab=ao[nk[b_]]; pr=np.array([np.median(ab[np.abs((tb-x+np.pi)%(2*np.pi)-np.pi)<.09]) if (np.abs((tb-x+np.pi)%(2*np.pi)-np.pi)<.09).any() else .8 for x in TH]); pr=gaussian_filter1d(pr,7,mode='wrap'); k=ss(.008,.024,al); ao[nk]=ao[nk]*k+(1-k)*np.maximum(f(pr,an(P[nk])),.62)*(1-.30*(1-ss(-.001,.011,al))); ao[c]=ao[c]*(1-w)+w*(.72-.35*ss(.002,.012,dr)); z['ao2'],z['mod']=ao,mod
z['P'],z['U'],z['Z'],z['N']=P.astype(np.float32),U.astype(np.float32),Z,N.astype(np.float32); np.savez('gioco_unito.npz',**z)
# colore: dentro il colletto davanti diventa maglietta, ai lati felpa
import os
if not os.path.exists('corpo_col_prima.png'): Image.open('corpo_col.png').save('corpo_col_prima.png',compress_level=1)
O=np.asarray(Image.open('corpo_col_prima.png').convert('RGB')).astype(np.float32); b=np.load('corpo_ok.npz'); X,J=b['P'],b['I']; T=np.load('corpo_texel2.npz')['T']; cc=X[J].mean(1); r,x,y=ra(cc),an(cc),cc[:,1]; dr=f(rc,x)-r; m=(dr>-.0004)&(r<.085)&(y>1.385)&(y<1.50); tipo=np.zeros(len(J),np.uint8); tipo[m&(np.abs(x)<FR)]=1; tipo[m&(np.abs(x)>=FR)]=2; k=np.where(T>=0,tipo[np.maximum(T,0)],0); print('texel',np.bincount(k.ravel())); O[k==1]=(172,171,175); O[k==2]=(38,38,49); Image.fromarray(O.astype(np.uint8)).save('corpo_col.png',compress_level=1); print(round(time.time()-t,1))
