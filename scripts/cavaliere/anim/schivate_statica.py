from mosse_schivate import *
import mosse_schivate as Z, glb
src=open(Z.__file__).read()
def tw(M):
    R,_=M.mondo(); D=LOC['RightHand'].T@np.swapaxes(R['RightForeArm'],-1,-2)@R['RightHand']; q=glb.quat(D); q=q*np.where(q[:,3:]<0,-1,1); return 2*np.degrees(2*np.arctan2(q[:,1],q[:,3])),np.degrees(np.arccos(np.clip(D[:,1,1],-1,1)))
def statica(e,Lw=A['Lw'],Mw=A['Mw'],Fw=(.36,0,-.93),peso=12,polo=(.9,-.15,.6),luce=.03):
    k=lambda v:[(0,v),(.3,v)]; K=Corpo(.3); K.capi=[]; K.polo['D']=k(polo)
    for n in ('B','P','torB','torP','testa','S','M'): setattr(K,n,k(A[n]))
    K.sguardo=k(0); K.contatto=k(1); K.fk={'S':k(A['fkS']),'D':k(A['fkD'])}; K.terra={'S':k(1),'D':k(0)}; K.piede('S',(0,.3,*A['pS'])); K.piede('D',(0,.3,.15,-.24,45)); K.gin={'S':k(A['gS'])}; K.radice=k((0,0)); K.anca=k((.005,0)); K.L=k((.8,.1,.5)); K.Lw=(k(Lw),k(1)); K.Mw=(k(Mw),k(1)); K.luce=k(luce); K.Fw=(k(Fw),k(peso))
    M=K.costruisci(); t,f=tw(M); R,P=M.mondo(); b,a,_=M.lama('D',-.14,1.07); gu=np.degrees(np.arcsin(abs(float((R['PresaD'][0]@[1,0,0])[1])))),np.degrees(np.arcsin(abs(float((R['PresaD'][0]@[0,0,1])[1])))); g=np.degrees(np.arccos(np.clip(nz(P['RightForeArm'][0]-P['RightArm'][0])@nz(P['RightHand'][0]-P['RightForeArm'][0]),-1,1)))
    print(e,'giro tot',round(t[0]),'polso',round(f[0]),'gomito',round(g),'alto gomito',round(100*P['RightForeArm'][0,1],1),'mano',np.round(100*P['PresaD'][0],1),'incl x,z',np.round(gu),'costo',round(M.comodo,1)); return M
if __name__=='__main__':
    statica('ora'); statica('filo libero',peso=0.001); statica('filo 3',peso=3)
    for a in (-60,-30,0,20,45,70,90,120): r=np.radians(a); statica(f'lama a {a} (0=destra,90=avanti)',Lw=(np.cos(r),-.02,np.sin(r)),Fw=(np.sin(r),0,-np.cos(r)))
