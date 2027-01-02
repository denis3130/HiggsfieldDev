# unisce due rifacimenti dello stesso riquadro (stesso movimento, disegno un po' diverso): si prende l'uno o l'altro fotogramma per fotogramma, sfumando dove gli occhi sono nella stessa posizione
# uso: misto.py A.npy B.npy USCITA.npy "0:1 5:1 8:0 11:0 14:1 69:1 73:0 93:0 97:1"     (fotogramma:peso di B, in mezzo va in linea retta)
import sys,numpy as np,cv2; cv2.setNumThreads(4)
a,b=(np.load(p,mmap_mode='r') for p in sys.argv[1:3]); k=np.array([[float(t) for t in q.split(':')] for q in sys.argv[4].split()]); N=len(a); w=np.interp(np.arange(N),k[:,0],k[:,1]); R=np.lib.format.open_memmap(sys.argv[3],'w+',np.uint8,a.shape)
for i in range(N): R[i]=b[i] if w[i]>=1 else a[i] if w[i]<=0 else cv2.addWeighted(np.array(a[i]),1-w[i],np.array(b[i]),w[i],0)
R.flush(); print('uniti:',sum(w>=1),'da B,',sum(w<=0),'da A, sfumati',[int(i) for i in np.where((w>0)&(w<1))[0]])
