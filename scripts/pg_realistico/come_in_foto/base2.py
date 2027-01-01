# Come base_luce.py ma senza le macchie: i puntini troppo chiari del render (sole che passa tra i capelli) si tagliano sulla mediana dei vicini, poi si liscia di piu'.
# base2.py render_senza_luce.png uscita.npz [anteprima.png]
import sys,numpy as np; from assieme import leggi_passate; import ciocche_foto as CFO; from scipy.ndimage import gaussian_filter as G, zoom, percentile_filter as PF
a,al,no=leggi_passate(sys.argv[1]); l=a@np.array([.2126,.7152,.0722]); H=l.shape[0]; s=H/1995; m=CFO.mappe()['a']; m=zoom(m,(s,l.shape[1]/1290),order=1); m=((m>.9)*(al.mean(-1)<.09)).astype(float)
q=l.copy(); q[m<.5]=np.nan; med=float(np.nanmedian(q)); q=np.where(m>.5,l,med); n=max(3,int(round(13*s))|1); M=PF(q,50,size=n); M=G(M,3*s); cap=np.minimum(l,3.*M+.002)                       # taglio dei puntini
# la media tolta col taglio (coda del rumore) si rimette larga, cosi' la luce totale resta giusta
coda=np.minimum(l,.3)-cap; r=np.full(l.shape,med)
for k in (30,10,5): w=G(m,k*s); u=np.clip(w/.35,0,1); r=r*(1-u)+G(cap*m,k*s)/np.maximum(w,1e-6)*u
w=G(m,40*s); r=r+G(np.minimum(coda,.10)*m,40*s)/np.maximum(w,.05)*np.clip(w/.35,0,1)
v=np.load('base_luce.npz')['b'] if len(sys.argv)>3 else None; print('mediana',np.median(r[m>0]).round(4),'media',r[m>0].mean().round(4),'media vera',np.minimum(l,.3)[m>0].mean().round(4),*(['prima: media',v[m>0].mean().round(4)] if v is not None else [])); np.savez(sys.argv[2],b=r.astype('f4'))
if len(sys.argv)>3:
    from PIL import Image; t=lambda x:(np.clip(x*12,0,1)**(1/2.2)*255).astype('u1'); Image.fromarray(np.concatenate([t(np.minimum(l,.3)),t(v),t(r)],1)[:int(700*s*1.9)]).save(sys.argv[3])
