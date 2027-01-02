# la nitidezza resta la stessa per tutta la clip? energia dei dettagli fini in zone che seguono il viso (maglia, capelli, viso) e nel grano. uso: nitido.py NOME [--ogni 4]
import os,sys; QUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,QUI); V=os.environ.get('MUOVI',os.path.expanduser('~/in_movimento'))   # V = cartella di lavoro (pesi, testi, clip)
import sys,numpy as np,cv2; cv2.setNumThreads(1); n=sys.argv[1]; o=int(sys.argv[2]) if len(sys.argv)>2 else 4
D=cv2.FaceDetectorYN.create(V+'/volti/face_detection_yunet_2023mar.onnx','',(320,320),.5); x=np.load(f'{V}/usc/{n}.npy',mmap_mode='r'); N,h,w=x.shape[:3]; s=min(1.,640/w); R=[]; ult=None
for i in range(0,N,o):
    im=np.asarray(x[i]); b=cv2.resize(im[...,::-1].copy(),None,fx=s,fy=s,interpolation=cv2.INTER_AREA); D.setInputSize((b.shape[1],b.shape[0])); _,f=D.detect(b); f=[] if f is None else [r for r in f if .08<r[2]/b.shape[1]<.45 and (r[1]+r[3]/2)/b.shape[0]<.45]
    if f: q=max(f,key=lambda r:r[14])[:4]/s; ult=q
    X,Y,Wf,Hf=ult; g=cv2.cvtColor(im,cv2.COLOR_RGB2GRAY).astype(np.float32); hf=g-cv2.GaussianBlur(g,(0,0),1.6); L=cv2.GaussianBlur(g,(0,0),6)
    def e(x0,y0,x1,y1):
        x0,y0,x1,y1=[int(max(0,v)) for v in (x0,y0,x1,y1)]; return float(hf[y0:y1,x0:x1].std()/(L[y0:y1,x0:x1].mean()+8)*100)
    cx=X+Wf/2; R.append([i,e(X+.15*Wf,Y+.2*Hf,X+.85*Wf,Y+.95*Hf),e(cx-.55*Wf,Y+2.2*Hf,cx+.55*Wf,Y+3.0*Hf),e(cx-.95*Wf,Y+.5*Hf,cx-.6*Wf,Y+1.6*Hf),e(0,.75*h,.12*w,h)])
R=np.array(R); print('fotogramma',R[:,0].astype(int).tolist())
for k,t in enumerate(('viso','maglia','capelli','grano'),1): print(f'{t:8s}',R[:,k].round(2).tolist())
