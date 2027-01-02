# genera un video dalla foto: fase 1 (piccola, 8 passi) e fase 2 (latente raddoppiato, 3 passi)
import os,sys; QUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,QUI); V=os.environ.get('MUOVI',os.path.expanduser('~/in_movimento'))   # V = cartella di lavoro (pesi, testi, clip)
import argparse,subprocess
from motore import *
from PIL import Image
S1=[1.0,.99375,.9875,.98125,.975,.909375,.725,.421875,0.]; S2=[.909375,.725,.421875,0.]
def h264(im,crf=18):
    "la foto ripassata come un fotogramma di un video vero (il modello e' abituato cosi')"
    if not crf: return im
    import imageio_ffmpeg; ff=imageio_ffmpeg.get_ffmpeg_exe(); w,h=im.size
    a=subprocess.run([ff,'-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-i','-','-frames:v','1','-c:v','libx264','-preset','medium','-crf',str(crf),'-pix_fmt','yuv420p','-f','h264','-'],input=im.tobytes(),capture_output=True,check=True).stdout
    b=subprocess.run([ff,'-v','error','-f','h264','-i','-','-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'],input=a,capture_output=True,check=True).stdout
    return Image.frombytes('RGB',(w,h),b)
def vae():
    import vae as m; v,sd=m.carica(); v.load_state_dict(sd,strict=True,assign=True); return v.to(BF).eval()
def norm(v,z): return (z.float()-v.latents_mean.view(1,-1,1,1,1).float())/v.latents_std.view(1,-1,1,1,1).float()
def den(v,z): return z.float()*v.latents_std.view(1,-1,1,1,1).float()+v.latents_mean.view(1,-1,1,1,1).float()
def codifica(v,im): 
    x=torch.from_numpy(np.asarray(im)).permute(2,0,1)[None,:,None].float()/127.5-1; return norm(v,v.encode(x.to(BF)).latent_dist.mode())
imp=lambda z: z[0].flatten(1).T               # [1,C,F,H,W] -> [T,C]
def raddoppia(v,z):
    from diffusers.pipelines.ltx2.latent_upsampler import LTX2LatentUpsamplerModel
    from safetensors.torch import load_file
    with torch.device('meta'): U=LTX2LatentUpsamplerModel(mid_channels=1024,use_rational_resampler=False)
    U.load_state_dict(load_file(V+'/pesi/ups.safetensors'),strict=True,assign=True); U=U.to(BF).eval(); return norm(v,U(den(v,z).to(BF)))
if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('nome'); p.add_argument('--img'); p.add_argument('--testo'); p.add_argument('--w',type=int,default=352); p.add_argument('--h',type=int,default=640); p.add_argument('--n',type=int,default=121)
    p.add_argument('--seme',type=int,default=1); p.add_argument('--fps',type=float,default=24.); p.add_argument('--da',help='latente della fase 1 da raddoppiare'); p.add_argument('--base',help='latente gia\' alla grandezza giusta da rifinire (lente.py)'); p.add_argument('--crf',type=int,default=18); p.add_argument('--eta',type=float,default=0.,help='quota di rumore nuovo a ogni passo'); p.add_argument('--sigma',help='passi a mano'); p.add_argument('--forza',type=float,default=1.,help='quanto il primo fotogramma resta la foto (1 = identico)')
    a=p.parse_args(); t0=time.time(); g=torch.Generator().manual_seed(a.seme); v=vae()
    im=Image.open(a.img).convert('RGB').resize((a.w,a.h),Image.LANCZOS); im=h264(im,a.crf); im.save(f'{V}/usc/{a.nome}_primo.png'); z0=codifica(v,im)
    d=torch.load(a.testo); E,A=d['video'],d['audio']; F_,H_,W_=(a.n-1)//8+1,a.h//32,a.w//32; Ta=round(a.n/a.fps*25); sg=S1
    if a.da:
        l=torch.load(a.da); z=raddoppia(v,l['video'][None]); aud=l['audio'].float(); sg=S2; assert z.shape[2:]==(F_,H_,W_),z.shape
    if a.base: l=torch.load(a.base); z=l['video'].float()[None]; aud=l['audio'].float(); sg=S2[1:]; assert z.shape[2:]==(F_,H_,W_),z.shape
    if a.sigma: sg=[float(x) for x in a.sigma.split(',')]
    rum=torch.randn(1,128,F_,H_,W_,generator=g); ra=torch.randn(Ta,128,generator=g)
    if a.da or a.base: z=sg[0]*rum+(1-sg[0])*z; aud=sg[0]*ra+(1-sg[0])*aud
    else: z=rum; aud=ra
    fz=a.forza; z[:,:,0]=fz*z0[:,:,0]+(1-fz)*z[:,:,0]; del v; M=Motore(); print(f'{a.nome}: {F_*H_*W_} gettoni, {len(sg)-1} passi, pronto in {time.time()-t0:.0f} s',flush=True)
    for i in range(len(sg)-1):
        s,s1=sg[i],sg[i+1]; q=time.time(); vv,va=M.passo(imp(z),aud,E,A,s,F_,H_,W_,a.fps,voce=f'passo {i+1}' if i==0 else None,sigma0=(1-fz)*s)
        vv=vv.T.view(1,128,F_,H_,W_); x0=z-s*vv; x0[:,:,0]=z[:,:,0]-(1-fz)*s*vv[:,:,0]; x0[:,:,0]=fz*z0[:,:,0]+(1-fz)*x0[:,:,0]; vv=(z-x0)/s; a0=aud-s*va
        if a.eta>0 and s1>0:                      # Euler ancestrale per flussi rettificati
            r=1+(s1/s-1)*a.eta; sd=s1*r; al,ad=1-s1,1-sd; k=sd/s; z2=k*z+(1-k)*x0; c=math.sqrt(max(0,s1**2-sd**2*al**2/ad**2)) if ad>0 else s1; f=(al/ad) if ad>0 else 0.
            au2=k*aud+(1-k)*a0; z2=f*z2+c*torch.randn(z.shape,generator=g); aud=f*au2+c*torch.randn(aud.shape,generator=g)
        else: z2=z+(s1-s)*vv; aud=aud+(s1-s)*va
        if fz==1: z2[:,:,0]=z0[:,:,0]
        z=z2; torch.save({'video':x0[0].to(torch.float16),'audio':a0,'passo':i+1},f'{V}/lat/{a.nome}_x0.pt')
        print(f'passo {i+1}/{len(sg)-1} sigma {s:.3f}: {time.time()-q:.0f} s, dev x0 {float(x0[:,:,1:].std()):.2f}',flush=True)
    torch.save({'video':z[0].to(torch.float16),'audio':aud,'arg':vars(a)},f'{V}/lat/{a.nome}.pt'); print(f'FATTO {a.nome} {time.time()-t0:.0f} s',flush=True)
