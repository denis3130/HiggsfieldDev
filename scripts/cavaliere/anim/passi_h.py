from passi_base import *
for v,d in (('ual:Jog_Fwd_Loop',.74),('ual:Sprint_Loop',.68)):
    M=grezzo(v,0,None,d)
    for l in 'SD':
        t,p=suole(M,l); n=M.T-1; q=.5*(t+p); vz=np.gradient(q[:,2])*60; h=np.minimum(t[:,1],p[:,1]); print(v,l,[(i,round(100*float(t[i,1])),round(100*float(p[i,1])),round(float(vz[i]),1)) for i in range(0,n,2)])
