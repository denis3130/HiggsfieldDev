from mosse_schivate import *
import mosse_schivate as Z, schivate_corpo as C
src=open(Z.__file__).read()
for fl,kn,aa in ((11,30,24),(18,24,24),(22,30,24),(26,34,24),(24,28,30),(30,40,30)):
    s=src.replace('(11, 24, 30, 10, 12)',f'({fl}, {aa}, {kn}, 10, 12)').replace('(18, 24, 32, 10, 14)',f'({fl+6}, {aa}, {kn+2}, 10, 14)')
    ns={'__name__':'x','__file__':Z.__file__}; exec(compile(s,'x','exec'),ns); T=ns['mosse'](); K,U=T['Knockdown'],T['GetUp']; q=C.quote(K); u=C.quote(U)
    print((fl,kn,aa),{k:[round(100*float(q[k][i]),1) for i in (46,55,71)] for k in ('Hips','Spine','RightArm','RightUpLeg','RightLeg','RightFoot','RightForeArm','RightHand')},'max bacino K',round(100*float(q['Hips'][42:].max()),1),'getup bacino 0-.3',[round(100*float(u['Hips'][i]),1) for i in (0,6,12,20)],'RUpLeg',[round(100*float(u['RightUpLeg'][i]),1) for i in (0,6,12,20)])
