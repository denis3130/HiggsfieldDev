# com'è la ripresa nuda: python passi_v0.py nome=voce,a,b,dur ...
from passi_base import *
from passi_base import _yxz, _frazione
for s in sys.argv[1:]:
    n,r=s.split('='); v,a,b,d=r.split(','); b=float(b); M=grezzo(v,float(a),b if b else fonte(v).t[-1],float(d)); st={l:appoggio(M,l) for l in 'SD'}; R,P=M.mondo(); print(n,M.T,'appoggi',st,'vel',velocita_ciclo(M),'yaw bacino/petto',np.round(_yxz(M.L['Hips'][:-1]).mean(0)),np.round(_yxz(R['Spine'][:-1]).mean(0)),'suggiu',round(100*float(np.ptp(M.p[:,1])),1)); foglio(M,f'prove/ani_passi_v0_{n}.png',n=8,viste=(90,180),spada=False,w=130,h=190)
