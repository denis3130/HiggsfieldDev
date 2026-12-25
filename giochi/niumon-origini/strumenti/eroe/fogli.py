# fogli colore: fuori dalle isole il colore si allarga ovunque (niente bordini chiari da lontano)
import sys,time; import numpy as np; from PIL import Image; t=time.time(); B='/tmp/claude-0/s/894799763055/scratchpad/eroe/'; n=sys.argv[1]; T=np.load(B+f'{n}_texel{"2" if n=="corpo" else ""}.npz')['T']>=0; O=np.asarray(Image.open(B+f'{n}_col.png').convert('RGB')).astype(np.float32)/255
P=[(O*T[...,None],T.astype(np.float32))]
while P[-1][0].shape[0]>1: c,m=P[-1]; s=c.shape[0]//2; P.append((c.reshape(s,2,s,2,3).sum((1,3)),m.reshape(s,2,s,2).sum((1,3))))
f=P[-1][0]/np.maximum(P[-1][1],1e-6)[...,None]
for c,m in P[-2::-1]: u=f.repeat(2,0).repeat(2,1); a=np.minimum(m,1)[...,None]; f=np.where(a>0,c/np.maximum(m,1e-6)[...,None]*a+u*(1-a),u)
f=np.where(T[...,None],O,f); im=Image.fromarray((np.clip(f,0,1)*255+.5).astype(np.uint8))
if n=='corpo': import orlo_dipingi; im=orlo_dipingi.dipingi(im)
s='c' if n=='corpo' else 't'; im.save(B+f'gioco_file/eroe_{s}.webp',quality=93,method=4); im.resize((2048,2048),Image.LANCZOS).save(B+f'gioco_file/eroe_{s}2.webp',quality=92,method=4); print(n,round(time.time()-t,1))
