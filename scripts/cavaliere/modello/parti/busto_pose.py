# pose vere delle mosse nuove (anim/chiavi, mosse_leggeri, mosse_pesanti) per provare il busto: prove/busto_pose.npz
import sys, os; Q=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path[:0]=[Q+'/anim', Q+'/modello']
import numpy as np, mosse as MO, chiavi as C, mosse_leggeri as ML, mosse_pesanti as MP
P={}; g=C.guardia(); P['g']=MO.pose_vedi(g,0)
for n,f in (('L1',ML.L1),('L2',ML.L2),('H',MP.H)):
    M=f(); s=M.ev.get('strike',[.3,.4])
    for k,t in (('a',s[0]*.6),('b',(s[0]+s[1])/2),('c',s[1]+.1)): P[n+k]=MO.pose_vedi(M,min(M.T-1,int(t*M.fps)))
np.savez(Q+'/prove/busto_pose.npz',**{k:np.array(v,dtype=object) for k,v in P.items()}); print(list(P))
