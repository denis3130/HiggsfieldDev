import sys; sys.path[:0]=['../cav/modello','../cav/modello/parti']
import numpy as np, lamiera as L
np.set_printoptions(precision=3,suppress=True,linewidth=200)
R=L.corpo()['alberi']['tutto']; h=np.linspace(0,np.pi,13); D=np.stack([np.sin(h),-np.cos(h),0*h],-1)
for z in (1.045,1.005,.965,.94,.925,.91,.90,.89): print(z,R.distanza(np.tile([1e-4,-.01,z],(13,1)),D,.4))
