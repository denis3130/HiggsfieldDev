# mette insieme campo nel vento e passi: suono.py CAMPO.mp3 DA PASSI.wav USCITA.wav [--sopra 6] [--lufs -22]
# --sopra: di quanti dB i passi escono dal fruscio (misurato tra 300 e 5000 Hz, nel decimo di secondo piu' forte del passo)
import argparse,subprocess,re,wave,numpy as np,imageio_ffmpeg; from scipy.signal import butter,sosfiltfilt
p=argparse.ArgumentParser(); p.add_argument('campo'); p.add_argument('da',type=float); p.add_argument('passi'); p.add_argument('out'); p.add_argument('--sopra',type=float,default=6.); p.add_argument('--lufs',type=float,default=-22.); p.add_argument('--tempi',default=''); a=p.parse_args(); ff=imageio_ffmpeg.get_ffmpeg_exe(); R=48000
def leggi(f,ss=0,t=None): return np.frombuffer(subprocess.run([ff,'-v','error','-ss',str(ss)]+(['-t',str(t)] if t else [])+['-i',f,'-ac','2','-ar',str(R),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2).astype(np.float64)
P=leggi(a.passi); n=len(P); C=leggi(a.campo,a.da,n/R+.1)[:n]; C=sosfiltfilt(butter(2,80,'hp',fs=R,output='sos'),C,axis=0); P=sosfiltfilt(butter(1,6500,'lp',fs=R,output='sos'),P,axis=0)
B=butter(4,[300,5000],'bp',fs=R,output='sos'); f=lambda x: sosfiltfilt(B,x.mean(1)); c,q=f(C),f(P); k=int(.1*R); e=lambda x: np.sqrt(np.convolve(x*x,np.ones(k)/k,'same'))
T=[float(v) for v in a.tempi.split(',')] if a.tempi else []; eq=e(q); pk=[eq[int((t-.1)*R):int((t+.25)*R)].max() for t in T] if T else [eq.max()]; g=10**(a.sopra/20)*np.sqrt((c*c).mean())/np.median(pk); Y=C+P*g
s=.25; i=np.arange(n)/R; Y*=(np.clip(i/s,0,1)*np.clip((n/R-i)/.4,0,1))[:,None]
def scrivi(y):
    w=wave.open(a.out,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((np.clip(y,-1,1)*32767).round().astype('<i2').tobytes()); w.close()
def mis():
    r=subprocess.run([ff,'-hide_banner','-i',a.out,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr; r=r[r.rindex('Summary'):]; return float(re.search(r'I:\s+(-?[\d.]+)',r)[1]),float(re.search(r'Peak:\s+(-?[\d.]+)',r)[1])
Y*=.25/np.abs(Y).max(); scrivi(Y); I,pk0=mis(); G=min(a.lufs-I,-2-pk0); Y*=10**(G/20); scrivi(Y); I,pk1=mis(); print('scritto',a.out,'%.2f s'%(n/R),'volume %.1f LUFS picco %.1f dB'%(I,pk1),'| passi sopra il fruscio, dB:',[round(float(20*np.log10(v*g/np.sqrt((c*c).mean()))),1) for v in pk])
