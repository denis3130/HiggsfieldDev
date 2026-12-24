# python anim/fuoco_guarda.py Nome "(viste)" t1,t2,... [arm] [big] [num] [alto=2.5] [cy=1.05] [cx=0]: foglio (una passata per istante, tutte le viste insieme) + numeri
import sys, time, pickle, cv2; t0=time.time(); from mosse_fuoco import *; import mosse_fuoco as F, parti_io; from vedi import vedi, foglio as F_, _inquadra
def pezzi_veri(solo_spada=True):
    f=os.path.join(QUI,'fuoco_spada.pkl' if solo_spada else 'fuoco_arm.pkl')
    if not os.path.exists(f):
        p=[p for n in (('armi',) if solo_spada else ('elmo','busto','braccia','gambe','spalle','stoffe','armi','viso')) if os.path.exists(os.path.join(parti_io.QUI,n+'.pkl')) for p in parti_io.leggi(n) if not solo_spada or list(p.W)==['Spada']]
        for q in p: q.tele=None
        pickle.dump(p,open(f,'wb'))
    return pickle.load(open(f,'rb'))
def guarda(M,via,t,viste=(180,90,35),w=170,h=235,alto=2.5,cy=1.05,cx=0,arm=False,scia=True):
    pz=pezzi_veri(not arm); o,y,_=spada_wF(M); a=o+y*TIP; righe=[[] for _ in viste]
    for x in t:
        i=min(M.T-1,int(round(x*M.fps))); vv=[dict(az=v if np.ndim(v)==0 else v[0],el=8 if np.ndim(v)==0 else v[1],centro=(M.p[i,0]*0+cx,-M.p[i,2]*0,cy),alto=alto,nome=f'{x:.2f}') for v in viste]; ims=vedi(pz,None,vv,posa=pose_vedi(M,i),w=w,h=h,ritorna=True,tinta=None if arm else 'creta',ss=2)
        for r,v,im in zip(righe,vv,ims):
            if scia: oo,de,su,av,foc,dist=_inquadra(v,w,h); q=SC.g2b(a[max(0,i-int(.18*M.fps)):i+1])-oo; z=q@av; cv2.polylines(im,[np.round(np.stack([w/2+q@de/z*foc,h/2-q@su/z*foc],1)*8).astype(np.int32).reshape(-1,1,2)],False,(60,170,255),1,cv2.LINE_AA,3)
            r.append(im)
    F_([im for r in righe for im in r],via,len(t)); print(via,f'{M.dur:.2f} s')
def spada_wF(M):
    R,P=M.mondo(); return (P['PresaD']+ap(R['PresaD'],M.pos['Spada']) if hasattr(M,'pos') else P['Spada']),R['Spada'][...,1],None
if __name__=='__main__':
    n=sys.argv[1]; vi=eval(sys.argv[2]); q=sys.argv[3]; arm='arm' in sys.argv; big='big' in sys.argv; arg=lambda k,d: float(next((a[len(k)+1:] for a in sys.argv if a.startswith(k+'=')),d))
    M=F.FAI[n]()
    if 'num' in sys.argv:
        d=difetti(M); print({k:(v if not isinstance(v,np.floating) else float(v)) for k,v in d.items()}); print('comodo',getattr(M,'comodo',None),profilo(M)['picchi']); R,P=M.mondo()
        for k in ('Hips','Spine','Head','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg'):
            g=np.degrees(np.arccos(np.clip((np.trace(np.swapaxes(R[k][:-1],-1,-2)@R[k][1:],axis1=1,axis2=2)-1)/2,-1,1)))
            if g.max()>14: print('  scatto',k,[(round(j/60,2),round(float(g[j]))) for j in np.where(g>14)[0]][:12])
    t=[float(x) for x in q.split(',')] if ',' in q else np.linspace(0,M.dur,int(q)); kw=dict(w=300,h=400) if big else dict(w=170,h=235); kw=dict(w=460,h=460) if "stretto" in sys.argv else kw
    guarda(M,f'prove/ani_fuoco_{n}{"_arm" if arm else ""}{next((a[2:] for a in sys.argv if a.startswith("s=")),"")}.png',t,vi,arm=arm,alto=arg('alto',2.5),cy=arg('cy',1.05),cx=arg('cx',0),**kw); print(round(time.time()-t0,1),'s')
