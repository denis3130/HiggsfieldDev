# prova_mani.py out.png [json]  -> le due mani ingrandite nella luce vera, con le maniche (camera della figura)
import sys; A_=sys.argv[:]; sys.argv=['x']
from figura_intera import *
from PIL import Image
c=dict(FIG); c.update(json.loads(A_[2]) if len(A_)>2 else {}); ang=6.; S=scena(); MAG['spalla'],MAG['spalla_d']=tuple(c['spalla']),tuple(c['spalla_d']); MAG['bracci']=dict(L=tuple(c.get('braccio_l',(-7.,8.))),R=tuple(c.get('braccio_r',(-1.,-8.)))); t0=time.time(); V,F,U,Nv=vesti(c,filo_vero=False)
a=math.radians(ang); d=np.array([math.sin(a),0,math.cos(a)]); cam=np.array([0,c['quota_cam'],0])+d*c['dist']; p=luce(c,ang); luce_mani(c,ang); I=[]
for l in 'RL':
    W=c['_mano'+l]; m=(W.max(0)+W.min(0))/2+[0,18,0]
    for off,al in (((0,0,0),300),)+((((2600,500,0) if l=='L' else (-2600,500,0)),300),):
        camera(cam+np.array(off,float),m,al,(620,620),fstop=16,fuoco=tuple(m)); x=scatta(S,'_pm.png',20,None); sviluppo(x,'_pm.png',p,c['esp']); I.append(np.array(Image.open('_pm.png').convert('RGB')))
Image.fromarray(np.hstack(I)).save(A_[1]); print('tot',round(time.time()-t0,1))
