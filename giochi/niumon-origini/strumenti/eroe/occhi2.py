# occhi: foto dritte dal davanti (solo occhio, senza capelli), bianco ripulito e iride a parte, cosi' lo sguardo si puo' muovere
import sys,time,json; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from glb import *; from vedi import *; from scipy.ndimage import gaussian_filter,binary_erosion,distance_transform_edt
t=time.time(); b=np.load('testa_ok.npz'); Z=np.load('zone_testa.npz')['Z']; P,N,U,I=b['P'],b['N'],b['U'],b['I']; T=np.asarray(Image.open('prove3d/testa/col.png').convert('RGB')); k=(Z[I]==2).all(1); v=Vedi(P,I[k],N,U,T); M=.044; S=704; mm=S/(M*1000); O={}; R=[]
for nome,cx,cy in(('s',.0400,1.5908),('d',-.0390,1.5896)):
    a=v.foto(0,0,(cx,cy,0),M,(S,S),'colore',2,(1,0,1)).astype(np.float32)/255; m=~((a[...,0]>.9)&(a[...,1]<.1)&(a[...,2]>.9)); m=binary_erosion(m,iterations=3); O[nome]=(a,m,cx,cy); R.append((np.where(m[...,None],a,1)*255).astype(np.uint8))
foglio([R],'occhi2.jpg'); Image.fromarray(np.concatenate(R,1)).save('occhi2.png'); print(round(time.time()-t,1)); np.savez('occhi_foto.npz',**{n+'_a':O[n][0] for n in O},**{n+'_m':O[n][1] for n in O})
