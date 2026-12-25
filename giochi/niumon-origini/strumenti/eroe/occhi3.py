# foglio occhi 1024x256: iride azzurra | iride scura | bianco sinistro | bianco destro. Il puntino di luce lo mette il motore
import sys; import numpy as np, cv2, json; from PIL import Image; from scipy.ndimage import binary_erosion,gaussian_filter,map_coordinates,distance_transform_edt; from scipy.optimize import least_squares; B='/tmp/claude-0/s/894799763055/scratchpad/eroe/'
F=np.load(B+'occhi_foto.npz'); CI={'s':(340.,300.,131.),'d':(343.,299.,128.)}; yy,xx=np.mgrid[0:704,0:704].astype(float); out=[]; bia=[]; info={}
def riempi(a,m):   # colore morbido dove manca, dai punti buoni attorno
    P=[(a*m[...,None],m.astype(float))]
    while P[-1][0].shape[0]>11: c,w=P[-1]; s=c.shape[0]//2; P.append((c.reshape(s,2,s,2,3).sum((1,3)),w.reshape(s,2,s,2).sum((1,3))))
    c,w=P[-1]; f=(gaussian_filter(c,(1,1,0))+1e-9)/(gaussian_filter(w,1)+1e-9)[...,None]
    for c,w in P[-2::-1]: u=cv2.resize(f,(c.shape[1],c.shape[0]),interpolation=cv2.INTER_LINEAR); k=np.minimum(w,1)[...,None]; f=np.where(k>0,c/np.maximum(w,1e-6)[...,None]*k+u*(1-k),u)
    return f
for s in 'sd':
    a=F[s+'_a'].astype(float); m=F[s+'_m']; g=gaussian_filter(a.mean(2),2.); cx,cy,r=CI[s]; me=binary_erosion(m,iterations=6); Q=[]
    for t in np.radians(np.r_[np.arange(-4,176,3)]):
        q=np.arange(r-22,r+22,.5); x,y=cx+q*np.cos(t),cy+q*np.sin(t); 
        if not (map_coordinates(me.astype(float),[y,x],order=0)>0).all(): continue
        v=np.gradient(map_coordinates(g,[y,x],order=1)); i=v.argmax(); 
        if v[i]>.006: Q.append((x[i],y[i]))
    Q=np.array(Q); z=least_squares(lambda p:np.hypot(Q[:,0]-p[0],Q[:,1]-p[1])-p[2],(cx,cy,r),loss='soft_l1',f_scale=2.).x; cx,cy,r=z; info[s]=(cx,cy,r); print(s,'punti bordo',len(Q),'centro',round(cx,1),round(cy,1),'raggio',round(r,1),'errore px',round(float(np.abs(np.hypot(Q[:,0]-cx,Q[:,1]-cy)-r).mean()),2))
    k=binary_erosion(m,iterations=12)&(np.hypot(xx-cx,yy-cy)>r+14); print('  bianco mediano',np.median(a[k],0).round(3),'chiaro',np.percentile(a[k],85,axis=0).round(3)); d=np.hypot(xx-cx,yy-cy); buoni=binary_erosion(m,iterations=5)&(d>r+11); w=riempi(a,buoni); w=np.where(buoni[...,None],a,w); k=gaussian_filter(w,(9,9,0)); f=np.clip((r+26-d)/20,0,1)[...,None]; w=w*(1-f)+k*f; out_m=~binary_erosion(m,iterations=5); w=np.where(out_m[...,None],gaussian_filter(w,(3,3,0)),w); bia.append(np.clip(w,0,1))
    n=256; v,u=(np.mgrid[0:n,0:n]+.5)/n*2-1; RR=1.06; px,py=cx+u*RR*r,cy+v*RR*r; sp=np.stack([map_coordinates(a[...,c],[py,px],order=1,mode='nearest') for c in range(3)],-1); ok=map_coordinates(binary_erosion(m,iterations=7).astype(float),[py,px],order=1)>.99; q=np.hypot(u,v)*RR; U_,V_=u*RR,v*RR; L=sp.mean(2)
    # lucidi dipinti: a destra si copia il lato sinistro (azzurro), i puntini si riempiono dal colore attorno (scuro)
    if s=='s': f=(np.clip((U_-.42)/.16,0,1)*np.clip((.75-V_)/.3,0,1))[...,None]; sp=sp*(1-f)+sp[:,::-1]*f
    else:
        bu=np.zeros_like(ok); 
        for x0,y0,r0 in((421,310,25),(236,311,19),(289,312,16)): bu|=np.hypot(px-x0,py-y0)<r0
        w2=riempi(cv2.resize(sp.astype(np.float32),(704,704)).astype(float),cv2.resize((ok&~bu).astype(np.float32),(704,704))>.99); w2=cv2.resize(w2.astype(np.float32),(256,256),interpolation=cv2.INTER_AREA); f=np.clip(gaussian_filter(bu.astype(float),2.)*2,0,1)[...,None]; sp=sp*(1-f)+w2*f
    L=sp.mean(2)
    lato=ok&(np.abs(U_)>.40)&(V_<.16); prof=np.zeros((64,3)); 
    for i in range(64):
        kk=lato&(np.abs(q-(i+.5)/60)<.02); 
        if kk.sum()>10: l=L[kk]; o=l<=np.percentile(l,45); prof[i]=sp[kk][o].mean(0)
    j=np.where(prof.sum(1)>0)[0]; prof=np.stack([np.interp(np.arange(64),j,prof[j,c]) for c in range(3)],-1); prof=gaussian_filter(prof,(1.2,0)); fill=np.stack([np.interp(q*60-.5,np.arange(64),prof[:,c]) for c in range(3)],-1); alt=np.clip((V_+1)/.9,0,1)[...,None]; fill=fill*(.72+.28*alt)
    top=np.where(ok,1.,0.); f=gaussian_filter(top,4.); f=np.clip((f-.5)*2.2,0,1)*ok; f=f[...,None]; o=sp*f+fill*(1-f)
    ku=np.clip(.975/np.maximum(q,1e-6),0,1); o2=np.stack([map_coordinates(o[...,c],[((v*ku)*.5+.5)*n-.5,((u*ku)*.5+.5)*n-.5],order=1) for c in range(3)],-1); o=np.where((q>.975)[...,None],o2,o); out.append(o)
bi=[cv2.resize(b.astype(np.float32),(256,256),interpolation=cv2.INTER_AREA) for b in bia]; T=np.concatenate(out,1); im=Image.fromarray((np.clip(T,0,1)*255+.5).astype(np.uint8)); im.save(B+'gioco_file/eroe_o.webp',quality=96,method=6); im.resize((1024,512)).save(B+'occhi3.png')
C=json.load(open(B+'gioco_occhi.json')); ce={'s':(.0400,1.5908),'d':(-.0390,1.5896)}; p=.044/704
for s,k in(('s','1'),('d','-1')): C[k]['iride']=[float(x) for x in np.round([ce[s][0]+(info[s][0]-351.5)*p,ce[s][1]-(info[s][1]-351.5)*p,info[s][2]*p],5)]; C[k]['foto']=[ce[s][0],ce[s][1],.044]
json.dump(C,open(B+'gioco_occhi.json','w')); print(C)
