from mosse_schivate import *
import mosse_schivate as Z
src=open(Z.__file__).read(); dr=lambda W:np.degrees(np.arccos(np.clip((np.einsum('tij,tij->t',W[1:],W[:-1])-1)/2,-1,1)))
k0="[(0, (.36, 0, -.93)), (1.2, (.36, 0, -.93))]"; u0="[(0, (.36, 0, -.93)), (.5, (.53, 0, -.85)), (1.4, (.53, 0, -.85))]"; assert k0 in src and u0 in src; neg=lambda s:s.replace("(.36, 0, -.93)","(-.36, 0, .93)").replace("(.53, 0, -.85)","(-.53, 0, .85)")
for e,a,b in (('tutti e due -',1,1),('solo U -',0,1),('solo K -',1,0)):
    s=src.replace(k0,neg(k0) if a else k0).replace(u0,neg(u0) if b else u0); ns={'__name__':'x','__file__':Z.__file__}; exec(compile(s,'x','exec'),ns); K=ns['knockdown'](); U=ns['getup'](K); f=lambda n:float(np.degrees(np.arccos(np.clip((np.trace(K.L[n][-1].T@U.L[n][0])-1)/2,-1,1))))
    T=ns['mosse'](); 
    print(e,'giunta',{n:round(f(n)) for n in ('RightArm','RightForeArm','RightHand')},[(n,'giro',round(dr(T[n].L['RightHand']).max()),round(dr(T[n].L['RightArm']).max()),round(dr(T[n].L['RightForeArm']).max()),{k:v for k,v in difetti(T[n]).items() if k in('polso_D_max','torsione_D','gomito_D','lama_corpo_cm')}) for n in ('Knockdown','GetUp')])
