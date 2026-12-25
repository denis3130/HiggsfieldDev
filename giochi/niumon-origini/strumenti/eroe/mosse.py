# foglio delle mosse: una riga per mossa, 9 pose, di tre quarti, con la linea di terra
import sys,glob,os,json,struct,time; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from rig import *; from vedi import *
from PIL import ImageDraw,ImageFont; from multiprocessing import Pool
def nome(f): b=open(f,'rb').read(120000); l=struct.unpack('<I',b[12:16])[0]; b=open(f,'rb').read(20+l); return json.loads(b[20:20+l])['animations'][0]['name'].split('|')[1]
def riga(a):
    f,n,giro=a; r=Rig(f); c=r.clip[0]; tt=np.linspace(c['da'],c['dur'],n); hip=r.nomi.index('mixamorig:Hips'); o=[]
    for t in tt:
        G=r.posa(c,t); P,N=r.pelle(G); h=G[hip][:3,3]; v=Vedi(P,r.i,N); im=v.foto(giro,6,(h[0],.86,h[2]),1.42,(280,400),'argilla',1).copy(); y=int(400/2+(.86*np.cos(np.radians(6)))/1.42*280); 
        if y<400: im[y:y+1]=(im[y:y+1]*.5+np.array([200,60,40])*.5).astype(np.uint8)
        o.append(im)
    im=Image.fromarray(np.concatenate(o,1)); d=ImageDraw.Draw(im); h0,h1=[r.posa(c,t)[hip][:3,3] for t in(c['da'],c['dur'])]; d.text((8,6),f"{c['nome'].split('|')[1]}  {c['dur']-c['da']:.2f}s  avanza {h1[2]-h0[2]:+.2f}  lato {h1[0]-h0[0]:+.2f}",fill=(20,20,20),font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',22) if os.path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf') else None); return np.asarray(im)
if __name__=='__main__':
    t=time.time(); u=sys.argv[1]; ff=sys.argv[2:]
    with Pool(4) as p: R=p.map(riga,[(f,9,40) for f in ff],chunksize=1)
    Image.fromarray(np.concatenate(R,0)).save(u,quality=88); print(u,round(time.time()-t,1))
