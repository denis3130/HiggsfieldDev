# quando mette giu' il piede? oscillazione verticale della testa (il punto piu' basso e' subito dopo l'appoggio). uso: passi_video.py NOME
import os,sys; QUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,QUI); V=os.environ.get('MUOVI',os.path.expanduser('~/in_movimento'))   # V = cartella di lavoro (pesi, testi, clip)
import sys,numpy as np,cv2; cv2.setNumThreads(1)
D=cv2.FaceDetectorYN.create(V+'/volti/face_detection_yunet_2023mar.onnx','',(320,320),.5); x=np.load(f'{V}/usc/{sys.argv[1]}.npy',mmap_mode='r'); h,w=x.shape[1:3]; s=min(1.,640/w); P=[]
for i in range(len(x)):
    b=cv2.resize(np.ascontiguousarray(x[i])[...,::-1],None,fx=s,fy=s,interpolation=cv2.INTER_AREA); D.setInputSize((b.shape[1],b.shape[0])); _,f=D.detect(b); f=[] if f is None else [r for r in f if .08<r[2]/b.shape[1]<.45 and (r[1]+r[3]/2)/b.shape[0]<.45]; q=max(f,key=lambda r:r[14]) if f else None; P.append([np.nan]*3 if q is None else [q[8]/s,q[9]/s,q[2]/s])   # punta del naso, larghezza
P=np.array(P); t=np.arange(len(P)); 
for c in range(3): m=~np.isnan(P[:,c]); P[:,c]=np.interp(t,t[m],P[m,c])
y=P[:,1]; k=np.hanning(25); k/=k.sum(); l=np.convolve(np.pad(y,12,'edge'),k,'valid'); r=np.convolve(np.pad(y-l,2,'edge'),np.ones(5)/5,'valid')/h*1000; lx=np.convolve(np.pad(P[:,0],2,'edge'),np.ones(5)/5,'valid')/w*1000
print('naso y (millesimi, tolta la tendenza)',r.round(1).tolist()); print('naso x',lx.round(0).astype(int).tolist()); print('larghezza viso',P[::10,2].round(0).astype(int).tolist()); bassi=[i for i in range(3,len(r)-3) if r[i]==r[i-3:i+4].max() and r[i]>.6]; print('punti bassi (fotogrammi)',bassi,'-> secondi',[round(i/24,2) for i in bassi])
