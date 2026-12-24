from fuoco_mis import *; import mosse_fuoco as F,sys
M=F.cura(); R,P=M.mondo(); F1=stoppino(M,1); a,b,p=[float(x) for x in sys.argv[1:4]]
for i in range(int(a*60),int(b*60)+1,int(p)):
    W=mondo_v(M,i); A,B,C,H=P['RightArm'][i],P['RightForeArm'][i],P['RightHand'][i],P['PresaD'][i]; o={}
    for g,k in dict(elmo=('elm_coppo','elm_visiera'),cam=('elm_camaglio',),petto=('bus_petto','bus_panz'),spalla=('spa_vassoio','spa_corona','spa_ventola','spa_lama1','spa_cero2','spa_cero3'),cero1=('spa_cero1',)).items():
        V=np.concatenate([v for n,v in W.items() if n.startswith(k) and not n.endswith('_dx')]); o[g]=(round(100*float(seg(V,B,C).min()),1),round(100*float(np.linalg.norm(V-H,axis=1).min()),1))
    L_='Right'; po=np.degrees(np.arccos(np.clip(nz(C-B)@R['RightHand'][i][:,1],-1,1))); r=np.linalg.norm(C-A)
    print(f'{i/60:.2f} pugno-stoppino {100*np.linalg.norm(H-F1[i]):.1f} scarto {np.round(100*(H-F1[i]),1)} allungo {r:.2f}/{.543} | (avambraccio,pugno):',o)
