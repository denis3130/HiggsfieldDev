# rifinisci.py PIANO.json : ingrandisce una foto di base e rifa' i dettagli a pezzi (viso, mani, maglia...) con zimage.py, poi li incolla con bordi sfumati.
# {"base":"b.png","out":"f.png","w":2048,"h":3072,"modello":..,"testi":..,"giri":[[PEZZO,..],[PEZZO,..]]}   i pezzi dello stesso giro partono tutti dall'immagine com'era all'inizio del giro
# PEZZO = {"nome":"viso","zona":[x0,y0,x1,y1] (in frazioni della foto),"lav":[w,h] (misura a cui si lavora),"forza":.3,"seme":1,"passi":5,"prompt":"...","bordo":80,"tinta":40}
# "maschera":"m.png" (grigia, stessa misura della foto finita) = dove e' nera i pezzi non si incollano (es. il viso che va gia' bene)
# "solo":1 = incolla e basta quello che c'e' gia' (per cambiare bordi e colori senza rifare niente)
import sys,json,os,subprocess,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
P=json.load(open(sys.argv[1])); QUI=os.path.dirname(os.path.abspath(__file__)); W,H=P['w'],P['h']; D=P['out'][:-4]+'_pezzi'; os.makedirs(D,exist_ok=True)
cor=np.asarray(Image.open(P['base']).convert('RGB').resize((W,H),Image.LANCZOS),np.float32).copy()
MA=np.asarray(Image.open(P['maschera']).convert('L'),np.float32)[...,None]/255 if P.get('maschera') else None
def maschera(h,w,b,lati): # 1 dentro, 0 sul bordo, sfumata; i lati che toccano il margine della foto restano pieni
    y=np.ones(h); x=np.ones(w); g=(np.arange(b)+.5)/b; g=g*g*(3-2*g)
    if lati[1]: y[:b]*=g
    if lati[3]: y[-b:]*=g[::-1]
    if lati[0]: x[:b]*=g
    if lati[2]: x[-b:]*=g[::-1]
    return (y[:,None]*x[None])[...,None].astype(np.float32)
def zona(p): # dai numeri in frazioni ai pixel, con la stessa proporzione della misura di lavoro (allarga il lato che manca, resta dentro la foto)
    x0,y0,x1,y1=[a*b for a,b in zip(p['zona'],(W,H,W,H))]; w,h=p['lav']; cx,cy=(x0+x1)/2,(y0+y1)/2; l,a=x1-x0,y1-y0
    if l/a<w/h: l=a*w/h
    else: a=l*h/w
    l,a=min(l,W),min(a,H); x0=min(max(cx-l/2,0),W-l); y0=min(max(cy-a/2,0),H-a); return [round(v) for v in (x0,y0,x0+l,y0+a)]
for gi,giro in enumerate(P['giri']):
    L=[]
    for p in giro:
        x0,y0,x1,y1=p['px']=zona(p); w,h=p['lav']; assert (w//16)*(h//16)%32==0,(p['nome'],'misura'); a=f"{D}/{p['nome']}_da.png"; p['o']=o=f"{D}/{p['nome']}_f{p['forza']}_s{p.get('seme',1)}.png"
        print(p['nome'],p['px'],'ingrandito',round(w/(x1-x0)*W/Image.open(P['base']).width,2),'volte la base',flush=True)
        if not os.path.exists(o) and not P.get('solo'):
            Image.fromarray(cor.round().clip(0,255).astype(np.uint8)).crop((x0,y0,x1,y1)).resize((w,h),Image.LANCZOS).save(a)
            L.append(dict(out=o,da=a,w=w,h=h,forza=p['forza'],seme=p.get('seme',1),passi=p.get('passi',5),prompt=p['prompt']))
    if L: json.dump(dict(modello=P['modello'],testi=P['testi'],lavori=L),open(f'{D}/_giro{gi}.json','w')); subprocess.run([sys.executable,'-I',QUI+'/zimage.py',f'{D}/_giro{gi}.json'],check=True)
    for p in giro:
        if not os.path.exists(p['o']): print('manca',p['nome']); continue
        x0,y0,x1,y1=p['px']; n=np.asarray(Image.open(p['o']).convert('RGB').resize((x1-x0,y1-y0),Image.LANCZOS),np.float32); v=cor[y0:y1,x0:x1]; s=p.get('tinta',40)
        if s: n=n+np.stack([G(v[...,c],s)-G(n[...,c],s) for c in range(3)],-1)*p.get('k_tinta',.8) # il colore di fondo resta quello della base
        m=maschera(y1-y0,x1-x0,p.get('bordo',80),(x0>0,y0>0,x1<W,y1<H))
        if MA is not None: m=m*MA[y0:y1,x0:x1]
        if p.get('maschera'): m=m*np.asarray(Image.open(p['maschera']).convert('L').crop((x0,y0,x1,y1)),np.float32)[...,None]/255 # maschera solo di questo pezzo
        cor[y0:y1,x0:x1]=v+(n-v)*m*p.get('k',1); print('messo',p['nome'],flush=True)
Image.fromarray(cor.round().clip(0,255).astype(np.uint8)).save(P['out']); print('FATTO',P['out'])
