# raccordi: inizio/fine su E_Guardia(0), cicli senza scatto, scatti di accelerazione, lama lontana da ceri
from mosse_spento import *
D=mosse(sys.argv[1:] or None); g=guardia_e().istante(0)
OS=[n for n in NOMI if not any(k in n for k in ('Thumb','Index','Middle','Ring','Pinky')) and n not in DV_NOMI and n!='Spada']
ang=lambda A,B: float(np.degrees(np.arccos(np.clip((np.trace(np.swapaxes(A,-1,-2)@B,axis1=-2,axis2=-1)-1)/2,-1,1))))
for n,M in D.items():
    st=getattr(M,'strada',None); r=[]
    for i,a in ((0,'inizio'),(-1,'fine')):
        k=max(OS,key=lambda o:ang(M.L[o][i],g.L[o][0])); r.append(f'{a} {ang(M.L[k][i],g.L[k][0]):.0f}°({k}) p{100*np.linalg.norm(M.p[i]-g.p[0]):.0f}cm')
    if M.loop:
        w=[]
        for o in OS:
            v=np.array([ang(M.L[o][i],M.L[o][i+1]) for i in range(M.T-1)]); w.append((round(abs(v[0]-v[-1]),2),o))
        r=['giunta: differenza di velocità max °/f',max(w),'uguali',max(ang(M.L[o][0],M.L[o][-1]) for o in OS)<.01]
    # strappi: variazione di velocità angolare fra due fotogrammi
    j=[]
    for o in OS:
        v=np.array([ang(M.L[o][i],M.L[o][i+1]) for i in range(M.T-1)]); a=np.abs(np.diff(v)); i=a.argmax(); j.append((round(float(a[i]),1),o,round((i+1)/60,2)))
    # ceri
    b,a,_=M.lama(); c=[]
    for k in (1,2,3): F=stoppino(M,k); d=nz(a-b); q=np.clip(((F-b)*d).sum(1),0,.93); c.append(np.linalg.norm(F-b-d*q[:,None],axis=1))
    c=np.array(c); i=c.min(0).argmin(); print(n,*r,'| strappo',sorted(j)[-3:],'| ceri cm',round(100*float(c.min()),1),'a',round(i/60,2),'| passi',passi(M))
