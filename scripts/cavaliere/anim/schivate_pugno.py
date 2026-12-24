from mosse_schivate import *
T=mosse(); M=T['GetUp']; R,P=M.mondo(); s=P['RightArm']; h=P['PresaD']
for i in range(0,66,5): 
    d=np.linalg.norm(P['RightHand'][i]-s[i]); g=np.degrees(np.arccos((nz(P['RightForeArm'][i]-s[i])@nz(P['RightHand'][i]-P['RightForeArm'][i])))); print(round(i/60,2),'pugno',np.round(100*(h[i]+M.strada[i])).tolist(),'spalla',np.round(100*(s[i]+M.strada[i])).tolist(),'gomito',round(g))
