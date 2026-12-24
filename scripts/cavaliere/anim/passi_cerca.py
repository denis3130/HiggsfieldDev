# elenco dei cicli buoni (dritti, a velocità costante) nelle riprese: python passi_cerca.py voce...
from mosse import *
def cicli(voce, a=0, b=None, dritto=True):
    M=Mossa.da(voce,a,b,gira=False); R,P=M.mondo(); h=R['Hips'][...,2]; hd=np.unwrap(np.arctan2(h[:,0],h[:,2])); hd=gaussian_filter1d(hd,20); p=M.p.copy()
    q=P['LeftToeBase'] if 0 else P['LeftFoot']; f=np.minimum(*M._suola('Left',R,P)); v=np.linalg.norm(np.gradient(gaussian_filter1d(P['LeftToeBase'],2,axis=0),1/60,axis=0)[:,[0,2]],axis=1)
    vb=np.linalg.norm(np.gradient(gaussian_filter1d(p,20,axis=0),1/60,axis=0)[:,[0,2]],axis=1); on=(v<np.maximum(.35,.45*np.median(vb)))&(f<np.percentile(f,5)+.05)
    st=[i for i in range(3,M.T-3) if on[i] and not on[i-3:i].any()]; o=[]
    for i,j in zip(st,st[1:]):
        d=(j-i)/60
        if not .4<d<2: continue
        g=hd[i:j].mean(); e=p[j]-p[i]; av=np.array([math.sin(g),0,math.cos(g)]); de=np.array([-math.cos(g),0,math.sin(g)]); err=np.mean([np.degrees(np.arccos(np.clip((np.trace((Ry(-hd[i])@R[n][i]).T@(Ry(-hd[j])@R[n][j]))-1)/2,-1,1))) for n in ('Hips','Spine','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot')]); 
        o.append((round(i/60,2),round(j/60,2),round(d,2),round(float(e@av)/d,2),round(float(e@de)/d,2),round(math.degrees(hd[j]-hd[i])),round(err,1)))
    return M,o
if __name__=='__main__':
    for v in sys.argv[1:]:
        M,o=cicli(v); print('==',v,round(M.dur,1),'s',len(o)); 
        for x in sorted([x for x in o if abs(x[5])<9],key=lambda x:x[6])[:12]: print('  da %.2f a %.2f dur %.2f av %.2f lato %.2f gira %d err %.1f'%x)
