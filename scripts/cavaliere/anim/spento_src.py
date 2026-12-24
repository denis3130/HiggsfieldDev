import sys
from chiavi import *
if sys.argv[1]=='info':
    print({n:np.round(PB[n],3).tolist() for n in ('Hips','Spine','neck','Head','LeftArm','RightArm','LeftForeArm','LeftHand','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase')}, OP)
    f=fonte('stile:DragLeftLeg_FW'); 
    sys.exit()
for v in sys.argv[1:]:
    q=v.rsplit(':',2); M=Mossa.da(q[0],float(q[1]),None if q[2]=='-' else float(q[2])).dita('D'); print(v,M.dur,np.round(M.p[-1],2)); foglio(M,'prove/ani_spento_src_%s.png'%q[0].replace(':','_'),12,viste=(20,90),w=150,h=200,scia=False)
