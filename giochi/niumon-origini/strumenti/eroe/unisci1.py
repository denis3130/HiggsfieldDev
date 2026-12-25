# studio dell'attacco testa-corpo: tolgo la testa vecchia, la nuova resta; foto del colletto
import sys,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from glb import *; from vedi import *; from scipy.spatial import cKDTree
t=time.time(); b=np.load('prove3d/tripo/m.npz'); P,N,U,I=b['P'],b['N'],b['U'],b['I']; TB=np.asarray(Image.open('prove3d/tripo/col.png').convert('RGB')); h=np.load('testa_messa.npz'); p,n,uu,ii=h['P'],h['N'],h['U'],h['I']; TT=np.asarray(Image.open('prove3d/testa/col.png'))
# colore medio per punto
col=TB[np.clip((U[:,1]%1*4096).astype(int),0,4095),np.clip((U[:,0]%1*4096).astype(int),0,4095)].astype(np.float32)/255; r,g,bl=col.T; lum=col.mean(1); pelle=(r-bl>.12)&(r>.25)
# distanza dal nuovo
Tn=cKDTree(p[::3]); alto=P[:,1]>1.36; d=np.full(len(P),9.); d[alto]=Tn.query(P[alto],workers=4)[0]
c=P[I].mean(1); al=c[:,1]>1.36; dt=d[I].min(1); ptri=pelle[I].mean(1)>.5
neri=lum[I].mean(1)<.16
# tolgo: tutto sopra il cappuccio vicino alla testa nuova + pelle del collo
via=al&((dt<.012)&(ptri|(c[:,1]>1.50))|((c[:,1]>1.52)&(np.hypot(c[:,0]-.003,c[:,2]+.02)<.16)))
print('via',via.sum(),round(time.time()-t,1)); J=I[~via]
v=Vedi(P,J,N,U,TB); w=Vedi(p,ii,n,uu,TT); cc=(0,1.42,0); L=.40
foglio([[v.foto(0,0,cc,L,(620,560)),v.foto(0,35,cc,L,(620,560)),v.foto(180,35,cc,L,(620,560)),v.foto(0,60,cc,L,(620,560),'argilla')],[w.foto(0,0,cc,L,(620,560)),w.foto(0,-40,cc,L,(620,560)),w.foto(90,0,cc,L,(620,560)),w.foto(0,-60,cc,L,(620,560),'argilla')]],'attacco1.jpg'); np.save('via1.npy',via); print(round(time.time()-t,1))
