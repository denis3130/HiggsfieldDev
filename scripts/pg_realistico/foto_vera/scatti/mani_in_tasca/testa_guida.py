# testa_guida.py IN.png OUT.png : piccoli aiuti prima del giro di dettaglio sulla testa (misure su 3072x4608): via i luccichii, qualche ciuffetto in piu' al centro della frangia.
import sys,numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G, grey_opening, median_filter, label, distance_transform_edt as EDT
I=np.asarray(Image.open(sys.argv[1]).convert('RGB'),np.float32)/255; I=I.copy(); L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); R=np.random.default_rng(5); K=4
# --- luccichii: punti piccoli piu' chiari e piu' caldi di quello che hanno intorno, dentro i capelli
Z=(slice(200,1450),slice(1080,2110)); A=I[Z]; Y=A@L; capelli=G(Y,5)<.40; b=np.stack([median_filter(A[...,k],13) for k in range(3)],-1); punto=((A-b).max(-1)>.075)&capelli; lab,n=label(punto,np.ones((3,3))); gr=np.bincount(lab.ravel()); gr[0]=10**6
hh=np.zeros(n+1); ys,xs=np.nonzero(punto); y0=np.full(n+1,10**6); y1=np.zeros(n+1); x0=y0.copy(); x1=y1.copy(); np.minimum.at(y0,lab[ys,xs],ys); np.maximum.at(y1,lab[ys,xs],ys); np.minimum.at(x0,lab[ys,xs],xs); np.maximum.at(x1,lab[ys,xs],xs); lungo=np.maximum(y1-y0,x1-x0)+1
buoni=(gr<120)&(lungo<13); m=G(buoni[lab].astype(np.float32)*punto,1.6).clip(0,.35)/.35; I[Z]=A+(b-A)*m[...,None]; print('luccichii tolti',int(buoni.sum()))
# --- frangia: qualche capello al centro, di lunghezza diversa
T=[]
for cx,top,tip,larg,pende in ((1581,418,509,9.,-3.),(1606,414,500,8.,5.),(1594,410,478,7.,1.)): # ciuffetti: capelli che si stringono in una punta
    for k in range(15):
        s=R.normal(0,.55); t=np.linspace(0,1,20); f=tip+R.normal(0,7); xs=cx+s*larg*(1-.88*t**1.3)+pende*t**1.5; ys=top+R.uniform(-8,8)+(f-top)*t; v=R.uniform(.085,.15); T.append((xs,ys,R.choice([1.3,1.7,2.2]),(v*1.16,v*.97,v*.88),.50*st(t,-.02,.35)*(1-t**4)))
Z=(slice(395,545),slice(1500,1680)); h,w=150,180; A=I[Z]
for xs,ys,lar,col,op in T:
    al=Image.new('L',(w*K,h*K),0); d=ImageDraw.Draw(al); q=[((a-1500)*K,(b-395)*K) for a,b in zip(xs,ys)]
    for i in range(len(q)-1): d.line((q[i],q[i+1]),fill=int(255*op[i]),width=max(1,int(round(lar*K*(1-.6*i/len(q))))))
    a=np.asarray(al.resize((w,h),Image.BOX),np.float32)[...,None]/255; A=A*(1-a)+np.array(col,np.float32)*a
I[Z]=A; Image.fromarray((I.clip(0,1)*255+.5).astype(np.uint8)).save(sys.argv[2]); print('ok')
