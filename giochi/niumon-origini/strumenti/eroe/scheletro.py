# scheletro del gioco (solo posizioni di riposo, orientamenti neutri) e lettura dei movimenti: rotazioni assolute per osso
import numpy as np, sys; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe')
DITA=['Thumb','Index','Middle','Ring','Pinky']
OSSA=['Hips','Spine','Spine1','Spine2','Neck','Head']+[f'{s}{k}' for s in('Left','Right') for k in ['Shoulder','Arm','ForeArm','Hand']+[f'Hand{d}{i}' for d in DITA for i in(1,2,3)]]+[f'{s}{k}' for s in('Left','Right') for k in('UpLeg','Leg','Foot','ToeBase')]
PADRE={'Hips':None,'Spine':'Hips','Spine1':'Spine','Spine2':'Spine1','Neck':'Spine2','Head':'Neck'}
for s in('Left','Right'):
    PADRE.update({s+'Shoulder':'Spine2',s+'Arm':s+'Shoulder',s+'ForeArm':s+'Arm',s+'Hand':s+'ForeArm',s+'UpLeg':'Hips',s+'Leg':s+'UpLeg',s+'Foot':s+'Leg',s+'ToeBase':s+'Foot'})
    for d in DITA: PADRE.update({f'{s}Hand{d}1':s+'Hand',f'{s}Hand{d}2':f'{s}Hand{d}1',f'{s}Hand{d}3':f'{s}Hand{d}2'})
K={n:i for i,n in enumerate(OSSA)}; PA=np.array([K[PADRE[n]] if PADRE[n] else -1 for n in OSSA])
PUNTA={**{f'{s}Hand{d}3':f'{s}Hand{d}4' for s in('Left','Right') for d in DITA},**{s+'ToeBase':s+'Toe_End' for s in('Left','Right')},'Head':'HeadTop_End'}
FIGLIO={'LeftArm':'LeftForeArm','LeftForeArm':'LeftHand','RightArm':'RightForeArm','RightForeArm':'RightHand','LeftUpLeg':'LeftLeg','LeftLeg':'LeftFoot','RightUpLeg':'RightLeg','RightLeg':'RightFoot'}
for s in('Left','Right'):
    for d in DITA: FIGLIO.update({f'{s}Hand{d}1':f'{s}Hand{d}2',f'{s}Hand{d}2':f'{s}Hand{d}3',f'{s}Hand{d}3':f'{s}Hand{d}4'})
def u(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def tra(a,b): # rotazione minima che porta a in b
    a,b=u(np.asarray(a,float)),u(np.asarray(b,float)); c=np.cross(a,b); d=a@b; X=np.array([[0,-c[2],c[1]],[c[2],0,-c[0]],[-c[1],c[0],0]]); return np.eye(3)+X+X@X/(1+d) if d>-.9999 else np.diag([-1,-1,1.])
def terna(P,s): # terna della mano: polso->nocca media, indice->mignolo
    a=u(P[s+'HandMiddle1']-P[s+'Hand']); b=P[s+'HandPinky1']-P[s+'HandIndex1']; b=u(b-a*(a@b)); return np.stack([a,b,np.cross(a,b)],1)
def allinea(Pd,Ps): # per ogni osso: rotazione che porta il riposo di destinazione su quello di partenza
    A={n:np.eye(3) for n in OSSA}
    for a,b in FIGLIO.items():
        if 'Hand' in a: continue
        A[a]=tra(Pd[b]-Pd[a],Ps[b]-Ps[a])
    for s in('Left','Right'):
        H=terna(Ps,s)@terna(Pd,s).T; A[s+'Hand']=H
        for d in DITA:
            for i in(1,2,3): n=f'{s}Hand{d}{i}'; b=FIGLIO[n]; A[n]=tra(H@(Pd[b]-Pd[n]),Ps[b]-Ps[n])@H if b in Pd and b in Ps else H
    return A
def riposo_rig(r): # posizioni di riposo da un GLB con pelle
    B=np.linalg.inv(r.ibm); return {r.nomi[n].replace('mixamorig:',''):B[k][:3,3] for k,n in enumerate(r.skin)},{r.nomi[n].replace('mixamorig:',''):B[k][:3,:3] for k,n in enumerate(r.skin)}
def orto(M): U,_,V=np.linalg.svd(M); return U@V
def leggi_glb(f,fps=30): # -> D[t,osso,3,3] rotazioni dal riposo, bacino[t,3], riposo
    from rig import Rig
    r=Rig(f); c=r.clip[0]; Ps,Rs=riposo_rig(r); n=int(round((c['dur']-c['da'])*fps))+1; idx={r.nomi[k].replace('mixamorig:',''):k for k in r.skin}; D=np.empty((n,len(OSSA),3,3)); H=np.empty((n,3)); Ri={o:np.linalg.inv(orto(Rs[o])) for o in OSSA}
    for i in range(n):
        G=r.posa(c,min(c['da']+i/fps,c['dur']))
        for k,o in enumerate(OSSA): D[i,k]=orto(G[idx[o]][:3,:3])@Ri[o]
        H[i]=G[idx['Hips']][:3,3]
    return D,H,Ps,c['nome'].split('|')[1]
SM={'Hips':'Pelvis','Spine':'Spine1','Spine1':'Spine2','Spine2':'Spine3','Neck':'Neck','Head':'Head'}
for s,q in(('Left','L_'),('Right','R_')):
    SM.update({s+'Shoulder':q+'Collar',s+'Arm':q+'Shoulder',s+'ForeArm':q+'Elbow',s+'Hand':q+'Wrist',s+'UpLeg':q+'Hip',s+'Leg':q+'Knee',s+'Foot':q+'Ankle',s+'ToeBase':q+'Foot'})
    for d in DITA:
        for i in(1,2,3): SM[f'{s}Hand{d}{i}']=f'{q}{d}{i}'
def leggi_smpl(f):
    d=np.load(f); nomi=[str(x) for x in d['nomi']]; C=np.array([[1,0,0],[0,0,1],[0,-1,0.]]); M=d['M']; R=d['rest']; ix=[nomi.index(SM[o]) for o in OSSA]
    G=np.einsum('ij,tbjk->tbik',C,M[:,ix,:3,:3]); Q=np.einsum('ij,bjk->bik',C,R[ix,:3,:3]); U,_,V=np.linalg.svd(G); G=U@V; U,_,V=np.linalg.svd(Q); Q=U@V
    D=G@np.swapaxes(Q,-1,-2)[None]; P={o:C@R[i,:3,3] for o,i in zip(OSSA,ix)}
    for s in('Left','Right'):
        for dd in DITA: P[f'{s}Hand{dd}4']=2*P[f'{s}Hand{dd}3']-P[f'{s}Hand{dd}2']
    return D,np.einsum('ij,tj->ti',C,M[:,ix[0],:3,3]),P,float(d['fps'])
def porta(D,A): return D@np.stack([A[n] for n in OSSA])[None] # rotazioni assolute per lo scheletro del gioco
def diretta(R,H,Pd): # posizioni delle giunture: R[t,b] assolute, H bacino
    Q=np.stack([Pd[n] for n in OSSA]); X=np.empty(R.shape[:2]+(3,)); X[:,0]=H
    for b in range(1,len(OSSA)): p=PA[b]; X[:,b]=X[:,p]+np.einsum('tij,j->ti',R[:,p],Q[b]-Q[p])
    return X
