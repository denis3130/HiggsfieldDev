import sys; from mosse_a import *
for k,fr in(('atterrato',(18,22,26,28,30,32,34,36,38,40)),('rialzo',(0,2,4,6,8,10,14)),('sconfitta',(16,20,24,28,32,36,42))):
    c,r,d=apriF(k); c=arr(c); R=pieno(c['R'],c['C']); X=diretta(R,c['H'],Pd)
    for t in fr:
        a,b=[np.asarray(v,float) for v in spada(R[t],X[t])]; h=X[t][KC['Head']]; p=X[t][KC['Hips']]; print(k,t,'mano',a.round(2),'punta',b.round(2),'dir',u(b-a).round(2),'testa',h.round(2),'bacino',p.round(2))
