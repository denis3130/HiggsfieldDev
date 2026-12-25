import sys,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from glb import *; from vedi import *; from scipy.spatial import cKDTree
t=time.time(); h=np.load('prove3d/testa/m.npz'); P,N,U,I=h['P'],h['N'],h['U'],h['I']; gira=lambda v:np.stack([-v[:,2],v[:,1],v[:,0]],1); P=gira(P); N=gira(N)
b=np.load('prove3d/tripo/m.npz'); Q,M=b['P'],b['N']; s=Q[:,1]>1.40; Q,M=Q[s],M[s]
rg=np.random.default_rng(3); a=rg.choice(len(P),60000,replace=False); a=a[P[a,1]>.12]; X,Xn=P[a].astype(float),N[a].astype(float); c=rg.choice(len(Q),120000,replace=False); T=cKDTree(Q[c]); Qc,Mc=Q[c].astype(float),M[c].astype(float)
S=.62; R=np.eye(3); o=np.array([0,1.75-.5*S,0]) # partenza: cima dei capelli
o+=np.array([0,0,Q[:,2].mean()-P[:,2].mean()*S])
for k in range(60):
    Y=S*X@R.T+o; d,j=T.query(Y,workers=4); ok=((Xn@R.T)*Mc[j]).sum(1)>.6; q=np.quantile(d[ok],.75 if k<30 else .6); ok&=d<q; A,B=X[ok],Qc[j[ok]]; ma,mb=A.mean(0),B.mean(0); H=(B-mb).T@(A-ma); u,w,v=np.linalg.svd(H); D=np.diag([1,1,np.sign(np.linalg.det(u@v))]); R=u@D@v; S=(w*np.diag(D)).sum()/((A-ma)**2).sum(); o=mb-S*R@ma
print('scala',round(S,4),'giro gradi',np.degrees(np.arccos((np.trace(R)-1)/2)).round(2),'sposta',o.round(4),'distanza mediana mm',round(np.median(d)*1000,2),round(time.time()-t,1)); print('testa nuova box',(S*P@R.T+o).min(0).round(3),(S*P@R.T+o).max(0).round(3),'vecchia',Q.min(0).round(3),Q.max(0).round(3))
np.savez('testa_messa.npz',P=(S*P@R.T+o).astype(np.float32),N=(N@R.T).astype(np.float32),U=U,I=I,S=S,R=R,o=o)
P2=(S*P@R.T+o).astype(np.float32); N2=(N@R.T).astype(np.float32); TT=np.asarray(Image.open('prove3d/testa/col.png')); TB=np.asarray(Image.open('prove3d/tripo/col.png').convert('RGB')); v=Vedi(P2,I,N2,U,TT); w=Vedi(b['P'],b['I'],b['N'],b['U'],TB); c=(0,1.58,0); L=.36
foglio([[w.foto(g,0,c,L,(560,600)) for g in(0,40,90,180)],[v.foto(g,0,c,L,(560,600)) for g in(0,40,90,180)]],'testa_confronto.jpg'); print(round(time.time()-t,1))
