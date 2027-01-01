# Le linee di luce sui capelli, lette dalla foto una per una: creste sottili e chiare -> linee continue (px) con la loro intensita'. riflessi.py prova.png
import numpy as np,sys; from PIL import Image; import flusso as FL
from scipy.ndimage import gaussian_filter as G, map_coordinates as mc, label, grey_opening
from skimage.morphology import skeletonize
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
def cresta(L,s):
    """quanto un punto sta su una linea chiara larga circa 2s px, e la direzione della linea"""
    g=lambda oy,ox:G(L,s,order=(oy,ox))*s*s; yy,xx,xy=g(2,0),g(0,2),g(1,1); t=.5*np.arctan2(2*xy,xx-yy); r=np.sqrt(((xx-yy)/2)**2+xy**2); l1,l2=(xx+yy)/2-r,(xx+yy)/2+r; return np.maximum(-l1,0)*(np.abs(l2)<.6*np.abs(l1)),t+np.pi/2        # l1 = curvatura attraverso la linea (negativa se chiara)
def segui(m,peso):
    """scheletro -> catene ordinate di punti (y,x), spezzate negli incroci"""
    p=set(map(tuple,np.argwhere(m))); V=[(a,b) for a in (-1,0,1) for b in (-1,0,1) if a or b]; vic=lambda q:[(q[0]+a,q[1]+b) for a,b in V if (q[0]+a,q[1]+b) in p]; gr={q:vic(q) for q in p}; fatti=set(); C=[]
    ini=[q for q in p if len(gr[q])!=2]+list(p)
    for q in ini:
        for n in gr[q]:
            if (q,n) in fatti: continue
            c=[q,n]; fatti|={(q,n),(n,q)}
            while len(gr[c[-1]])==2:
                z=[k for k in gr[c[-1]] if k!=c[-2]]
                if not z or (c[-1],z[0]) in fatti: break
                fatti|={(c[-1],z[0]),(z[0],c[-1])}; c.append(z[0])
            C.append(np.array(c,float))
    return C
def leggi(soglia=.030,minimo=13,zona=None,l=None,flusso=None,storto=.60):
    """-> lista di (punti (n,2) x,y dall'alto in basso; intensita' (n,) = luce in piu' x larghezza, in px lineari)"""
    I=np.asarray(Image.open(FL.FOTO_).convert('RGB')).astype(float)/255; lin=np.where(I<=.04045,I/12.92,((I+.055)/1.055)**2.4); L=I@np.array([.2126,.7152,.0722]); l=lin@np.array([.2126,.7152,.0722]) if l is None else l.astype(float); H,W=L.shape
    R=np.maximum(cresta(L,1.1)[0],cresta(L,1.7)[0]); m=(R>soglia)&(zona if zona is not None else True); m=skeletonize(G(m.astype(float),.7)>.45); C=segui(m,R); base=np.minimum(grey_opening(l,size=(7,7)),G(l,4.)); ec=l-base; out=[]
    # unisce i pezzi in fila: la luce salta un tratto ma il capello e' lo stesso
    C=[c for c in C if len(c)>4]; C=[c if c[-1,0]>=c[0,0] else c[::-1] for c in C]; cambia=True
    while cambia:
        cambia=False; C.sort(key=lambda c:c[0,0]); te=np.array([c[0] for c in C]); d0=np.array([(lambda v:v/np.linalg.norm(v))(c[min(7,len(c)-1)]-c[0]) for c in C]); uso=np.zeros(len(C),bool); N=[]
        for i,c in enumerate(C):
            if uso[i]: continue
            uso[i]=True; d=c[-1]-c[max(-8,-len(c))]; d/=np.linalg.norm(d); v=te-c[-1]; n=np.linalg.norm(v,axis=1)+1e-9; ok=(~uso)&(n<13)&((v@d)/n>.90)&((d0@d)>.90); k=np.flatnonzero(ok)
            if len(k): j=k[n[k].argmin()]; uso[j]=True; N.append(np.concatenate([c,C[j]])); cambia=True
            else: N.append(c)
        C=N
    for c in C:
        s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]
        if s[-1]<minimo: continue
        n=max(6,int(s[-1]/2.5)); t=np.linspace(0,s[-1],n); q=np.stack([np.interp(t,s,c[:,k]) for k in (0,1)],1)
        if flusso is not None:                                                # una linea che attraversa le ciocche non e' un capello: si scarta
            d=np.diff(q,axis=0); th=2*np.arctan2(d[:,0],d[:,1]); v=[mc(f,[q[:-1,0],q[:-1,1]],order=1) for f in flusso]
            if np.mean(np.cos(th)*v[0]+np.sin(th)*v[1])<storto: continue
        for _ in range(12): q[1:-1]=.25*q[:-2]+.5*q[1:-1]+.25*q[2:]
        g=np.gradient(q,axis=0); g/=np.linalg.norm(g,axis=1,keepdims=True)+1e-9; no=np.stack([-g[:,1],g[:,0]],1); o=np.arange(-3,3.1,.5); v=np.stack([mc(ec,[q[:,0]+no[:,0]*a,q[:,1]+no[:,1]*a],order=1,mode='nearest') for a in o]); w=np.maximum(v,0).sum(0)*.5
        out.append((q[:,::-1].copy(),w))
    return out
if __name__=='__main__':
    from ciocche_foto import mappe; M=mappe(); z=(M['a']>.25)&(np.arange(1995)[:,None]<1040); T=leggi(zona=z); print('linee',len(T),'lunghezza mediana px',np.median([len(a)*2.5 for a,_ in T]),'intensita',np.percentile([w.mean() for _,w in T],[5,50,95]).round(3)); from PIL import ImageDraw; k=2; I=Image.open(FL.FOTO_).convert('RGB').crop((150,0,1000,1000)).resize((850*k,1000*k)); J=Image.new('RGB',I.size); d=ImageDraw.Draw(J)
    for a,w in T: v=int(np.clip(60+255*min(w.mean()*1.2,1),0,255)); d.line([((x-150)*k,y*k) for x,y in a],fill=(v,v,255),width=2)
    O=Image.new('RGB',(I.width*2,I.height)); O.paste(I,(0,0)); O.paste(J,(I.width,0)); O.resize((O.width//2,O.height//2)).save(sys.argv[1])
