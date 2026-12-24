# cerca nelle riprese il ciclo più pulito: dritto, veloce il giusto, inizio e fine uguali. L'inizio è quando il piede sinistro è più avanti del bacino
import sys
from chiavi import *
from scipy.signal import find_peaks
an=lambda u: math.degrees(math.atan2(u[0],u[2])); w180=lambda a:(a+180)%360-180
def cerca(v, ns=(1,2), giu=4, fine=70):
    f=fonte(v); M=Mossa.da(v,2,min(fine,(f.T-2)/f.fps),fps=30,gira=False,terra=False); R,P=M.mondo(); fps=30
    dr=nz(gaussian_filter1d(np.gradient(M.p*[1,0,1],axis=0),12,axis=0)); s=((P['LeftToeBase']-M.p)*dr).sum(1); c,_=find_peaks(gaussian_filter1d(s,1.5),distance=14,prominence=.12)
    q=np.concatenate([M.L[k][:,:,:2].reshape(M.T,-1) for k in ('Spine02','Spine','LeftUpLeg','LeftLeg','RightUpLeg','RightLeg','LeftArm','RightArm','neck','Head')],1)
    for n in ns:
        o=[]
        for a,i in enumerate(c[:-n]):
            j=c[a+n]; d=(M.p[j]-M.p[i])*[1,0,1]; du=(j-i)/fps; ve=np.linalg.norm(d)/du
            if ve<.25 or du>3.6: continue
            m=(i+j)//2; d1=(M.p[m]-M.p[i])*[1,0,1]; d2=(M.p[j]-M.p[m])*[1,0,1]; cu=w180(an(d2)-an(d1)); h=R['Hips'][i:j,:,2].mean(0); gi=w180(an(h)-an(d)); gg=w180(an(R['Hips'][j][:,2])-an(R['Hips'][i][:,2])); e=np.linalg.norm(q[i]-q[j])/math.sqrt(10)*57.3
            o.append((e+abs(gg)*.5+abs(cu)*.15,f'{i/fps+2:.2f}-{j/fps+2:.2f} dur {du:.2f} vel {ve:.2f} curva {cu:.0f} corpo {gi:.0f} giro {gg:.0f} diff {e:.1f}'))
        o.sort(); print(v,'passi',n,'trovati',len(o)); [print('  ',x[1]) for x in o[:giu]]
if __name__=='__main__': [cerca(v) for v in sys.argv[1:]]
