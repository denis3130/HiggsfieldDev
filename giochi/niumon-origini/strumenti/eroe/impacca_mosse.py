# tutti i movimenti in un file solo: python impacca_mosse.py  (legge mosse/gioco/*.npz, scrive gioco/modelli/eroe_vero_mosse.json)
import numpy as np,glob,os,json,zlib,base64
import sys; B='/tmp/claude-0/s/894799763055/scratchpad/eroe/'; G='/home/user/HiggsfieldDev/giochi/niumon-origini/gioco/modelli/eroe_vero_mosse.json'; R=[]; M={}; n=0
# a riposo il palmo guarda la coscia e un poco indietro, non in avanti: quanto ruotarlo attorno all'avambraccio (gradi)
PRONA=dict(fermo=8,fermo2=8,cammina=22,corri=10,furtivo=20,furtivo_fermo=20); J=json.load(open(G.replace('_mosse',''))); NO=J['ossa']; RI=np.array(J['riposo'],float).reshape(-1,3)
def qm(a,b): ax,ay,az,aw=np.moveaxis(a,-1,0); bx,by,bz,bw=np.moveaxis(b,-1,0); return np.stack([aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz],-1)
def gira(q,v): u=q[...,:3]; w=q[...,3:]; t=2*np.cross(u,v); return v+w*t+np.cross(u,t)
for f in sorted(glob.glob(B+'mosse/'+os.environ.get('DA','gioco2')+'/*.npz')):
    z=np.load(f,allow_pickle=True); Q=z['Q'].astype(float); T=len(Q); Q/=np.linalg.norm(Q,axis=2,keepdims=True)
    k=os.path.basename(f)[:-4]
    if k in PRONA:
        for lato,fa,ma,sg in (('Left',8,9,1),('Right',12,13,-1)):
            d=RI[NO.index(lato+'Hand')]-RI[NO.index(lato+'ForeArm')]; a=gira(Q[:,fa],np.repeat(d[None]/np.linalg.norm(d),T,0)); h=np.radians(PRONA[k])*sg/2; Q[:,ma]=qm(np.concatenate([a*np.sin(h),np.full((T,1),np.cos(h))],1),Q[:,ma])
    for t in range(1,T): s=(Q[t]*Q[t-1]).sum(1)<0; Q[t][s]*=-1
    r=z['radice'].astype(float).copy(); r[:,2]=np.unwrap(r[:,2]); b=z['bacino'].astype(float).copy()
    if not bool(z['giro']): c,sn=np.cos(r[:,2]),np.sin(r[:,2]); r[:,0]+=b[:,0]*c+b[:,2]*sn; r[:,1]+=-b[:,0]*sn+b[:,2]*c; b[:,0]=0; b[:,2]=0; r[:,:2]-=r[0,:2]   # azioni: la radice sta sotto il bacino, cosi' passare da un colpo all'altro non sposta il corpo
    X=np.concatenate([Q.reshape(T,88)*32767,b*5000,r[:,:2]*2000,r[:,2:]*5000,z['dita'].reshape(T,10)*30000,z['piedi']*30000,z['quota'][:,None]*10000],1); assert np.abs(X).max()<32768,(f,np.abs(X).max(0).argmax()); R.append(np.round(X).astype(np.int16)); M[os.path.basename(f)[:-4]]=[n,T,int(bool(z['giro'])),round(float(z['vel']),4),json.loads(str(z['eventi'])),json.loads(str(z['appoggi']))]; n+=T
D=np.concatenate(R); d=np.diff(D.astype(np.int32),axis=0,prepend=np.zeros((1,D.shape[1]),np.int32)); d=((d+32768)%65536-32768).astype(np.int32); zz=((d<<1)^(d>>31)).astype(np.uint32)&0xffff; pl=b''.join(((zz[:,c]>>(8*b))&255).astype(np.uint8).tobytes() for c in range(D.shape[1]) for b in range(2)); co=zlib.compressobj(9,zlib.DEFLATED,-15,9); q=co.compress(pl)+co.flush(); json.dump(dict(v=1,n=int(n),c=int(D.shape[1]),mosse=M,d=base64.b64encode(q).decode()),open(G,'w'),separators=(',',':')); print(len(M),'mosse',n,'fotogrammi',round(os.path.getsize(G)/1024),'KB')
