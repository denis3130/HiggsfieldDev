# lente d'ingrandimento sul viso: un riquadro che segue la testa si rifa' al doppio della grandezza, partendo dalla foto a piena definizione, e poi si rimette nella clip
# 1) lente.py prepara NOME     -> lat/NOME_lente0.pt (il riquadro ingrandito, gia' in latenti), img/NOME_lente.png (lo stesso riquadro tagliato dalla foto), lat/NOME_strada.npy (dove sta il riquadro in ogni fotogramma)
# 2) genera.py NOME_viso --base lat/NOME_lente0.pt --img img/NOME_lente.png --testo testo/viso_vicino.pt --w 768 --h 896 --sigma 0.725,0.421875,0 --eta 1 ; guarda.py NOME_viso --finestra 9
# 3) lente.py rimetti NOME NOME_viso  -> usc/NOME_lente.npy (1080x1920)
import os,sys; QUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,QUI); V=os.environ.get('MUOVI',os.path.expanduser('~/in_movimento'))   # V = cartella di lavoro (pesi, testi, clip)
import argparse,numpy as np,cv2,time; cv2.setNumThreads(4)
p=argparse.ArgumentParser(); p.add_argument('cosa',choices=['prepara','rimetti']); p.add_argument('nome'); p.add_argument('viso',nargs='?'); p.add_argument('--foto',default=V+'/img/ginocchia.png'); p.add_argument('--w',type=int,default=384); p.add_argument('--h',type=int,default=448); p.add_argument('--liscia',type=float,default=3.); p.add_argument('--bordo',type=int,default=96); p.add_argument('--incidi',default='0.9,0.35',help='quanto incidere dettaglio fine e medio del viso rifatto; 0,0 = niente'); p.add_argument('--pelle',type=float,default=.3,help='quanta di quella incisione va su pelle e capelli'); p.add_argument('--out'); a=p.parse_args()
x=np.load(f'{V}/usc/{a.nome}.npy',mmap_mode='r'); N,H,W=x.shape[:3]
def strada():
    D=cv2.FaceDetectorYN.create(V+'/volti/face_detection_yunet_2023mar.onnx','',(320,320),.5); s=640/W; c=[]; D.setInputSize((640,round(H*s)))
    for i in range(N):
        _,r=D.detect(cv2.resize(x[i][...,::-1].copy(),(640,round(H*s)),interpolation=cv2.INTER_AREA)); r=[] if r is None else [q for q in r if .08<q[2]/640<.45 and (q[1]+q[3]/2)/(H*s)<.45]
        c.append([np.nan]*2 if not r else ((max(r,key=lambda q:q[14])[4:14].reshape(5,2)[[0,1,3,4]].mean(0))/s).tolist())
    c=np.array(c); t=np.arange(N); print('fotogrammi senza viso',int(np.isnan(c[:,0]).sum()))
    for k in (0,1): b=np.isnan(c[:,k]); c[b,k]=np.interp(t[b],t[~b],c[~b,k])
    n=int(4*a.liscia)+1; k=np.exp(-.5*(np.arange(-n,n+1)/a.liscia)**2); k/=k.sum(); l=np.stack([np.convolve(np.pad(c[:,j],n,mode='edge'),k,'valid') for j in (0,1)],1); o=np.round(l-[a.w/2,a.h/2]).astype(int); o[:,0]=o[:,0].clip(0,W-a.w); o[:,1]=o[:,1].clip(0,H-a.h)
    print('riquadro: da',o[0],'a',o[-1],'minimo',o.min(0),'massimo',o.max(0),'viso fuori centro al massimo',np.abs(c-o-[a.w/2,a.h/2]).max(0).round(1)); return o
