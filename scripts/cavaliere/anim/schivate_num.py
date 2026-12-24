from mosse import *
for v,a,b in (('cmu:128_11',.5,2.1),('cmu:127_24',.5,2.),('ual:Roll',0,1.2)):
    M=Mossa.da(v,a,b); R,P=M.mondo(); print(v)
    for i in range(0,M.T,5):
        f=lambda n:int(round(100*P[n][i,1])); h=R['Hips'][i]; s=R['Spine'][i]; 
        print(round(i/60,2),'anca',f('Hips'),'z',round(M.p[i,2],2),'spS',f('LeftArm'),'spD',f('RightArm'),'testa',f('Head'),'gin',f('LeftLeg'),f('RightLeg'),'piedi',f('LeftToeBase'),f('RightToeBase'),'mani',f('LeftHand'),f('RightHand'),'su petto',np.round(s[:,1],1),'av petto',np.round(s[:,2],1), 'av bacino',np.round(h[:,2],1))
