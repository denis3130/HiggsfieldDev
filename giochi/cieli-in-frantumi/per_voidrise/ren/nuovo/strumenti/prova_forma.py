import json, numpy as np, forma
P, F, fb, J, Jt = forma.corpo()
g = json.load(open('/tmp/claude-0/-home-user-HiggsfieldDev/e05d4f0f-04fb-5faf-93b7-38d83c8f1992/scratchpad/ren/pc/fighters/ren.json'))['a']['ren/ren.json']['bones']
def qm(q):
    x,y,z,w=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
W=[]; G={}
for b in g:
    M=np.eye(4); M[:3,:3]=qm(b['q']); M[:3,3]=b['t']
    if b['p']>=0: M=W[b['p']]@M
    W.append(M); G[b['n']]=M[:3,3]
pairs=[('Hips','spine05'),('Spine','spine01'),('neck','neck01'),('Head','head'),('LeftArm','upperarm01.L'),('LeftForeArm','lowerarm01.L'),('LeftHand','wrist.L'),('LeftUpLeg','upperleg01.L'),('LeftLeg','lowerleg01.L'),('LeftFoot','foot.L'),('LeftShoulder','clavicle.L')]
for a,b in pairs: print(f'{a:12s} game {G[a].round(3)}  mh {J[b].round(3)}  d {(J[b]-G[a]).round(3)}')
used=np.unique(F[fb].ravel()); print('mh height', P[used,1].max().round(3))
