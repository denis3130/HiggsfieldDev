# dissolvenze come nel gioco: python passi_misto.py  -> righe A 0 25 50 75 100% B
from mosse_passi import *
import cv2
def misto(A,B,fa,fb,w):
    i,j=int(fa*(A.T-1)),int(fb*(B.T-1)); return Mossa({n:slerpR(A.L[n][i:i+1],B.L[n][j:j+1],w) for n in NOMI},A.p[i:i+1]*(1-w)+B.p[j:j+1]*w,60)
C={}
def pr(n): C[n]=C.get(n) or leggi('passi',n); return C[n]
for k,(a,b,f,g) in enumerate([('Idle','Guardia',0,0),('Idle','Guardia',.5,0),('Guardia','Walk',0,.25),('Walk','Run',.1,.1),('Walk','Run',.6,.6),('Guardia','Run',0,.4),('Run','Sprint',.3,.3),('Walk','StrafeL',.3,.3),('Walk','StrafeR',.6,.6),('WalkBack','StrafeL',.3,.3),('Guardia','WalkBack',0,.7)]):
    ms=[misto(pr(a),pr(b),f,g,w) for w in (0,.25,.5,.75,1)]; o=Mossa({n:np.concatenate([m.L[n] for m in ms]+[ms[-1].L[n]]) for n in NOMI},np.concatenate([m.p for m in ms]+[ms[-1].p]),60); d=difetti(o); print(a,b,d['lama_corpo_cm'],'suolo',d['lama_suolo_cm'],'sotto',d['sottoterra_S_cm'],d['sottoterra_D_cm']); foglio(o,f'prove/_pm{k}.png',t=np.arange(5)/60,viste=(180,60),w=130,h=170,scia=False)
im=[cv2.imread(f'{CAV}/prove/_pm{k}.png') for k in range(11)]; im+=[np.zeros_like(im[0])]; cv2.imwrite(f'{CAV}/prove/ani_passi_misti.png',np.vstack([np.hstack(im[i:i+3]) for i in range(0,12,3)]))
