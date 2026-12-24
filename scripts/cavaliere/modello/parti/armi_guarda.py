# viste in three.js: python parti/armi_guarda.py <glb senza .glb> <uscita> <gruppo> [notte] [posa]
import sys, json, math, subprocess, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
glb, out, g = sys.argv[1:4]; notte = 'notte' in sys.argv; posa = next((a for a in sys.argv[4:] if a != 'notte'), None)
P=np.array([-.538,-.276,1.102]);X=np.array([.734,.023,-.679]);Y=np.array([.456,-.757,.468]);Z=np.array([-.503,-.653,-.566])
Rm, t = np.eye(3), np.zeros(3); B = np.zeros(3)
if posa: import vedi; M = vedi.matrici_posa(posa); Rm, t = M['Spada'][:3,:3], M['Spada'][:3,3]; b = vedi.POSE[posa].get('_bacino', [0,1.04,0]); B = np.array([b[0], -b[2], b[1]-1.04])
S=lambda y,z=0,x=0:P+Y*y+Z*z+X*x
def v(d,c,a): d=Rm@np.array(d,float); d/=np.linalg.norm(d); c=Rm@c+t; return dict(az=math.degrees(math.atan2(d[0],-d[1])),el=math.degrees(math.asin(d[2])),centro=[c[0],c[2],-c[1]],alto=a)
def w(az,el,c,a): return dict(az=az,el=el,centro=[c[0]+B[0],c[1]+B[2],c[2]-B[1]],alto=a)
o=dict(spada=lambda:[v(X,S(.4),1.3),v(X+.4*Z+.5*Y,S(.03),.26),v(-X-.3*Z+.3*Y,S(.16),.24),v(X+.3*Z,S(.52),.26),v(X-.3*Z-.5*Y,S(-.12),.18),v(-X+.2*Z,S(.84),.26)],
 mano=lambda:[v(X,S(-.02),.36),v(-X,S(-.02),.36),v(Z,S(-.02),.36),v(-Z+.3*Y,S(-.02),.36),v(X-.8*Y,S(-.05),.32),v(X+.8*Y,S(.05),.32)],
 oggetti=lambda:[w(-55,8,[-.17,1.0,.12],.24),w(-100,5,[-.22,.98,-.0],.26),w(-140,8,[-.23,.86,-.10],.44),w(150,8,[.15,.97,-.17],.40),w(75,12,[.26,.95,.02],.42),w(85,5,[.32,.32,-.34],.32)],
 vita=lambda:[w(a,8,[0,.98,0],.66) for a in (0,60,115,180,215,270)],
 intero=lambda:[w(a,5,[0,.98,0],2.15) for a in (0,90,150,180,210,300)],
 dietro=lambda:[w(180,12,[0,1.2,0],2.9),w(200,12,[0,1.2,0],2.9)])[g]()
os.chdir('../cav'); subprocess.run(['banco/turno.sh','node','banco/guarda.mjs',f'/prove/{glb}.glb',f'prove/{out}.png',json.dumps(o),json.dumps(dict(notte=int(notte),w=620,h=560,k=3))])
