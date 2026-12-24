from fuoco_mis import *; import mosse_fuoco as F
M=F.dead(); R,P=M.mondo()
for t in (.9,1.1,1.6,2.05,2.4,2.48,2.56,2.6,2.64,2.7,2.76,2.8,2.84,2.9,2.96,3.04): i=int(t*60+.5); print(t,'giu',round(100*(M.p[i,1]-PB['Hips'][1]),1),'anca D/S',[round(100*float(P[k+'UpLeg'][i,1]),1) for k in ('Right','Left')],'gin D',np.round(100*P['RightLeg'][i]*FL,0),'S',np.round(100*P['LeftLeg'][i]*FL,0))
