# maschere_ciocche.py BASE.png CARTELLA_PEZZI PUNTE.png GUANCE.png : dove incollare punte e guance rifatte dal modello (misure su 3072x4608): solo i capelli e la striscia subito attorno, lana e pelle restano quelle della base.
import sys,glob,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, gaussian_filter1d as G1, median_filter, distance_transform_edt as EDT, label
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; L=np.array([.299,.587,.114],np.float32); D=sys.argv[2]
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
M=np.zeros((H,W),np.float32)
for nome,(x0,y0,x1,y1) in (('punte_s7',(1200,1225,1560,1425)),('punte_d7',(1600,1235,1960,1435))):
    f=glob.glob(f'{D}/{nome}_f*.png'); Y=G(I[y0:y1,x0:x1]@L,1.); cap=Y<.31
    if f: n=np.asarray(Image.open(f[0]).convert('RGB').resize((x1-x0,y1-y0),Image.LANCZOS),np.float32)/255; cap|=G(n@L,1.)<.31
    lab,_=label(cap); gr=np.bincount(lab.ravel()); gr[0]=0; cap=np.isin(lab,np.where(gr>60)[0]); d=EDT(~cap); M[y0:y1,x0:x1]=np.maximum(M[y0:y1,x0:x1],1-st(d,5,20))
Image.fromarray((M*255).astype(np.uint8)).save(sys.argv[3])
Yg=G(I@L,1.2); ys=np.arange(540,830); yy=np.arange(H)[:,None]; xx=np.arange(W)[None]
def bordo(lim,verso):
    c=[]
    for y in ys: r=Yg[y,lim[0]:lim[1]] if verso>0 else Yg[y,lim[0]:lim[1]][::-1]; i=np.where(r<.27)[0]; i=i[0] if len(i) else len(r)-1; c.append(lim[0]+i if verso>0 else lim[1]-1-i)
    return G1(median_filter(np.array(c,np.float32),21),8)
B=np.zeros((H,W),np.float32); v=st(yy,566,592)*(1-st(yy,782,812))
for lim,verso in (((1390,1478),-1),((1690,1770),1)):
    c=np.interp(np.arange(H),ys,bordo(lim,verso))[:,None]; d=(xx-c)*verso; B=np.maximum(B,st(d,-16,-5)*(1-st(d,34,70))*v) # dal filo sulla pelle fin dentro la ciocca
Image.fromarray((B*255).astype(np.uint8)).save(sys.argv[4]); print('punte',round(float(M.sum())),'guance',round(float(B.sum())))
