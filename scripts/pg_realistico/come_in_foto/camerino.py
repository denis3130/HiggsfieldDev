# Camerino: figura vestita senza capelli, grano e filo di lana, per provare posa e pieghe in fretta. camerino.py out.png [json] [bordo] [larghezza] [spp]
import sys; A_=sys.argv[:]; sys.argv=['x']
from figura_intera import *
if __name__=='__main__':
    out=A_[1]; c=dict(FIG); c.update(json.loads(A_[2]) if len(A_)>2 and A_[2] else {}); bordo=[float(v) for v in A_[3].split(',')] if len(A_)>3 and A_[3] else None; W=int(A_[4]) if len(A_)>4 else 700; spp=int(A_[5]) if len(A_)>5 else 8; H=W*3//2; ang=float(c.get('ang',6.)); S=scena(); MAG['spalla'],MAG['spalla_d']=tuple(c['spalla']),tuple(c['spalla_d']); MAG['bracci']=dict(L=tuple(c.get('braccio_l',(-7.,8.))),R=tuple(c.get('braccio_r',(-5.,-8.)))); t0=time.time()
    z=np.load('viso_g1.npz'); P=z['P'].astype(float); from testa import FV as TF; Hh=collo_dentro(P[:11248]); q=TF[:11200]; q=q[(q<11248).all(1)&(q>=0).all(1)]; mesh('testa',Hh,q,{},mat('p',Base_Color=(.50,.32,.24),Roughness=.5)); V,F,U,Nv=vesti(c,filo_vero=False); print('vestiti',round(time.time()-t0,1),flush=True)
    a=math.radians(ang); d=np.array([math.sin(a),0,math.cos(a)]); f=np.array([0,-690,0.]); cam=np.array([0,c['quota_cam'],0])+d*c['dist']; r_=np.array([math.cos(a),0,-math.sin(a)]); piedi=[((s_.mean(0)*[1,0,1])@r_/1000,-((s_.mean(0)*[1,0,1])@d)/1000) for s_ in c['_suole']]
    CG.suole([np.stack([(s_*[1,0,1])@r_/1000,-((s_*[1,0,1])@d)/1000],-1) for s_ in c['_suole']])
    if c.get('suolo',1): CG.terra(6.,piedi)
    p=luce(c,ang); camera(cam,f,2050,(W,H),fstop=16,fuoco=(0,-300,40))
    if bordo: S.render.use_border=S.render.use_crop_to_border=True; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=bordo
    x=scatta(S,out,spp,None); sviluppo(x,out,p,c['esp']); print('tot',round(time.time()-t0,1))
