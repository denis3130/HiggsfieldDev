import json; import fuoco_guarda as FG; from mosse_fuoco import *; import mosse_fuoco as F
J=json.load(open('ws/mosse/leggeri.json')); n=[k for k in J if J[k].get('strike')][0]; print(n)
A=F.accendi(); L=leggi('leggeri',n); C=catena((A,A.ev['catena']),(L,None)); d=difetti(C); print({k:d[k] for k in ('giro_max_per_fotogramma','lama_corpo_cm','punta_max_m_s')}); FG.guarda(C,'prove/ani_fuoco_catena.png',[.6,.72,.8,.86,.92,.98,1.04,1.10,1.2,1.3,1.4],viste=((180,12),90,35))
