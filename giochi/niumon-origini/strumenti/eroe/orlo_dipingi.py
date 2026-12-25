# macchie chiare sui pantaloni appena sotto l'orlo: guardo da tutti i lati, dove la maglietta finisce (salto di profondita') e sotto e' ancora chiaro, li' prende il colore dei pantaloni
import numpy as np; from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh; from PIL import Image, ImageFilter; from scipy.ndimage import uniform_filter
def dipingi(im,prova=False):
    C=np.asarray(im).astype(np.float32)/255; H=len(C); L=C.mean(-1); g=np.load('/tmp/claude-0/s/894799763055/scratchpad/eroe/gioco_file/eroe.npz'); P,U,te=g['P'],g['U'],g['te']; M=np.zeros((H,H),bool)
    for liv in('L0','L1'):
        I=g[liv].astype(int); q=P[I]; I=I[(q[:,:,1].max(1)>.70)&(q[:,:,1].min(1)<.93)&(np.abs(q[:,:,0]).max(1)<.23)&~te[I].any(1)]; sc=rs.EmbreeScene(); TriangleMesh(sc,P[I].astype(np.float32)); W,Hh,p=1000,320,.0004
        for el in(0,-18,14):
            for az in range(0,360,5):
                e,a=np.radians(el),np.radians(az); d=np.array([np.sin(a)*np.cos(e),np.sin(e),np.cos(a)*np.cos(e)]); r=np.array([np.cos(a),0,-np.sin(a)]); u=np.cross(d,r); X,Y=np.meshgrid((np.arange(W)-W/2)*p,(Hh/2-np.arange(Hh))*p); O=(np.array([0,.835,0])+d*2+X[...,None]*r+Y[...,None]*u).reshape(-1,3).astype(np.float32); h=sc.run(O,np.broadcast_to((-d).astype(np.float32),O.shape).copy(),output=1); t=h['primID']; ok=t>=0; f=I[t[ok]]; w=np.stack([1-h['u'][ok]-h['v'][ok],h['u'][ok],h['v'][ok]],1); uv=(w[...,None]*U[f]).sum(1); px=np.clip((uv%1*H).astype(int),0,H-1); lum=np.zeros(len(O)); lum[ok]=L[px[:,1],px[:,0]]; pr=np.full(len(O),9.); pr[ok]=h['tfar'][ok]; xy=np.zeros((len(O),2),int); xy[ok]=px; lum=lum.reshape(Hh,W); pr=pr.reshape(Hh,W); xy=xy.reshape(Hh,W,2)
                sal=np.zeros((Hh,W),bool); sal[1:]=(pr[1:]-pr[:-1]>.0012)&(lum[:-1]>.45)&(pr[1:]<8); y0=Hh-1-np.argmax(sal[::-1],axis=0); y0[~sal.any(0)]=-1
                for x in np.where(y0>0)[0]:
                    c=lum[y0[x]:y0[x]+45,x]; pc=pr[y0[x]:y0[x]+45,x]
                    if len(c)<45 or (pc>8).any() or c[0]<.24: continue
                    bui=np.where(c<.16)[0]
                    if len(bui) and bui[0]<34 and (c[bui[0]:]<.24).all(): v=xy[y0[x]:y0[x]+bui[0]+1,x]; M[v[:,1],v[:,0]]=True
    print('puntini trovati',int(M.sum())); D=np.asarray(Image.fromarray((M*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)))>0; D&=L>.17; ys,xs=np.where(D); O=np.asarray(im).copy(); n=33
    from scipy.ndimage import label,find_objects; lab,k=label(np.asarray(Image.fromarray((D*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)))>0); 
    for i,s in enumerate(find_objects(lab)):
        y0,y1,xa,xb=max(0,s[0].start-60),min(H,s[0].stop+60),max(0,s[1].start-60),min(H,s[1].stop+60); K=C[y0:y1,xa:xb]; sc_=((L[y0:y1,xa:xb]<.13)&(L[y0:y1,xa:xb]>.03)).astype(np.float32); bl=lambda A:uniform_filter(A,(n*2+1,n*2+1)+(1,)*(A.ndim-2),mode='constant'); w=bl(sc_); f=bl(K*sc_[...,None])/np.maximum(w,1e-5)[...,None]; f=np.where(w[...,None]>.002,f,np.array([.085,.085,.09])); m=(D[y0:y1,xa:xb]&(lab[y0:y1,xa:xb]==i+1)); a=np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.8))).astype(np.float32)[...,None]/255; O[y0:y1,xa:xb]=(np.clip(O[y0:y1,xa:xb]/255.*(1-a)+f*a,0,1)*255+.5).astype(np.uint8)
    print('macchie',k,'puntini dipinti',len(ys)); return Image.fromarray(O)
