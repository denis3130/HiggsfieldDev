# python orlo_foto.py out.jpg "mossa:t mossa:t" giro nome=pesi.npz ... : bacino da vicino, una riga per ogni tipo di pesi
from pelle4 import *; from multiprocessing import Pool; from PIL import Image,ImageDraw,ImageFont
out,lista,giro=sys.argv[1:4]; giro=float(giro); PV=[a.split('=') for a in sys.argv[4:]]; PES={a:(lambda q:dict(o=q['o'],ww=q['ww']))(np.load(D0+b)) for a,b in PV}; F_=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',15)
a=np.asarray(Image.open(D0+'gioco_file/eroe_c2.webp').convert('RGB')); b=np.asarray(Image.open(D0+'gioco_file/eroe_t2.webp').convert('RGB')); TT=(np.clip((np.concatenate([a,b],1)/255.)*1.7,0,1)*255).astype(np.uint8); na=int(GU['na']); UU=GU['U']%1.0000001; UU[:,0]=UU[:,0]*.5+np.where(np.arange(len(UU))<na,0,.5); I1=GU['L1'] if 'L1' in GU.files else IT
def uno(a):
    pe,m=a; k,t=m.split(':'); D0b='../mosse_n/gioco2'; p,nn,X,R=posa(k,int(t),PES[pe],D0b); f=R[K['Hips']][:,2]; g0=np.degrees(np.arctan2(f[0],f[2])); c=X[K['Hips']]; W,H=300,260; v=Vedi(p,IT,nn,UU,TT); im=Image.fromarray(v.foto(g0+giro,6,(c[0],c[1]-.06,c[2]),.62,(W,H),'colore',2)); ImageDraw.Draw(im).text((5,4),f'{pe} {m}',fill=(200,30,30),font=F_); return np.asarray(im)
if __name__=='__main__':
    L=[(p,m) for p in PES for m in lista.split()]; n=len(lista.split())
    with Pool(4) as q: I=q.map(uno,L,1)
    Image.fromarray(np.concatenate([np.concatenate(I[i:i+n],1) for i in range(0,len(I),n)],0)).save(out,quality=92); print(out,len(I))
