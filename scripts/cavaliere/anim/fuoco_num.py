# numeri fotogramma per fotogramma di Accendi / Cura con l'armatura: python anim/fuoco_num.py Accendi 0.3 0.95 2
import sys; from fuoco_mis import *; import mosse_fuoco as F
n=sys.argv[1]; a,b,p=float(sys.argv[2]),float(sys.argv[3]),int(sys.argv[4]); M=F.FAI[n](); R,P=M.mondo(); st=M.strada
o,y,_=spada_w(M); D=lame=lama_dist(M,a,b,p)
def pol(L_): return np.degrees(np.arccos(np.clip((nz(P[L_+'Hand']-P[L_+'ForeArm'])*R[L_+'Hand'][...,1]).sum(1),-1,1)))
def gom(L_): return np.degrees(np.arccos(np.clip((nz(P[L_+'ForeArm']-P[L_+'Arm'])*nz(P[L_+'Hand']-P[L_+'ForeArm'])).sum(1),-1,1)))
F_=stoppino(M,3); pt=o+y*TIP; v=np.linalg.norm(np.gradient(pt+st,1/M.fps,axis=0),axis=1)
print('   t  punta polso gomito | lama-fiamma  quota | (lama,pugno) cm:')
for t,d in D:
    i=int(round(t*M.fps)); r=F_[i]-o[i]; s=r@y[i]; print(f'{t:.2f} {v[i]:5.1f} {pol("Right")[i]:4.0f} {gom("Right")[i]:4.0f} | {100*np.linalg.norm(r-y[i]*np.clip(s,BASE,TIP)):5.1f} {100*s:5.0f} |',{k:(float(x[0]),float(x[1])) for k,x in d.items()})
