# Il denim dei jeans: dalla mappa di colore originale si tolgono gli strappi stampati, si attenuano i graffi incrociati e si aggiungono le cuciture (solco, grinze chiare accanto, filo ocra) e un rilievo vero in mm:
# le zone scolorite di un jeans stanno sulle creste delle pieghe, quindi il chiaro-scuro largo della stoffa diventa altezza.
import numpy as np, os
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as edt, label, binary_dilation, find_objects, map_coordinates as mc
MM=2746/4096                                                                                             # mm di stoffa per pixel della mappa
STRAPPI=[(110,386,28,32),(186,606,54,116),(132,1172,48,36),(618,312,38,34),(783,1089,28,38),(742,1308,48,38)]            # centro e raggi (pixel della mappa 4096) degli strappi grigi che si confondono con lo scolorito
def norm(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def ss(a,b,x): t=np.clip((np.asarray(x,float)-a)/(b-a),0,1); return t*t*(3-2*t)
def lati_cucitura(F,C,salto=.002):
    """lati in cui la mappa salta (un pezzo cucito all'altro) -> coppie di vertici e le due copie sulla mappa"""
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); cu=np.concatenate([C[:,[0,1]],C[:,[1,2]],C[:,[2,0]]]); s=np.sort(e,1); sw=e[:,0]>e[:,1]; cu[sw]=cu[sw][:,::-1]; o=np.lexsort((s[:,1],s[:,0])); s=s[o]; cu=cu[o]; i=np.flatnonzero((s[1:]==s[:-1]).all(1)); d=np.abs(cu[i]-cu[i+1]).reshape(len(i),-1).max(1); k=i[d>salto]; return s[k],cu[k],cu[k+1]
def linee(e,V,piega=.2):
    """i lati di cucitura messi in fila -> lista di catene di vertici"""
    ad={}
    for a,b in e.tolist(): ad.setdefault(a,[]).append(b); ad.setdefault(b,[]).append(a)
    usati=set(); o=[]; capi=[v for v in ad if len(ad[v])!=2]+list(ad)
    for v in capi:
        for w in ad[v]:
            if (min(v,w),max(v,w)) in usati: continue
            c=[v,w]; usati.add((min(v,w),max(v,w)))
            while True:
                a,b=c[-2],c[-1]; dr=norm(V[b]-V[a]); q=[(float(norm(V[x]-V[b])@dr),x) for x in ad[b] if (min(b,x),max(b,x)) not in usati]
                if not q: break
                t,x=max(q)
                if t<piega: break
                c.append(x); usati.add((min(b,x),max(b,x)))
            if len(c)>6: o.append(np.array(c))
    return o
def disegna(uv,n=4096):
    """segmenti sulla mappa -> immagine 1 dove passa la linea"""
    M=np.zeros((n,n),bool); uv=uv[np.linalg.norm(uv[:,1]-uv[:,0],axis=1)<.01]; a,b=uv[:,0],uv[:,1]; k=int(np.ceil(np.linalg.norm((b-a)*n,axis=1).max()*1.5)); t=np.linspace(0,1,k)[:,None,None]; p=(a+(b-a)*t).reshape(-1,2); x=np.clip((p[:,0]*n).astype(int),0,n-1); y=np.clip(((1-p[:,1])*n).astype(int),0,n-1); M[y,x]=True; return M
