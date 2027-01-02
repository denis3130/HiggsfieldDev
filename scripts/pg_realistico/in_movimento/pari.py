# nitidezza uguale per tutta la clip: il primo fotogramma e' la foto (piu' incisa), poi il modello ammorbidisce. Misura il dettaglio fine di ogni fotogramma e lo porta alla stessa curva liscia.
# pesi(x, n=10) -> un numero per fotogramma: negativo = ammorbidisce, positivo = incide (da usare come f + p*(f-sfocato))
import numpy as np,cv2
S1=1.1
def energia(f):
    g=f.astype(np.float32).mean(2); d=g-cv2.GaussianBlur(g,(0,0),S1); return float(np.sqrt(np.mean(np.sort(np.abs(d).ravel())[int(.5*d.size):]**2)))
def pesi(x,tetto=.9,forza=1.,pos=.75):
    e=np.array([energia(x[i]) for i in range(len(x))]); k=np.exp(-.5*(np.arange(-15,16)/5.)**2); k/=k.sum()
    dopo=e.copy(); dopo[:12]=e[12:24].mean()                                       # com'e' la clip quando e' a regime
    ob=np.percentile(dopo,pos*100); liscia=np.convolve(np.pad(dopo,15,mode='edge'),k,'valid')    # curva lenta: il mosso di ogni passo resta mosso
    p=np.where(np.arange(len(e))<12,(ob/np.maximum(e,1e-3)-1),ob/liscia-1)*forza
    # le prime 12: dal valore misurato a quello di regime, senza scalini
    a=np.clip(np.arange(len(e))/12.,0,1); a=a*a*(3-2*a); reg=ob/liscia-1; p=np.where(np.arange(len(e))<12,p*(1-a)+reg*a*1.+0*p,p)
    return np.clip(p,-.85,tetto),e
if __name__=='__main__':
    import sys; x=np.load(sys.argv[1],mmap_mode='r'); p,e=pesi(x); print('dettaglio',[round(float(v),2) for v in e]); print('pesi',[round(float(v),2) for v in p])
