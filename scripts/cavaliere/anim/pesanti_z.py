from mosse_pesanti import *
# scatti: accelerazione angolare per osso, tutte le mosse
for n,f in TUTTE.items():
    M=f(); R,_=M.mondo(); o=[]
    for k in ('Hips','Spine','Head','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot'):
        D=np.swapaxes(R[k][:-1],-1,-2)@R[k][1:]; q=glb.quat(D); q=q*np.sign(q[:,3:]+1e-12); v=np.degrees(2*q[:,:3]); a=np.linalg.norm(np.diff(v,axis=0),axis=1); i=a.argmax(); o.append((round(float(a[i]),1),k,round((i+1)/60,3)))
    print(n,sorted(o)[::-1][:5])
