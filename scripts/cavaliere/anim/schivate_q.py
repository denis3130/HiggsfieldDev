import sys
from mosse_schivate import *
M=TUTTE[sys.argv[1]](); q=quote(M); R,P=M.mondo(); ks=sys.argv[2].split(','); a,b=float(sys.argv[3]),float(sys.argv[4]); print('t   pelvi_y pelvi_z',ks)
for i in range(int(a*60),int(b*60)+1,int(sys.argv[5]) if len(sys.argv)>5 else 1): print(round(i/60,3),round(100*M.p[i,1]),round(100*(M.p[i,2]+M.strada[i,2])),[int(round(100*q[k][i])) for k in ks])
