# misure con l'armatura vera: vertici (assottigliati) nel mondo, distanza lama-elmo, appoggi a terra. `python fuoco_mis.py` rifa' la copia leggera dei pezzi
from chiavi import *
import parti_io, vedi as VD, pickle
F_=os.path.join(QUI,'fuoco_pezzi.pkl'); TIP=.972; BASE=.09
class Pz: pass
def leggero():
    o=[]
    for n in ('elmo','spalle','busto','gambe','braccia','armi'):
        for p in parti_io.leggi(n):
            k=max(1,len(p.V)//500); i=np.arange(0,len(p.V),k); q=(p.nome,p.V[i],{a:w[i] for a,w in p.W.items() if w[i].max()>1e-3}); 
            if q[2]: o.append(q)
    p=VD.pezzo_corpo(); i=np.arange(0,len(p.V),6); o.append(('corpo',p.V[i],{a:w[i] for a,w in p.W.items() if w[i].max()>1e-3})); pickle.dump(o,open(F_,'wb')); return o
_pz=None
def pezzi(solo=None):
    global _pz
    if _pz is None: _pz=pickle.load(open(F_,'rb')) if os.path.exists(F_) else leggero()
    return [p for p in _pz if solo is None or p[0].startswith(solo)]
def mondo_v(M,i,solo=None):
    """{pezzo: vertici glTF nel mondo} al fotogramma i"""
    m=VD.matrici_posa(pose_vedi(M,i)); return {n:SC.b2g(VD.deforma(V,W,m)) for n,V,W in pezzi(solo)}
def terra(M,t,sotto=-.6):
    """pezzi piu' bassi di `sotto` cm e i 6 piu' bassi in assoluto"""
    i=min(M.T-1,int(round(t*M.fps))); o={k:round(100*float(V[:,1].min()),1) for k,V in mondo_v(M,i).items()}; s=sorted(o.items(),key=lambda x:x[1]); return [x for j,x in enumerate(s) if x[1]<sotto or j<6]
def seg(V,a,b): d=b-a; h=np.clip(((V-a)@d)/(d@d),0,1); return np.linalg.norm(V-a-h[:,None]*d,axis=1)
def spada_w(M):
    R,P=M.mondo(); return P['Spada']+(ap(R['PresaD'],M.pos['Spada']-OFF['Spada']) if hasattr(M,'pos') else 0),R['Spada'][...,1],R['Spada'][...,2]
GR=dict(elmo=('elm_coppo','elm_visiera'),camaglio=('elm_cama',),busto=('bus_',),spalla=('spa_',),braccioS=())
def lama_dist(M,t0,t1,passo=2,gruppi=None):
    """per ogni istante: distanza in cm della lama (asse) e del pugno dai gruppi di pezzi"""
    o,y,_=spada_w(M); r=[]
    for i in range(int(round(t0*M.fps)),int(round(t1*M.fps))+1,passo):
        W=mondo_v(M,i); a,b=o[i]+y[i]*BASE,o[i]+y[i]*TIP; R,P=M.mondo(); h=P['PresaD'][i]; d={}
        for g,k in (gruppi or GR).items():
            V=[v for n,v in W.items() if n.startswith(k)]
            if k and V: V=np.concatenate(V); d[g]=(round(100*float(seg(V,a,b).min()),1),round(100*float(np.linalg.norm(V-h,axis=1).min()),1))
        r.append((round(i/M.fps,2),d))
    return r
if __name__=='__main__':
    for n,V,W in leggero(): v=SC.b2g(V); print(n,len(V),v.min(0).round(3),v.max(0).round(3),list(W)[:4])
