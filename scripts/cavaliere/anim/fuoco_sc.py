import os; os.environ['SCARTI']='1'
from mosse_fuoco import *; import mosse_fuoco as F,sys
for n in sys.argv[1:]:
    M=F.FAI[n](); R,P=M.mondo(); print(n,'salto giro',round(getattr(M,'salto',0)))
    for k in ('RightArm','RightForeArm','RightHand','LeftArm','LeftForeArm','LeftHand'):
        g=np.degrees(np.arccos(np.clip((np.trace(np.swapaxes(R[k][:-1],-1,-2)@R[k][1:],axis1=1,axis2=2)-1)/2,-1,1)))
        if g.max()>14: print('  scatto',k,[(round(j/60,2),round(float(g[j]))) for j in np.where(g>14)[0]][:14])
