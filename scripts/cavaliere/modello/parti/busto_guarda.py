import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, parti_io as IO
from vedi import vedi, foglio, _carica_pose, incastri
SS=1; import vedi as VE; VE._carica_pose(); VE.POSE.update({k:v.item() for k,v in np.load('../prove/busto_pose.npz',allow_pickle=True).items()}); pz=IO.leggi('busto'); m=sys.argv[1]
if m=='giro': vedi(pz,'prove/busto_giro.png',[dict(az=a,el=5,centro=(0,-.03,1.17),alto=.78,nome=str(a)) for a in (0,40,90,145,180,270)],w=480,h=560,colonne=3,ss=SS, tinta='creta' if 'creta' in sys.argv else None)
if m=='vicino': vedi(pz,'prove/busto_vicino.png',[dict(az=a,el=e,centro=c,alto=h,nome=n) for a,e,c,h,n in ((15,10,(0,-.2,1.36),.36,'centro'),(20,25,(.08,-.1,1.5),.22,'bretella'),(-90,5,(-.2,-.03,1.16),.42,'destra'),(-10,0,(-.08,-.2,.95),.3,'scarselle'),(150,10,(.10,.05,1.36),.36,'scapola'),(95,5,(.2,-.02,1.2),.42,'sinistra'))],w=560,h=560,colonne=3)
if m=='pose':
    P=_carica_pose(); ims=[]; al=[] if 'soli' in sys.argv else [p for p in IO.altri('busto') if not('manto' in p.nome.lower() or 'coda' in p.nome or 'mantello' in p.nome)]
    for n in ('guardia','corsa','affondo','pesante_alto','pesante_basso','accovacciato','capriola'):
        b=P[n]['_bacino']
        for az in ((30,140,265) if len(sys.argv)<4 else map(int,sys.argv[3].split(','))): ims+=vedi(pz+al,None,[dict(az=az,el=8,centro=(b[0],-b[2]-.05,b[1]+.12),alto=.95,nome=n+' '+str(az))],posa=n,w=330,h=380,ritorna=True,ss=SS,corpo='nudo' not in sys.argv)
    foglio(ims,'prove/busto_pose.png',6)
if m=='sagoma': vedi(pz+IO.altri('busto'),'prove/busto_sagoma.png',[dict(az=a,el=4,centro=(0,0,.98),alto=2.1,nome=str(a)) for a in (0,45,90,180,215,270)],w=180,h=320,colonne=6,nero=True,posa='guardia' if 'g' in sys.argv else None)
if m=='incastri': [print(x) for x in incastri(pz+([] if 'soli' in sys.argv else IO.altri('busto')),(None,'guardia','corsa','affondo','pesante_alto','pesante_basso','accovacciato','capriola')) if x[1].startswith('bus') or x[2].startswith('bus')]
if m=='grande':
    P=_carica_pose(); ims=[]; NO=('manto','sto_man','sto_pan','sto_coda'); al=[] if 'soli' in sys.argv else [p for p in IO.altri('busto') if 'tutto' in sys.argv or not any(k in p.nome.lower() for k in NO)]
    if 'soli' not in sys.argv: print(sorted({p.nome.split('_')[0]+'_'+p.nome.split('_')[1] for p in al if '_' in p.nome}))
    for t in sys.argv[2].split(','):
        n,az=t.split(':'); b=P[n]['_bacino']; ims+=vedi(pz+al,None,[dict(az=int(az),el=8,centro=(b[0],-b[2]-.05,b[1]+.14),alto=.75,nome=t)],posa=n,w=520,h=560,ritorna=True,ss=1,corpo=False)
    foglio(ims,'prove/busto_grande.png',3)
