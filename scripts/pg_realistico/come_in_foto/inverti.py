# Che luce lineare serve in ogni punto perche', dopo lo sviluppo, venga il colore della foto di riferimento (resta solo su questa macchina): inverti.py '{json delle opzioni di foto.py}' giri
import sys,json; from foto import *; import flusso as FL; from PIL import Image
def sviluppo_di(c): return dict(sat=c['sat'],velo_=c.get('velo',(.165,.163,.182)),velo_giu=c.get('velo_giu',(.030,.027,.040)),nitido=0.,pelle_=c.get('pelle_grado',1.),grana=0.)
if __name__=='__main__':
    c=dict(FOTO); c.update(json.loads(sys.argv[1]) if len(sys.argv)>1 else {}); n=int(sys.argv[2]) if len(sys.argv)>2 else 12; scena(); I=np.asarray(Image.open(FL.FOTO_).convert('RGB')).astype(float)/255; li=lambda I: np.where(I<=.04045,I/12.92,((np.maximum(I,0)+.055)/1.055)**2.4); t=li(I); E=t.copy()*.8+.002
    for k in range(n):
        o=sviluppa(E.astype('f4'),'_inv.png',c['wb'],c['esp'],**sviluppo_di(c)); q=(t+.0008)/(li(o)+.0008); E=np.clip(E*np.clip(q,.25,4.)**(.75 if k<n-3 else .5),0,7.); print(k,'errore medio (livelli)',np.abs(o-I)[:1100].mean().round(4)*255,flush=True)
    np.savez('emissione.npz',E=E.astype('f2'))
