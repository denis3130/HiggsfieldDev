from mosse_passi import *
for n in sys.argv[1:]:
    M=ELENCO[n](); R,P=M.mondo(); q=P['LeftFoot']; v=np.gradient(q,axis=0)*60; t,p=suole(M,'S'); print(n,M.app if hasattr(M,'app') else ''); [print(i,'caviglia',np.round(100*q[i]),'v',np.round(v[i],1),'tallone/punta',round(100*t[i,1],1),round(100*p[i,1],1)) for i in range(0,M.T-1)]
