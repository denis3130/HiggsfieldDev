# dal modello pieno al modello da gioco: tre livelli di dettaglio sugli stessi vertici
import sys,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from glb import *; from vedi import *
t=time.time(); chi=sys.argv[1]; b=np.load(f'{chi}_ok.npz'); P,N,U,I=b['P'],b['N'],b['U'],b['I']; tri={'corpo':(230000,76000,24000),'testa':(150000,46000,13000)}[chi]
Z=np.load('zone_corpo2.npz')['Z'] if chi=='corpo' else np.array([0,7,8,9],np.uint8)[np.load('zone_testa.npz')['Z']]
# gli occhi e le ciglia restano fitti: pesano di piu' i colori vicini; le cuciture del disegno si tengono (pu)
E=Z.astype(np.float32); p,n,u,i,us,err=riduci(P,np.c_[N],U,I,tri[0],errore=.05,pn=.9,pu=1.0); print(chi,'L0',len(p),len(i),'errore',round(err*1000,3),round(time.time()-t,1)); L=[i]
for q in tri[1:]:
    a,_,_,j,uj,e=riduci(p,n,u,L[-1],q,errore=.2,pn=.45,pu=.6); L.append(uj[j].astype(np.int32)); print(' ',len(uj),len(j),'errore',round(e*1000,3),round(time.time()-t,1))
np.savez(f'gioco_{chi}0.npz',P=p,N=n,U=u,L0=L[0],L1=L[1],L2=L[2],us=us,Z=Z[us]); 
if len(sys.argv)>2: sys.exit()
T=np.asarray(Image.open(f'{chi}_col.png'))
if chi=='testa': V=[(0,0,(0,1.60,.05),.20),(35,5,(0,1.58,.03),.24),(180,10,(0,1.60,0),.28)]
else: V=[(0,0,(0,1.30,0),.45),(-40,5,(-.42,.93,.03),.20),(25,10,(0,.12,.03),.45)]
v0=Vedi(P,I,N,U,T); R=[]
for l in(None,0,1,2):
    v=v0 if l is None else Vedi(p,L[l],n,u,T); R.append([v.foto(*k,(520,420),m) for k in V for m in('colore','argilla')][:6])
foglio(R,f'livelli_{chi}.jpg'); print(round(time.time()-t,1))
