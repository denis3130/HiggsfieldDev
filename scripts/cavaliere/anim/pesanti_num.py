from mosse_pesanti import *
T=sys.argv[1].split(',') if len(sys.argv)>1 else list(TUTTE)
for n in T:
    M=TUTTE[n](); d=difetti(M); print(n,{k:v for k,v in d.items() if not k.startswith(('gomito','sottoterra'))}, profilo(M)['picchi'], 'comodo', getattr(M,'comodo',None), {k:v for k,v in M.ev.items() if k not in('avanza','lato')}); b,a,_=M.lama(); i=a[:,1].argmin(); print('   punta min',round(a[i,1],3),i/60)
    R,P=M.mondo()
    for L_ in ('Left','Right'): e=np.degrees(np.arccos(np.clip((nz(P[L_+'Hand']-P[L_+'ForeArm'])*R[L_+'Hand'][...,1]).sum(1),-1,1))); print('   polso',L_,[int(v) for v in e[::4]])