if a.cosa=='prepara':
    import torch; from genera import vae,norm,BF; from PIL import Image
    torch.set_grad_enabled(False); torch.set_num_threads(4); t=time.time(); o=strada(); np.save(f'{V}/lat/{a.nome}_strada.npy',o)
    F=Image.open(a.foto).convert('RGB'); k=F.size[0]/W; X,Y=o[0]; F.crop((round(X*k),round(Y*k),round((X+a.w)*k),round((Y+a.h)*k))).resize((a.w*2,a.h*2),Image.LANCZOS).save(f'{V}/img/{a.nome}_lente.png')
    G=np.stack([cv2.resize(x[i][o[i,1]:o[i,1]+a.h,o[i,0]:o[i,0]+a.w],(a.w*2,a.h*2),interpolation=cv2.INTER_LANCZOS4) for i in range(N)]); v=vae(); z=[]
    def cod(f0,f1): return norm(v,v.encode((torch.from_numpy(G[f0:f1].copy()).permute(3,0,1,2)[None].float()/127.5-1).to(BF)).latent_dist.mode())[0]
    L=(N-1)//8+1; fatto=0                           # l'encoder guarda solo indietro: si va a finestre di 9 latenti con 4 di rincorsa
    while fatto<L:
        j=max(0,fatto-4); e=min(L,j+9); q=cod(8*j,8*(e-1)+1); z.append(q[:,fatto-j:]); fatto=e; print('  latenti fino a',e,f'{time.time()-t:.0f} s',flush=True)
    z=torch.cat(z,1); torch.save({'video':z.to(torch.float16),'audio':torch.load(f'{V}/lat/{a.nome}.pt')['audio']},f'{V}/lat/{a.nome}_lente0.pt'); print('latenti',tuple(z.shape),'media',round(float(z.mean()),3),'dev',round(float(z.std()),3),f'{time.time()-t:.0f} s')
else:
    o=np.load(f'{V}/lat/{a.nome}_strada.npy'); y=np.load(f'{V}/usc/{a.viso}.npy',mmap_mode='r'); h2,w2=a.h*2,a.w*2; u=np.clip(np.minimum(np.arange(w2),np.arange(w2)[::-1])/a.bordo,0,1)[None]; r=np.clip(np.minimum(np.arange(h2),np.arange(h2)[::-1])/a.bordo,0,1)[:,None]; M=u*r; M=(M*M*(3-2*M)).astype(np.float32)[...,None]
    ia,ib=[float(k) for k in a.incidi.split(',')]; G=lambda q,s:cv2.GaussianBlur(q,(0,0),s)
    K=np.array([.299,.587,.114],np.float32); C=(slice(h2//4,h2*3//4),slice(w2//4,w2*3//4)); D=[]
    for i in range(N): l=y[i].astype(np.float32)@K; D.append((G(l,1)-G(l,4))[C].std())          # quanto e' gia' nitido il viso in ogni fotogramma
    D=np.array(D); k=np.exp(-.5*(np.arange(-6,7)/2.)**2); D=np.convolve(np.pad(D,6,mode='edge'),k/k.sum(),'valid'); T=np.clip((np.percentile(D,80)/D)**1.5,.4,1.9); print('nitidezza del viso',D[::12].round(2).tolist(),'incisione',T[::12].round(2).tolist())
    Oy,Ox=np.mgrid[0:h2,0:w2].astype(np.float32); E=a.pelle+(1-a.pelle)*np.exp(-(((Ox/w2-.5)/.24)**2)**2-(((Oy/h2-.375)/.095)**2)**2)      # tutta sugli occhi, molto meno su guance e pieghe del sorriso
    def incidi(q,t):                                # iride e ciglia piu' leggibili, di piu' dove il viso e' morbido: solo luminosita', e mai piu' di 22 livelli (niente aloni)
        l=q@K; f=G(l,1.6); return q+(E*np.clip(t*ia*(l-f)+t*ib*(f-G(l,5)),-22,22))[...,None]
    R=np.lib.format.open_memmap(a.out or f'{V}/usc/{a.nome}_lente.npy','w+',np.uint8,(N,1920,1080,3))
    for i in range(N):
        B=cv2.resize(np.array(x[i]),(W*2,H*2),interpolation=cv2.INTER_LANCZOS4).astype(np.float32); X,Y=o[i]*2; b=B[Y:Y+h2,X:X+w2]; n=incidi(y[i].astype(np.float32),T[i])
        d=cv2.resize(cv2.GaussianBlur(cv2.resize(b-n,(w2//8,h2//8),interpolation=cv2.INTER_AREA),(0,0),8),(w2,h2),interpolation=cv2.INTER_LINEAR)      # stessi colori e stessa luce della clip: si corregge solo cio' che varia piano
        B[Y:Y+h2,X:X+w2]=b*(1-M)+(n+d)*M; k=1920/(H*2); c=cv2.resize(B,(round(W*2*k),1920),interpolation=cv2.INTER_AREA); e=(c.shape[1]-1080)//2; R[i]=np.clip(c[:,e:e+1080]+.5,0,255).astype(np.uint8)
    R.flush(); print('scritto',R.shape)
