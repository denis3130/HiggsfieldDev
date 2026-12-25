import sys; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from rig import *
for f in sys.argv[1:]:
    r=Rig(f); c=r.clip[0]; n=int(round((c['dur']-c['da'])*30))+1; G=np.array([r.posa(c,c['da']+k/30) for k in range(n)]); I=lambda s:r.nomi.index('mixamorig:'+s); h=G[:,I('Hips'),:3,3]; print(f,c['nome'],'fotogrammi',n,'fianchi da',h[0].round(3),'a',h[-1].round(3),'min',h.min(0).round(3),'max',h.max(0).round(3))
    for s in('LeftFoot','RightFoot','LeftToeBase','RightToeBase'): p=G[:,I(s),:3,3]; print('  ',s,'min y',p[:,1].min().round(3),'max',p[:,1].max().round(3), 'z',p[:,2].min().round(2),p[:,2].max().round(2))
    print('   nodo radice',[ (r.nomi[i],r.T0[i].round(3).tolist(),r.R0[i].round(3).tolist(),r.S0[i].round(3).tolist()) for i in range(len(r.nomi)) if r.nomi[i] in('SmartRigArmature','mixamorig:Hips')])
