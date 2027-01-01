# chi_e.py px py [raggio px]  -> quali ciocche passano su quel pixel della figura 1400x2100, dalla piu' vicina alla camera (serve a trovare un capello sbagliato)
import sys,pickle,math,numpy as np
px,py=float(sys.argv[1]),float(sys.argv[2]); R=float(sys.argv[3]) if len(sys.argv)>3 else 1.5
a=math.radians(6.); d=np.array([math.sin(a),0,math.cos(a)]); f=np.array([0,-690.,0]); cam=np.array([0,-330.,0])+d*5400
fw=f-cam; D=np.linalg.norm(fw); fw/=D; ri=np.cross(fw,[0,1.,0]); ri/=np.linalg.norm(ri); up=np.cross(ri,fw); k=2100/2050.
LC=[q for q in pickle.load(open('capelli_figura.pkl','rb')) if q[0]!='fili_luce']
o=[]
for q in LC:
    n,P,rad,t=q[0],np.asarray(q[1],float),q[2],q[3]; v=P-cam; z=v@fw; x=700+(v@ri)/z*D*k; y=1050-(v@up)/z*D*k
    if P.ndim==3: N,M=P.shape[:2]; s=np.hypot(x-px,y-py); i,j=np.where(s<R)
    else: s=np.hypot(x-px,y-py); i=np.where(s<R)[0]; j=None
    print(n,P.shape,np.shape(rad),np.shape(t),'punti vicini',len(i), 'profondita min',(round(float(z[i].min() if j is None else z[i,j].min()),1) if len(i) else None))
    if len(i):
        zz=z[i] if j is None else z[i,j]; 
        for h in np.argsort(zz)[:6]: o.append((float(zz[h]),n,int(i[h]),None if j is None else int(j[h]),np.round(P[i[h]] if j is None else P[i[h],j[h]],1).tolist()))
o.sort(); print(*o[:14],sep='\n')
