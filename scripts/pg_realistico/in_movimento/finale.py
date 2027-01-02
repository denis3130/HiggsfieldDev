# fotogrammi -> clip finita: 1080x1920, grana viva leggera, suono vero del grano nel vento
# uso: finale.py FOTOGRAMMI.npy USCITA.mp4 [--pari = nitidezza uguale dall'inizio alla fine] [--suono f.mp3 --da 30 | --pronto misto.wav (di suono.py, lasciato com'e')] [--grana 1.2] [--fps 24] [--fino N = solo i primi N fotogrammi]
import argparse,subprocess,numpy as np,cv2,imageio_ffmpeg
p=argparse.ArgumentParser(); p.add_argument('src'); p.add_argument('out'); p.add_argument('--suono'); p.add_argument('--da',type=float,default=30.); p.add_argument('--lufs',type=float,default=-26.); p.add_argument('--grana',type=float,default=1.2); p.add_argument('--fps',type=float,default=24.); p.add_argument('--W',type=int,default=1080); p.add_argument('--H',type=int,default=1920); p.add_argument('--nitidezza',type=float,default=.35); p.add_argument('--pronto'); p.add_argument('--fino',type=int,default=0); p.add_argument('--pari',action='store_true')
a=p.parse_args(); x=np.load(a.src,mmap_mode='r'); x=x[:a.fino] if a.fino else x; ff=imageio_ffmpeg.get_ffmpeg_exe(); n=len(x); d=n/a.fps; h,w=x.shape[1:3]
s=max(a.W/w,a.H/h); W,H=round(w*s),round(h*s); x0,y0=(W-a.W)//2,(H-a.H)//2; rng=np.random.default_rng(7); P=np.zeros(n)
if a.pari:
    import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from pari import pesi; P,_=pesi(x)
cmd=[ff,'-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{a.W}x{a.H}','-r',str(a.fps),'-i','-']
if a.suono: cmd+=['-ss',str(a.da),'-t',f'{d:.3f}','-i',a.suono,'-filter_complex',f'[1:a]highpass=f=70,loudnorm=I={a.lufs}:TP=-3:LRA=7,aresample=48000,afade=t=in:d=0.25,afade=t=out:st={d-.4:.3f}:d=0.4[a]','-map','0:v','-map','[a]','-c:a','aac','-b:a','160k']
if a.pronto: cmd+=['-i',a.pronto,'-map','0:v','-map','1:a','-c:a','aac','-b:a','192k']
cmd+=['-c:v','libx264','-preset','slow','-crf','16','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv','-movflags','+faststart','-t',f'{d:.3f}',a.out]
q=subprocess.Popen(cmd,stdin=subprocess.PIPE)
for i in range(n):
    f=np.ascontiguousarray(x[i]).astype(np.float32)
    if (H,W)!=(h,w): f=cv2.resize(f,(W,H),interpolation=cv2.INTER_LANCZOS4)
    f=f[y0:y0+a.H,x0:x0+a.W]
    if a.nitidezza or P[i]: f=f+(a.nitidezza+P[i]*(1+a.nitidezza))*(f-cv2.GaussianBlur(f,(0,0),1.1))
    if a.grana:
        g=cv2.GaussianBlur(rng.normal(0,1,(a.H,a.W)).astype(np.float32),(0,0),.75); g/=g.std(); L=f.mean(2)/255; f=f+(g*a.grana*(.55+1.1*np.sqrt(np.clip(L*(1-L),0,1))))[...,None]
    q.stdin.write(np.clip(f+.5,0,255).astype(np.uint8).tobytes())
q.stdin.close(); assert q.wait()==0; print('scritto',a.out,n,'fotogrammi',f'{d:.2f} s')
