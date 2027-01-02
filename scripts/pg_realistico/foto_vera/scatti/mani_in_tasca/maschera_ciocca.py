# maschera_ciocca.py BASE.png PEZZO.png x0 y0 x1 y1 CAPELLI_MASC.png OUT.png [CIMA_MASC.png ROSA_MASC.png] : dove incollare la ciocca sinistra rifatta: cielo, capelli (di prima e nuovi) e la lana subito attorno, che nella base era puntinata. Viso e collo alto restano quelli della base. ROSA_MASC = la cima rifatta si usa solo sopra la frangia.
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as EDT, grey_closing, label
B=Image.open(sys.argv[1]).convert('RGB'); x0,y0,x1,y1=map(int,sys.argv[3:7]); L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
b=np.asarray(B.crop((x0,y0,x1,y1)),np.float32)/255@L; n=np.asarray(Image.open(sys.argv[2]).convert('RGB').resize((x1-x0,y1-y0),Image.LANCZOS),np.float32)/255@L; M=np.asarray(Image.open(sys.argv[7]).convert('L'),np.float32)/255; yy,xx=np.mgrid[y0:y1,x0:x1].astype(np.float32)
manica=(xx<1255)&(yy>1330); cap=np.zeros(b.shape,bool)
for Y in (b,n): cap|=((Y<np.minimum(.30,G(Y,30)*.72))|(Y<.20))&~manica
lab,k=label(cap); gr=np.bincount(lab.ravel()); cap=cap&(gr[lab]>60)
vicino=G(1-st(EDT(~cap),16,34),5); viso=np.exp(-(((xx-1586)/158)**2+((yy-655)/222)**2)**4); collo=st(xx,1408,1436)*st(yy,770,800)*(1-st(yy,1066,1090)) # il collo alto: solo i capelli, senza la lana attorno
stretto=G(1-st(EDT(~cap),1,6),1.5); w=vicino*(1-collo)+stretto*collo; w=np.maximum(w,M[y0:y1,x0:x1]*(1-st(yy,1040,1090))*(1-collo)); w=G(grey_closing(w,(21,21)),2.5); w=w*(1-viso*st(xx,1395,1425))
O=np.asarray(Image.open(sys.argv[7]).convert('L'),np.float32).copy()/255; O[y0:y1,x0:x1]=w; Image.fromarray((O.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[8]); print('maschera: coperto',round(float(w.mean()),3))
if len(sys.argv)>9:
    C=np.asarray(Image.open(sys.argv[9]).convert('L'),np.float32); r=np.arange(C.shape[0],dtype=np.float32)[:,None]; Image.fromarray((C*(1-st(r,325,387))+.5).astype(np.uint8)).save(sys.argv[10])
