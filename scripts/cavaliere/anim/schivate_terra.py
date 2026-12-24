# quanto entra nel suolo l'armatura vera: python anim/schivate_terra.py Roll [passo]
import sys
from mosse_schivate import *
from parti_io import altri
import vedi as V
def misura(M, passo=3, salta=('stoffe',)):
    pz=[p for p in altri('stoffe') if p is not None]; o={}
    for i in range(0,M.T,passo):
        W=V.matrici_posa(pose_vedi(M,i))
        for p in pz:
            v=V._prepara(p,W)[0][:,2]; m=float(v.min())
            if p.nome not in o or m<o[p.nome][0]: o[p.nome]=(m,round(i/M.fps,2))
    return o
for n in sys.argv[1].split(','):
    o=misura(mosse()[n]); print(n,'pezzi sotto terra (cm, quando):',[(k,round(100*v,1),t) for k,(v,t) in sorted(o.items(),key=lambda q:q[1][0]) if v<-.005][:22]); print('  ceri', [(k,round(100*v,1),t) for k,(v,t) in o.items() if 'cer' in k.lower() or 'fiamm' in k.lower()][:8])
