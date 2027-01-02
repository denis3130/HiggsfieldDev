# fogli di controllo: foglio.py NOME volto|tutto [--ogni 6] -> ingrandimenti a grandezza vera
import os,sys; QUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,QUI); V=os.environ.get('MUOVI',os.path.expanduser('~/in_movimento'))   # V = cartella di lavoro (pesi, testi, clip)
import sys,numpy as np,argparse; from PIL import Image,ImageDraw
p=argparse.ArgumentParser(); p.add_argument('nome'); p.add_argument('box',help='x0,y0,x1,y1 in frazioni'); p.add_argument('--n',type=int,default=12); p.add_argument('--col',type=int,default=6); p.add_argument('--lato',type=int,default=330); p.add_argument('--da',type=int,default=0); p.add_argument('--a',type=int,default=-1); p.add_argument('--out',default='_foglio.jpg'); a=p.parse_args()
x=np.load(f'{V}/usc/{a.nome}.npy',mmap_mode='r'); N,h,w=x.shape[:3]; b=[float(v) for v in a.box.split(',')]; x0,y0,x1,y1=round(b[0]*w),round(b[1]*h),round(b[2]*w),round(b[3]*h); fine=N-1 if a.a<0 else a.a
idx=np.unique(np.linspace(a.da,fine,a.n).round().astype(int)); W=a.lato; H=round(W*(y1-y0)/(x1-x0)); r=-(-len(idx)//a.col); f=Image.new('RGB',(a.col*W,r*H)); d=ImageDraw.Draw(f)
for j,i in enumerate(idx): f.paste(Image.fromarray(x[i,y0:y1,x0:x1]).resize((W,H),Image.LANCZOS),((j%a.col)*W,(j//a.col)*H)); d.text(((j%a.col)*W+4,(j//a.col)*H+3),str(i),fill=(255,60,60))
f.save(f'{V}/{a.out}',quality=93); print(f.size,idx.tolist())
