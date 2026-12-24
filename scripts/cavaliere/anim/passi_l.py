from mosse_passi import *
from passi_base import _yxz
for n in sys.argv[1:]:
    M=ELENCO[n](); b,a,z=M.lama(); d=nz(a-b)*[-1,1,1]; R,P=M.mondo(); e=_yxz(R['Spine']@RB['Spine'].T); h=_yxz(R['Hips'])
    print(n,'i, L mondo, y mano, y punta, petto (imb incl piega), bacino'); [print(i,np.round(d[i],2),round(float(P['PresaD'][i,1]),2),round(float(a[i,1]),2),np.round(e[i]),np.round(h[i]),np.round(100*M.p[i],1)) for i in range(0,M.T,4)]
