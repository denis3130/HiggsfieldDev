from mosse_schivate import *
def d(M,i,e):
    R,P=M.mondo(); b,a,_=M.lama('D',-.14,1.07); s=getattr(M,'strada',np.zeros((M.T,3))); print(e,round(i/60,2),'mano',np.round(100*(P['PresaD'][i]+s[i]),1),'gomito',np.round(100*(P['RightForeArm'][i]+s[i]),1),'spalla',np.round(100*(P['RightArm'][i]+s[i]),1),'pomo',np.round(100*b[i],1),'punta',np.round(100*a[i],1))
K=knockdown(); 
for i in (40,46,52,60,71): d(K,i,'K')
U=getup(K)
for i in (0,1,2,5,12,20): d(U,i,'U')
