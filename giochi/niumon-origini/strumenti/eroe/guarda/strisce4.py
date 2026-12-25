# strisce di fotogrammi con la pelle nuova: python strisce4.py out.jpg "mossa[:a-b] mossa ..." [n=12] [giro=35] [px=190x250] [modo=colore|argilla] [spada=1]
from pelle4 import *; from multiprocessing import Pool; import time; from PIL import Image,ImageDraw,ImageFont
out,lista=sys.argv[1:3]; n=int(sys.argv[3]) if len(sys.argv)>3 else 12; giro=float(sys.argv[4]) if len(sys.argv)>4 else 35; px=tuple(int(x) for x in (sys.argv[5] if len(sys.argv)>5 else '190x250').split('x')); modo=sys.argv[6] if len(sys.argv)>6 else 'colore'; arm=int(sys.argv[7]) if len(sys.argv)>7 else 1; DA=sys.argv[8] if len(sys.argv)>8 else 'gioco2'
q=np.load(D0+'gioco_pesi4.npz'); PES=dict(o=q['o'],ww=q['ww']); T=np.asarray(Image.open(D0+'gioco_file/eroe_c2.webp').convert('RGB')) if modo=='colore' else None; F_=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',14)
IG=np.load(D0+'gioco_file/eroe.npz') if modo=='colore' else None
UU=GU['U'].copy(); I1=GU['L1'] if 'L1' in GU.files else IT
def uno(a):
    k,t=a; p,nn,X,R=posa(k,t,PES,DA); im=None; W,Hh=px; la=1.9*W/Hh; c=np.array([X[0,0],.86 if X[0,1]>.35 else .6,X[0,2]]); v=Vedi(p,I1,None if modo=='argilla' else nn,UU,TT if modo=='colore' else None); im=Image.fromarray(v.foto(giro,8,tuple(c),la,px,modo,1)); g=ImageDraw.Draw(im); ga,e=np.radians(giro),np.radians(8); dd=np.array([np.sin(ga)*np.cos(e),np.sin(e),np.cos(ga)*np.cos(e)]); r=np.array([np.cos(ga),0,-np.sin(ga)]); uu=np.cross(dd,r); pr=lambda q:(((q-c)@r/la+.5)*W,(.5-((q-c)@uu)/(la*Hh/W))*Hh)
    y=pr(np.array([X[0,0],0,X[0,2]]))[1]; g.line([(0,y),(W,y)],fill=(200,60,40))
    if arm: s0,s1=spada(R,X); g.line([pr(s0),pr(s1)],fill=(30,120,255),width=3)
    g.text((4,3),f'{k[:14]} {t}',fill=(15,15,15),font=F_); return np.asarray(im)
if modo=='colore': # due fogli affiancati: corpo e testa
    a=np.asarray(Image.open(D0+'gioco_file/eroe_c2.webp').convert('RGB')); b=np.asarray(Image.open(D0+'gioco_file/eroe_t2.webp').convert('RGB')); TT=(np.clip((np.concatenate([a,b],1)/255.)*1.7,0,1)*255).astype(np.uint8); na=int(GU['na']); UU=UU%1.0000001; UU[:,0]=UU[:,0]*.5+np.where(np.arange(len(UU))<na,0,.5)
L=[]
for s in lista.split():
    k,*r=s.split(':'); N=len(np.load(D0+f'mosse/{DA}/{k}.npz')['Q']); a,b=(0,N-1) if not r else [int(x) for x in r[0].split('-')]; L+=[(k,int(t)) for t in np.linspace(a,b,n).round()]
if __name__=='__main__':
    t=time.time()
    with Pool(4) as p: I=p.map(uno,L,2)
    foglio([I[i:i+n] for i in range(0,len(I),n)],out); print(out,len(I),round(time.time()-t,1),'s')
