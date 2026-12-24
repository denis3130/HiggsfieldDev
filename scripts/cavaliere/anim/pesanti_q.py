from mosse_pesanti import *
M=TUTTE['Riposte'](); R,P=M.mondo(); b,a,_=M.lama()
for t in (.32,.42,.5,.7,.87,.93,.99,1.05,1.1,1.16,1.2,1.24,1.36): i=int(round(t*60)); print(t,'spallaD',P['RightArm'][i].round(2),'testa',P['Head'][i].round(2),'pugno',P['PresaD'][i].round(2),'punta',a[i].round(2))
print(TUTTE.keys(),'ossa',NOMI[:3])
K=Kick(); R,P=K.mondo(); i=int(.31*60); print('caviglia',P['RightFoot'][i],'punta',P['RightToeBase'][i],'strada',K.strada[i])
import inspect, lamiera as LA; print(inspect.signature(LA.tubo))
