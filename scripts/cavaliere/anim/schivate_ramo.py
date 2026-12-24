from mosse_schivate import *
import mosse_schivate as Z
from schivate_salti import salti
src=open(Z.__file__).read()
def prova(et,sost):
    s=src
    for a,b in sost: assert a in s,a; s=s.replace(a,b)
    ns={'__name__':'x','__file__':Z.__file__}; exec(compile(s,'x','exec'),ns); T=ns['mosse'](); K,U=T['Knockdown'],T['GetUp']; 
    f=lambda M,t0,t1:[(round(float(r[0]),1),r[1],round(float(r[2]),2)) for r in salti(M,40) if 'Right' in r[1] and 'Arm' in r[1] or r[1]=='RightHand'][:3]
    R,P=K.mondo(); W=K.L['RightArm']; dr=lambda W:np.degrees(np.arccos(np.clip((np.einsum('tij,tij->t',W[1:],W[:-1])-1)/2,-1,1)))
    b,a,_=U.lama('D',-.14,1.07); y=np.minimum(a[:,1],b[:,1])[:30]
    print(et,'K giro max braccio',round(dr(K.L['RightArm']).max()),round(dr(K.L['RightArm']).argmax()/60,2),'mano',round(dr(K.L['RightHand']).max()),'gomito',round(100*P['RightForeArm'][20:,1].min(),1),'| GetUp lama min',round(100*y.min(),1),round(y.argmin()/60,2),'giro',round(dr(U.L['RightArm'])[:40].max()))
p="(.10, (.55, -.80, -.30)), (.50, (.90, -.15, .60)), (1.2"; j="istante(9), .20, 0, BR)"
J=(j,j.replace('.20','.08')); PM=(p,"(.10, (.55, -.80, -.30)), (.35, (.9, -.5, .2)), (.60, (.90, -.15, .60)), (1.2"); F=lambda a,b:("(.14, 0), (.60, 12)",f"({a}, 0), ({b}, 12)")
prova('PM',[J,PM]); prova('PM+F .4 .85',[J,PM,F(.4,.85)]); prova('PM+F .3 .75',[J,PM,F(.3,.75)]); prova('PM+F .5 .95',[J,PM,F(.5,.95)]); prova('F .3 .75',[J,F(.3,.75)])
