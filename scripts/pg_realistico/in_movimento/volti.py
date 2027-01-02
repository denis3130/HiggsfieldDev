# i visi della clip in fila, portati tutti alla stessa grandezza (stessa distanza tra occhi e bocca), con la foto di partenza per prima: se la persona cambia si vede subito
# uso: volti.py NOME [--ogni 8] [--foto img/ginocchia.png] [--out _volti.jpg]
import os,sys; QUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,QUI); V=os.environ.get('MUOVI',os.path.expanduser('~/in_movimento'))   # V = cartella di lavoro (pesi, testi, clip)
import sys,argparse,numpy as np,cv2; from PIL import Image,ImageDraw; cv2.setNumThreads(1)
p=argparse.ArgumentParser(); p.add_argument('nome'); p.add_argument('--ogni',type=int,default=8); p.add_argument('--foto',default=V+'/img/ginocchia.png'); p.add_argument('--out',default=''); p.add_argument('--lato',type=int,default=300); p.add_argument('--col',type=int,default=6); p.add_argument('--da',type=int,default=0); p.add_argument('--a',type=int,default=-1); a=p.parse_args()
D=cv2.FaceDetectorYN.create(V+'/volti/face_detection_yunet_2023mar.onnx','',(320,320),.5); x=np.load(f'{V}/usc/{a.nome}.npy',mmap_mode='r'); N,h,w=x.shape[:3]
foto=np.asarray(Image.open(a.foto).convert('RGB').resize((w,h),Image.LANCZOS)); S=a.lato; R=[]
for i in [-1]+list(range(a.da,(N if a.a<0 else a.a+1),a.ogni)):
    f=foto if i<0 else np.array(x[i]); s=min(1.,640/w); b=cv2.resize(f[...,::-1].copy(),None,fx=s,fy=s,interpolation=cv2.INTER_AREA); D.setInputSize((b.shape[1],b.shape[0])); _,r=D.detect(b); r=[] if r is None else [q for q in r if .08<q[2]/b.shape[1]<.45 and (q[1]+q[3]/2)/b.shape[0]<.45]
    if not r: print('fotogramma',i,'viso non trovato'); continue
    q=max(r,key=lambda q:q[14])/s; o=(q[4:6]+q[6:8])/2; m=(q[10:12]+q[12:14])/2; g=float(np.hypot(*(m-o))); c=o*.45+m*.55; L=g*3.1; M=cv2.getAffineTransform(np.float32([[c[0]-L/2,c[1]-L/2],[c[0]+L/2,c[1]-L/2],[c[0]-L/2,c[1]+L/2]]),np.float32([[0,0],[S,0],[0,S]]))
    R.append((i,Image.fromarray(cv2.warpAffine(f,M,(S,S),flags=cv2.INTER_AREA if L>S else cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)),round(float(q[2]/g),2)))
k=a.col; F=Image.new('RGB',(k*S,-(-len(R)//k)*S)); d=ImageDraw.Draw(F)
for j,(i,im,z) in enumerate(R): F.paste(im,((j%k)*S,(j//k)*S)); d.text(((j%k)*S+5,(j//k)*S+4),'foto' if i<0 else str(i),fill=(255,60,60),font_size=18)
F.save(a.out or f'{V}/_volti_{a.nome}.jpg',quality=93); print(F.size,'larghezza del viso rispetto a occhi-bocca:',[(i,z) for i,_,z in R])
