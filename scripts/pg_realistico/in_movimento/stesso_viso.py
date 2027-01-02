# misura se il viso resta lo stesso: somiglianza (coseno SFace) tra ogni fotogramma e la foto di partenza, inventata anche lei. 1 = identico, sotto 0,36 = altra persona
# uso: stesso_viso.py NOME|file.npy [--ogni 6] [--rif immagine]
import os,sys; QUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,QUI); V=os.environ.get('MUOVI',os.path.expanduser('~/in_movimento'))   # V = cartella di lavoro (pesi, testi, clip)
import sys,argparse,numpy as np,cv2; cv2.setNumThreads(1)
p=argparse.ArgumentParser(); p.add_argument('nome'); p.add_argument('--ogni',type=int,default=6); p.add_argument('--rif',default=V+'/img/primo.png'); p.add_argument('--scala',type=float,default=0); a=p.parse_args()
D=cv2.FaceDetectorYN.create(V+'/volti/face_detection_yunet_2023mar.onnx','',(320,320),.5); R=cv2.FaceRecognizerSF.create(V+'/volti/face_recognition_sface_2021dec.onnx','')
def viso(b):
    D.setInputSize((b.shape[1],b.shape[0])); _,f=D.detect(b)
    if f is None: return None,None
    f=[r for r in f if .08<r[2]/b.shape[1]<.45 and (r[1]+r[3]/2)/b.shape[0]<.45]   # scarta i falsi visi (maglia, jeans)
    if not f: return None,None
    f=max(f,key=lambda r:r[14]); return R.feature(R.alignCrop(b,f)),f
r=cv2.imread(a.rif); k=900/max(r.shape[:2]); r=cv2.resize(r,None,fx=k,fy=k,interpolation=cv2.INTER_AREA); fr,_=viso(r)
x=np.load(a.nome if a.nome.endswith('.npy') else f'{V}/usc/{a.nome}.npy',mmap_mode='r'); s=a.scala or max(1.,1280/x.shape[1]); out=[]
for i in range(0,len(x),a.ogni):
    b=np.ascontiguousarray(x[i])[...,::-1]; b=cv2.resize(b,None,fx=s,fy=s,interpolation=cv2.INTER_CUBIC) if s!=1 else b.copy(); f,q=viso(b)
    out.append((i,None) if f is None else (i,float(R.match(fr,f,cv2.FaceRecognizerSF_FR_COSINE)),round(float(q[2])/s),[round(float(v)/s/d,3) for v,d in ((q[0]+q[2]/2,x.shape[2]),(q[1]+q[3]/2,x.shape[1]))]))
print(' '.join(f'{o[0]}:{"--" if o[1] is None else format(o[1],".2f")}' for o in out)); v=[o[1] for o in out if o[1] is not None]; print('media %.2f minimo %.2f, visi trovati %d su %d, larghezza viso %s'%(np.mean(v),min(v),len(v),len(out),[o[2] for o in out if o[1] is not None][::4])); print('centri',[[o[0]]+o[3] for o in out if o[1] is not None][::4])
