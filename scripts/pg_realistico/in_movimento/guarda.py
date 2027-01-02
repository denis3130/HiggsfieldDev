# decodifica un latente in fotogrammi, video e foglio di controllo
# uso: python guarda.py NOME [--x0] [--ogni 8] [--solo-foglio]
import os,sys; QUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,QUI); V=os.environ.get('MUOVI',os.path.expanduser('~/in_movimento'))   # V = cartella di lavoro (pesi, testi, clip)
import argparse,time,subprocess,os; import numpy as np; from vae import *; from PIL import Image
torch.set_grad_enabled(False); torch.set_num_threads(4)
p=argparse.ArgumentParser(); p.add_argument('nome'); p.add_argument('--x0',action='store_true'); p.add_argument('--fps',type=float,default=24.); p.add_argument('--finestra',type=int,default=0,help='fotogrammi latenti per volta (0 = tutti insieme)'); p.add_argument('--fasce',type=int,default=1,help='2 = apre meta\' altezza per volta e sfuma la giunta: serve per 896x1536, se no la memoria non basta'); a=p.parse_args()
l=torch.load(f"{V}/lat/{a.nome}{'_x0' if a.x0 else ''}.pt"); z=l['video'].float()[None]; v,sd=carica(); v.load_state_dict(sd,strict=True,assign=True); v=v.to(BF).eval()
z=z*v.latents_std.view(1,-1,1,1,1).float()+v.latents_mean.view(1,-1,1,1,1).float(); t=time.time(); F_=z.shape[2]
def intero(z): return v.decode(z.to(BF),return_dict=False)[0].float()
def dec(z):
    if a.fasce<2: return intero(z)
    H=z.shape[3]; m=H//2; b=4                                   # due fasce che si sovrappongono di 8 latenti (256 punti): i 2 estremi si buttano, i 4 in mezzo si sfumano
    su=intero(z[:,:,:,:m+b]); giu=intero(z[:,:,:,m-b:]); S=32; A=su[:,:,:,(m-b)*S:]; B=giu[:,:,:,:2*b*S]; d=(A-B).abs().mean((0,1,2,4))*127.5
    print('    giunta: scarto medio tra le due fasce, ogni 32 righe',[round(float(d[k*S:(k+1)*S].mean()),2) for k in range(2*b)],flush=True)
    k=torch.zeros(2*b*S); k[2*S:6*S]=torch.linspace(0,1,4*S); k[6*S:]=1; k=k*k*(3-2*k); M=A*(1-k)[:,None]+B*k[:,None]; return torch.cat([su[:,:,:,:(m-b)*S],M,giu[:,:,:,2*b*S:]],3)
if a.finestra and a.finestra<F_:      # a finestre: 3 latenti di rincorsa prima e 2 dopo, poi si buttano (scarto misurato dal video intero: 0,2-0,4 su 255)
    w=a.finestra; l0=0; i0=0; x=np.lib.format.open_memmap(f'{V}/usc/{a.nome}.npy','w+',np.uint8,((F_-1)*8+1,z.shape[3]*32,z.shape[4]*32,3))      # si scrive man mano: i primi fotogrammi si possono gia' guardare
    while l0<F_:                       # l0 = primo latente ancora da scrivere; il latente j>=1 copre i fotogrammi (j-1)*8+1 .. j*8
        i0=0 if l0==0 else min(l0-3,F_-w); l1=F_ if i0+w>=F_ else i0+w-2; r=dec(z[:,:,i0:i0+w])[0]; da=0 if l0==0 else (l0-1)*8+1; fi=(l1-1)*8+1
        x[da:fi]=((r[:,da-i0*8:fi-i0*8].clamp(-1,1)+1)*127.5).round().byte().permute(1,2,3,0).numpy(); x.flush(); l0=l1; del r; print(f'  finestra {i0}-{i0+w}: fotogrammi {da}-{fi-1}, {time.time()-t:.0f} s',flush=True)
else: x=((dec(z)[0].clamp(-1,1)+1)*127.5).round().byte().permute(1,2,3,0).numpy(); np.save(f'{V}/usc/{a.nome}.npy',x)
print('fotogrammi',x.shape,f'{time.time()-t:.0f} s',flush=True)
import imageio_ffmpeg; h,w=x.shape[1:3]
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r',str(a.fps),'-i','-','-c:v','libx264','-crf','14','-pix_fmt','yuv420p',f'{V}/usc/{a.nome}.mp4'],input=np.asarray(x).tobytes(),check=True)
idx=np.linspace(0,len(x)-1,16).round().astype(int); s=min(1,300/w); W_,H_=round(w*s),round(h*s); f=Image.new('RGB',(8*W_,2*H_))
for j,i in enumerate(idx): f.paste(Image.fromarray(x[i]).resize((W_,H_),Image.LANCZOS),((j%8)*W_,(j//8)*H_))
f.save(f'{V}/usc/{a.nome}_foglio.jpg',quality=92); d=[round(float(np.abs(x[i+1,::2,::2].astype(np.int16)-x[i,::2,::2]).mean()),2) for i in range(len(x)-1)]; print('movimento medio tra fotogrammi',d)
