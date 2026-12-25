# mette in posa i vertici del gioco con le matrici vere e guarda da fuori; stampa le facce chiare che spuntano sotto l'orlo
import numpy as np, json, sys; from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh; from PIL import Image
b=np.load('gioco_file/eroe.npz'); P,U,Z,te,si,w=b['P'],b['U'],b['Z'],b['te'],b['si'],b['w']; I=b[sys.argv[4] if len(sys.argv)>4 else 'L0'].astype(int); C=np.asarray(Image.open('gioco_file/eroe_c.webp').convert('RGB')).astype(np.float32)/255
j=json.load(open(sys.argv[1])); D=np.array(j['d'],np.float32).reshape(j['h'],j['w'],4)[0]; M=np.stack([D[0::3],D[1::3],D[2::3]],1); A=np.einsum('vk,vkij->vij',w,M[si]); Q=np.einsum('vij,vj->vi',A[:,:,:3],P)+A[:,:,3]
gi=float(sys.argv[2]); c0=Q[(P[:,1]>.80)&(P[:,1]<.84)&(np.abs(P[:,0])<.2)].mean(0); print('centro',np.round(c0,3)); sc=rs.EmbreeScene(); TriangleMesh(sc,Q[I].astype(np.float32)); s=.26/900; W,H=1040,620; d=np.array([np.sin(gi),0,np.cos(gi)]); r=np.array([np.cos(gi),0,-np.sin(gi)]); X,Y=np.meshgrid((np.arange(W)-W/2)*.40/W,(H/2-np.arange(H))*.40/W); O=(c0+d*3+X[...,None]*r+Y[...,None]*np.array([0,1,0])).reshape(-1,3).astype(np.float32); h=sc.run(O,np.broadcast_to((-d).astype(np.float32),O.shape).copy(),output=1); t=h['primID']; ok=t>=0; f=I[t[ok]]; q=(1-h['u'][ok]-h['v'][ok])[:,None]*U[f[:,0]]+h['u'][ok][:,None]*U[f[:,1]]+h['v'][ok][:,None]*U[f[:,2]]; px=np.clip((q%1*4096).astype(int),0,4095); o=np.zeros((len(O),3),np.float32)+.3; o[ok]=C[px[:,1],px[:,0]]; Image.fromarray((np.clip(o.reshape(H,W,3)**.8,0,1)*255).astype(np.uint8)).save(sys.argv[3])
lum=o.mean(1); yy=np.repeat(np.arange(H),W); cand=np.zeros(len(O),bool); im=(lum>.3).reshape(H,W)&(t.reshape(H,W)>=0)
# colonna per colonna: chiaro sotto un tratto scuro o prima dell'ultima riga piena dell'orlo
conta={}; 
for x in range(0,W,2):
    col=np.where(im[:,x])[0]
    if len(col)<8: continue
    fine=col[np.where(np.diff(np.r_[col,9999])>1)[0][0]]
    for y in col[col>fine-3]: conta[t[y*W+x]]=conta.get(t[y*W+x],0)+1
print('facce',len(conta)); np.save('cand.npy',np.array([k for k in conta]))
