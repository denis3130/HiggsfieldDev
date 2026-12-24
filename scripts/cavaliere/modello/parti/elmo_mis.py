import sys,os; sys.path.insert(0,'../cav/modello')
import numpy as np, parti_io as IO
from raggi import Raggi
from vedi import triangoli
pz=[p for p in IO.altri('elmo') if not p.nome.startswith(('arm_', 'vis_', 'man_'))]
def mk(f):
    V,F,o=[],[],0; nn=[]
    for p in pz:
        if f(p): T=triangoli(p)[0]; V.append(p.V);F.append(T+o);o+=len(p.V); nn+= [p.nome]*len(T)
    return Raggi(np.concatenate(V),np.concatenate(F))
sx=lambda p: any('LeftSpall' in k or 'LeftLama' in k for k in p.W)
R=mk(lambda p: not sx(p))
np.set_printoptions(linewidth=220,precision=3,suppress=True)
r=np.arange(.08,.24,.01); print('r      ',r)
for a in range(-180,180,15):
    x=r*np.sin(np.radians(a)); y=-.036-r*np.cos(np.radians(a)); O=np.stack([x,y,np.full(len(r),1.75)],-1); d=1.75-R.distanza(O,np.tile([0,0,-1.],(len(r),1)),.6); d[d<1.40]=np.nan; print('%5d'%a,d)
RL=mk(sx)
for a in range(30,160,15):
    x=r*np.sin(np.radians(a)); y=-.036-r*np.cos(np.radians(a)); O=np.stack([x,y,np.full(len(r),1.46)],-1); d=RL.distanza(O,np.tile([0,0,1.],(len(r),1)),.6); print('sotto sx',a,1.46+d)
print([p.nome for p in pz if p.V[:,2].max()>1.5 and np.hypot(p.V[:,0],p.V[:,1]).min()<.2])
# tabella delle quote da coprire (mm) per il camaglio
from scipy.ndimage import maximum_filter, gaussian_filter
AA=np.arange(-180,180,7.5); RR=np.arange(.085,.240,.0075); T=np.zeros((len(AA),len(RR)))
alto=mk(lambda p: not sx(p) and 'ventola' not in p.nome and 'cinghia_bretella' not in p.nome)
for i,a in enumerate(AA):
    for da in (-2.5,0,2.5):
        for dr in (-.0025,0,.0025):
            q=RR+dr; x=q*np.sin(np.radians(a+da)); y=-.036-q*np.cos(np.radians(a+da)); O=np.stack([x,y,np.full(len(q),1.62)],-1); d=1.62-alto.distanza(O,np.tile([0,0,-1.],(len(q),1)),.6); d[~np.isfinite(d)]=1.36; T[i]=np.maximum(T[i],d)
open('parti/elmo_quote.py','w').write('# quote (mm) di corazza, farsetto, manto e coppa destra sotto il camaglio: righe = angolo da -180 a passo 7.5, colonne = raggio da 85 mm a passo 7.5\nimport numpy as np\nT = np.array('+repr((T*1000).round().astype(int).tolist()).replace('], [','],\n [')+') / 1000.\n')
