# prova_piedi.py out.png [json] -> gli stivaletti ingranditi con la luce e la terra vere
import sys; A_=sys.argv[:]; sys.argv=['x']
from figura_intera import *
c=dict(FIG); c.update(json.loads(A_[2]) if len(A_)>2 else {}); ang=6.; S=scena(); MAG['spalla'],MAG['spalla_d']=tuple(c['spalla']),tuple(c['spalla_d']); MAG['bracci']=dict(L=tuple(c.get('braccio_l',(-7.,8.))),R=tuple(c.get('braccio_r',(-1.,-8.)))); t0=time.time(); V,F,U,Nv=vesti(c,filo_vero=False)
a=math.radians(ang); d=np.array([math.sin(a),0,math.cos(a)]); cam=np.array([0,c['quota_cam'],0])+d*c['dist']; r_=np.array([math.cos(a),0,-math.sin(a)]); piedi=[((s_.mean(0)*[1,0,1])@r_/1000,-((s_.mean(0)*[1,0,1])@d)/1000) for s_ in c['_suole']]
CG.suole([np.stack([(s_*[1,0,1])@r_/1000,-((s_*[1,0,1])@d)/1000],-1) for s_ in c['_suole']]); CG.terra(6.,piedi); p=luce(c,ang); luce_figura(c,ang); m=np.array([-20,-1455,0.]); camera(cam,m,380,(1100,800),fstop=16,fuoco=tuple(m)); x=scatta(S,A_[1],16,None); sviluppo(x,A_[1],p,c['esp']); print('tot',round(time.time()-t0,1))
