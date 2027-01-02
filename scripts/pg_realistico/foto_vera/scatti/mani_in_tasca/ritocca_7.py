# ritocca_7.py IN.png OUT.png : due nei rimasti nei capelli dopo l'ultimo passaggio (misure su 3072x4608).
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, median_filter
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255
st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# puntini chiari tra capelli e collo, a destra: coperti con le ciocche subito accanto
y0,y1,x0,x1=796,868,1690,1734; yy,xx=np.mgrid[y0:y1,x0:x1]; w=st(yy,800,812)*(1-st(yy,846,862))*st(xx,1702,1707)*(1-st(xx,1718,1728)); z=(slice(y0,y1),slice(x0,x1)); S=I[y0:y1,x0+22:x1+22].copy(); I[z]=I[z]+(S-I[z])*w[...,None]
# lineetta rossiccia di traverso tra le punte di sinistra
y0,y1,x0,x1=1240,1290,1306,1356; yy,xx=np.mgrid[y0:y1,x0:x1]; w=st(yy,1254,1259)*(1-st(yy,1271,1276))*st(xx,1310,1318)*(1-st(xx,1342,1350)); z=(slice(y0,y1),slice(x0,x1)); A=I[z]; I[z]=A+(np.stack([median_filter(A[...,k],size=(31,1)) for k in range(3)],-1)-A)*w[...,None]
Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
