# anteprima veloce di un latente intermedio: decodifica solo alcuni fotogrammi latenti e fa un foglio (anteprima.py NOME [6,15 = quali latenti] [finale = quello finito])
import os,sys; QUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,QUI); V=os.environ.get('MUOVI',os.path.expanduser('~/in_movimento'))   # V = cartella di lavoro (pesi, testi, clip)
import torch,numpy as np; from PIL import Image; from genera import *
torch.set_grad_enabled(False); n=sys.argv[1]; l=torch.load(f'{V}/lat/{n}{"" if "finale" in sys.argv else "_x0"}.pt'); v=vae(); z=l['video'][None].float(); F_=z.shape[2]
q=[c for c in sys.argv[2:] if c!='finale']; k=[int(c) for c in q[0].split(',')] if q else [0,F_//4,F_//2,3*F_//4,F_-1]; t=[]
for i in k:
    a=max(0,i-1); y=v.decode(den(v,z[:,:,a:i+1]).to(BF),return_dict=False)[0][0,:,-1]; t.append(((y.float().clamp(-1,1)+1)*127.5).byte().permute(1,2,0).numpy())
Image.fromarray(np.concatenate(t,1)).save(f'{V}/_ant_{n}.jpg',quality=92); print('passo',l.get('passo'),len(t))
