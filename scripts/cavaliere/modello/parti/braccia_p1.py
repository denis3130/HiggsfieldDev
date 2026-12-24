import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import braccia as B, vedi as VV, numpy as np, math
v=lambda d,n,alto=.19:dict(az=math.degrees(math.atan2(d[0],-d[1])),el=math.degrees(math.asin(np.clip(d[2]/np.linalg.norm(d),-1,1))),centro=tuple(B.g_j+B.g_x*.02),alto=alto,nome=n)
A=[v(B.g_x,'fuori'),v(B.g_x+B.g_e,'fuori-punta'),v(B.g_e,'punta'),v(B.g_x+B.g_d*1.5,'dalla mano')]
r=[]
for s in (True,False): r+=VV.vedi([B.coppa(s)],None,A,corpo=False,w=420,h=420,ritorna=True,tinta='creta',fili=s)
r+=VV.vedi([B.coppa(True)],None,A,corpo=False,w=420,h=420,ritorna=True)
VV.foglio(r,'prove/bra_coppa.png',4)
