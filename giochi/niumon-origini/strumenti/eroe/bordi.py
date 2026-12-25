# bordi veri (dalle pieghe) di orlo, bracciale, benda
import sys,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from glb import *; from vedi import *; from pieghe import *; from scipy.spatial import cKDTree
from multiprocessing import Pool
def dati():
    b=np.load('corpo_ok.npz'); P,N,U,I=b['P'],b['N'],b['U'],b['I'][~b['striscia']]; lo=np.asarray(Image.open('prove3d/tripo/col.png').convert('RGB').resize((2048,2048),Image.BOX)).astype(np.float32)/255; c=lo[np.clip((U[:,1]%1*2048).astype(int),0,2047),np.clip((U[:,0]%1*2048).astype(int),0,2047)]; return P,N,I,c
def fai(k):
    t=time.time(); P,N,I,c=dati(); ct=P[I].mean(1); cc_=c[I].mean(1); lum=cc_.mean(1); sat=cc_.max(1)-cc_.min(1); x,y,z=ct.T
    if k=='orlo': m=(np.abs(x)<.21)&(y>.74)&(y<.95); si=(lum>.62)&(sat<.12); no=(lum<.35)
    if k=='bracciale': m=(x>.2)&(y>.90)&(y<1.01); si=(lum<.13); no=(cc_[:,0]-cc_[:,2]>.10)&(lum>.25)
    if k=='benda': m=(x<-.2)&(y<1.02); si=(np.abs(cc_[:,0]-cc_[:,2])<.05)&(lum>.33); no=(cc_[:,0]-cc_[:,2]>.10)
    ti,G,sn,cc=regione(P,I,m,5); a=si[ti]; b=no[ti]; d=cKDTree(cc[b]).query(cc[a],workers=1)[0]; seme=np.where(a)[0][d>{'orlo':.006,'bracciale':.0022,'benda':.004}[k]]; cost=cresci(G,sn,cc,seme,3.,6.,.25,.5); np.savez(f'bordo_{k}.npz',ti=ti,cost=cost,seme=seme)
    C=np.full((len(I),3),.7,np.float32); ok=np.isfinite(cost); pal=np.array([[1,.2,.1],[1,.65,.1],[.95,.95,.1],[.2,.8,.2],[.1,.6,.9],[.3,.2,.9],[.7,.2,.8],[.4,.4,.4]]); C[ti[ok]]=pal[np.clip((cost[ok]/.25).astype(int),0,7)]; v=Vedi(P,I[m],N,None,None,C[m]); q=(640,560)
    c0,L,g={'orlo':((0,.83,0),.44,((0,-10),(90,-10),(180,-10))),'bracciale':((.33,.955,0),.12,((0,0),(-90,0),(90,0))),'benda':((-.36,.86,0),.24,((0,0),(90,0),(-90,0)))}[k]
    r=[v.foto(a_,b_,c0,L,q,'zona') for a_,b_ in g]; print(k,len(seme),round(time.time()-t,1)); return r
if __name__=='__main__':
    with Pool(3) as p: r=p.map(fai,['orlo','bracciale','benda'])
    foglio(r,'bordi.jpg')
