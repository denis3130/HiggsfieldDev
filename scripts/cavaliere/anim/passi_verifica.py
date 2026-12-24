from mosse_passi import *
for n in ELENCO:
    M=leggi('passi',n); d=difetti(M); v=velocita_ciclo(M) if n not in('Idle','Guardia') else ''
    s=max(float(np.degrees(np.arccos(np.clip((np.trace(M.L[k][0].T@M.L[k][-1])-1)/2,-1,1)))) for k in NOMI)
    b,a,_=M.lama(); vp=np.linalg.norm(np.gradient(a,1/M.fps,axis=0),axis=1)
    print(n,'T',M.T,'fps',M.fps,'vel',v,'ev',M.ev,'chiusura',round(s,2),{k:d[k] for k in d if any(q in k for q in('pattina','sotto','polso_D','lama','giro'))},'punta max/med',round(float(vp.max()),1),round(float(np.median(vp)),1),'picchi',profilo(M)['picchi'])
    print('   spalla/fodero',controllo2(M),scossoni(M)['punta'],scossoni(M)['LeftFoot'])