def toglie_strappi(a,pan,seme=3):
    """gli strappi e i buchi bianchi si coprono con la stoffa accanto, con lo stesso colore largo"""
    b=a[...,2]-a[...,0]; L=a@np.array([.3,.5,.2]); dentro=edt(pan)>16; lo=G(np.where(pan,L,0),60)/np.maximum(G(pan.astype('f4'),60),1e-3); bl=G(np.where(pan,b,0),60)/np.maximum(G(pan.astype('f4'),60),1e-3); m=dentro&((b<bl*.42)|(L>lo+.22)); m=binary_dilation(m,iterations=2); l,n=label(m); sz=np.bincount(l.ravel()); via=np.flatnonzero(sz>260)[1:]; M=binary_dilation(np.isin(l,via),iterations=13); yy,xx=np.ogrid[:M.shape[0],:M.shape[1]]
    for cx,cy,rx,ry in STRAPPI: M|=((xx-cx)/rx)**2+((yy-cy)/ry)**2<1
    M&=pan; l,n=label(M); print('strappi coperti',n,[int(q) for q in np.bincount(l.ravel())[1:]]); o=a.copy()
    for k,s in enumerate(find_objects(l)):
        h,w=s[0].stop-s[0].start,s[1].stop-s[1].start; g=40; y0,y1,x0,x1=max(s[0].start-g,0),s[0].stop+g,max(s[1].start-g,0),s[1].stop+g; mm=(l[y0:y1,x0:x1]==k+1); best=None
        for dy,dx in [(0,w+30),(0,-w-30),(h+30,0),(-h-30,0),(h+30,w//2),(-h-30,w//2),(h+30,-w//2),(-h-30,-w//2),(2*h+40,0),(-2*h-40,0)]:
            Y0,X0=y0+dy,x0+dx
            if Y0<0 or X0<0 or Y0+mm.shape[0]>4096 or X0+mm.shape[1]>4096: continue
            r=(slice(Y0,Y0+mm.shape[0]),slice(X0,X0+mm.shape[1]))
            if not pan[r][mm].all() or M[r][mm].any(): continue
            an=binary_dilation(mm,iterations=10)&~mm; e=np.abs(a[r][an]-a[y0:y1,x0:x1][an]).mean()
            if best is None or e<best[0]: best=(e,r)
        if best is None: print('  nessuna stoffa per lo strappo',s); continue
        src=a[best[1]]; dst=a[y0:y1,x0:x1]; w_=(~mm&pan[y0:y1,x0:x1]).astype('f4'); lar=lambda q,w: np.stack([G(q[...,i]*w,22)/np.maximum(G(w,22),1e-3) for i in range(3)],2); c=src-lar(src,np.ones_like(w_))+lar(dst,w_); f=G(mm.astype('f4'),4)[...,None]; f=np.clip(f*1.6,0,1); o[y0:y1,x0:x1]=o[y0:y1,x0:x1]*(1-f)+np.clip(c,0,1)*f
    return o
def rumore(s,passo,rg):
    q=s/passo; b=np.floor(q).astype(int); t=q-b; t=t*t*(3-2*t); v=rg.standard_normal(8192); return v[b%8192]*(1-t)+v[(b+1)%8192]*t
def prepara(f,F,C,V,base,ril,righe=.45,chiari=.86,pieghe=1.5,nuovo=False,seme=5):
    """scrive la mappa di colore (base.png) e quella di rilievo in mm (ril.exr)"""
    if os.path.exists(base) and os.path.exists(ril) and not nuovo: return
    from PIL import Image; import OpenEXR; Image.MAX_IMAGE_PIXELS=None; A=np.asarray(Image.open(f).convert('RGBA')).astype('f4')/255; a=A[...,:3].copy(); n=a.shape[0]; rg=np.random.default_rng(seme); al=(A[...,3]>.6)&(a.max(2)-a.min(2)>.02); pan=np.zeros((n,n),bool); pan[int(.002*n):int(.394*n),int(.002*n):int(.5*n)]=True; pan&=al; l,_=label(pan); sz=np.bincount(l.ravel()); pan=np.isin(l,np.flatnonzero(sz>80000)[1:] if sz[0]>80000 else np.flatnonzero(sz>80000)); a=toglie_strappi(a,pan)
    w=al.astype('f4'); sf=lambda q,s: np.stack([G(q[...,i]*w,s) for i in range(3)],2)/np.maximum(G(w,s),1e-3)[...,None]; fi,la=sf(a,1.3),sf(a,70); me=sf(a,5.); df=fi-la; a=np.where(al[...,None],np.clip(a-np.where(df>0,df*chiari,df*righe),0,1),a)
    L=lambda q: q@np.array([.35,.45,.2]); H=np.where(pan,np.clip((L(me)-L(sf(a,34.)))/.055,-1.6,1.6),0)*pieghe*ss(0,26,edt(pan)); H=G(H,3.); H+=np.where(pan,np.clip(L(a)-L(fi),-.08,.08),0)*1.1                                                      # pieghe larghe e grana
    e,ua,ub=lati_cucitura(F,C); M=disegna(np.concatenate([ua,ub]),n); d=edt(~M)*MM; yy=np.arange(n)[:,None]*MM; xx=np.arange(n)[None]*MM; s=(yy+.8*d).astype('f4'); p1=rumore(s,6.5,rg); p2=rumore(yy*np.ones_like(d)-.9*d,10.,rg); gr=np.clip(.55*p1+.55*p2,-1.3,1.6)
    v=np.exp(-((d-4.5)/3.6)**2); H=H+np.where(al,1.0*v-.9*np.exp(-(d/1.3)**2)+.55*gr*np.exp(-(d/10.)**2),0); ch=np.clip(.10+.26*gr,0,.5)*np.exp(-((d-4.)/4.2)**2); a=a*(1-ch[...,None])+np.array([.56,.63,.70],'f4')*ch[...,None]; a=a*(1-.55*np.exp(-(d/1.1)**2))[...,None]
    str_=G(rg.standard_normal((n,n)).astype('f4'),(26,.9)); str_/=str_.std(); a=np.where(pan[...,None],np.clip(a*(1+.018*str_[...,None]),0,1),a); H=H+np.where(pan,.03*str_,0)
    o=A.copy(); o[...,:3]=a; Image.fromarray((np.clip(o,0,1)*255+.5).astype('u1')).save(base); H=H.astype('f4'); OpenEXR.File({'compression':OpenEXR.ZIP_COMPRESSION,'type':OpenEXR.scanlineimage},{'RGB':np.repeat(H[...,None],3,2)}).write(ril); print('denim: altezza mm',np.percentile(H[pan],[1,50,99]).round(2))
def punti(V,F,C,quali=None,dist=(3.0,8.5),lung=2.9,vuoto=1.0,sale=.35,seme=2):
    """il filo ocra delle cuciture: trattini veri posati sulla stoffa a 'dist' mm dalla cucitura -> lista di tratti (n,2,3) e la cresta"""
    from scipy.spatial import cKDTree
    e,_,_=lati_cucitura(F,C); n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); N=np.zeros_like(V); [np.add.at(N,F[:,k],n) for k in range(3)]; N=norm(N); t=cKDTree(V); rg=np.random.default_rng(seme); o=[]
    for c in linee(e,V):
        P=V[c]; 
        if quali is not None and not quali(P): continue
        P=np.stack([np.convolve(np.pad(P[:,i],2,mode='edge'),np.ones(5)/5,'valid') for i in range(3)],1); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
        for d in dist:
            a=np.arange(2,s[-1]-4,lung+vuoto)+rg.normal(0,.12,len(np.arange(2,s[-1]-4,lung+vuoto))); f=lambda u: np.stack([np.interp(u,s,P[:,i]) for i in range(3)],1); m=f(a+lung/2); ta=norm(f(a+lung)-f(a)); _,j=t.query(m); nn=N[j]; la=norm(np.cross(ta,nn)); q=[]
            for h in (0,.5,1.):
                x=f(a+lung*h)+la*d; _,j=t.query(x,k=3); x=x-((x-V[j].mean(1))*N[j].mean(1)).sum(1,keepdims=True)*N[j].mean(1)+N[j].mean(1)*(sale+(.25 if h==.5 else -.15)); q.append(x)
            o.append(np.stack(q,1))
    return np.concatenate(o) if o else np.zeros((0,3,3))
if __name__=='__main__':
    import pickle; R=pickle.load(open('passo3.pkl','rb')); prepara('abiti/completo/img0.png',R['F1'],R['C1'],R['X'],'denim_base.png','denim_rilievo.exr',nuovo=True); q=punti(R['X'],R['F1'],R['C1']); print('punti di filo',q.shape); print('catene',[ (len(c),R['X'][c][0].round().tolist(),R['X'][c][-1].round().tolist()) for c in linee(lati_cucitura(R['F1'],R['C1'])[0],R['X'])])
    from PIL import Image; Image.MAX_IMAGE_PIXELS=None; I=Image.open('denim_base.png').convert('RGB').crop((0,0,2060,1620)); I.resize((1400,1101),Image.LANCZOS).save('_den2.png')
