import sys
from mosse_schivate import *
def giri(R): return np.degrees(np.arccos(np.clip((np.trace(np.swapaxes(R[:-1],-1,-2)@R[1:],axis1=1,axis2=2)-1)/2,-1,1)))
def salti(M,n=8):
    R,P=M.mondo(); o=[]
    for b in ('Hips','Spine','Head','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot'):
        g=giri(R[b]); d=np.abs(np.diff(g)); i=d.argmax(); o.append((round(float(d.max()),1),b,round((i+1)/M.fps,3),np.round(g[max(0,i-1):i+4],0).tolist()))
    return sorted(o,reverse=True)[:n]
if __name__=='__main__':
    for n in sys.argv[1:]: print(n); [print('  ',r) for r in salti(TUTTE[n]())]
