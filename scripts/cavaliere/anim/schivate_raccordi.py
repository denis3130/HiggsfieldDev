from mosse_schivate import *
from schivate_salti import salti
from chiavi import guardia
g=posa_guardia(); T=mosse(); gi=lambda A,B:max(float(np.degrees(np.arccos(np.clip((np.trace(A[k].T@B[k])-1)/2,-1,1)))) for k in NOMI if not k.startswith(('Manto','Gonna','Fodero','Borsa','Chiave','Cordino','Speg','Cero')))
f=lambda M,i:{k:v[i] for k,v in M.L.items()}
def quale(A,B): return max((round(float(np.degrees(np.arccos(np.clip((np.trace(A[k].T@B[k])-1)/2,-1,1)))),1),k) for k in NOMI)
def elmo_ceri(M):
    R,P=M.mondo(); c=P['Head']+ap(R['Head']@RB['Head'].T,np.array([0,.08,-.005])); d=[]
    for n in (2,3):
        a=stoppino(M,n); b=a-ap(R['Spine']@RB['Spine'].T,np.array([0,.10,0])); 
        for u in np.linspace(0,1.0,6): d.append(np.linalg.norm(b+(a-b)*u-c,axis=1))
    d=np.min(d,0)-.125; return round(100*float(d.min()),1),round(float(d.argmin())/M.fps,2)
print('guardia elmo-ceri',elmo_ceri(guardia(.2)))
for n,M in T.items():
    if n!='GetUp': print(n,'inizio-guardia',quale(f(M,0),f(g,0)),np.round(100*(M.p[0]-g.p[0]),1),end=' ')
    if n!='Knockdown': print('fine-guardia',quale(f(M,-1),f(g,0)),np.round(100*(M.p[-1]-g.p[0]),1),end=' ')
    s=getattr(M,'strada'); print('\n  strada fine',np.round(s[-1],3),'elmo-ceri cm',elmo_ceri(M),'ceri min',round(100*float(min(stoppino(M,k)[:,1].min() for k in (1,2,3)))),[r[:4] for r in salti(M,4)])
K,U=T['Knockdown'],T['GetUp']; print('Knockdown->GetUp',quale(f(K,-1),f(U,0)),np.round(100*(K.p[-1]-U.p[0]),2)); q=K.mondo()[1]; print('fermo a terra: cm negli ultimi .2 s',round(100*max(float(np.ptp(q[k][-12:],0).max()) for k in ('Hips','Head','LeftFoot','RightFoot','RightHand')),2))

import glob
for z in glob.glob(os.path.join(CAV,'ws/mosse/*.json')):
    if 'schivate' in z: continue
    J=json.load(open(z))
    for n in J:
        if n.startswith(('Guardia','L1','H','Parry','L3')):
            m=leggi(os.path.basename(z)[:-5],n); print(os.path.basename(z),n,'inizio contro la mia guardia',quale(f(m,0),f(g,0)),np.round(100*(m.p[0]-g.p[0]),1),' braccio', round(gi({k:m.L[k][0] for k in ('RightArm','RightHand','RightForeArm')},g.L) if 0 else 0))
