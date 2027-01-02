# maschere_punte.py PIANO.json OUT.png : dove incollare le punte dei capelli rifatte dal modello: i capelli di prima, quelli nuovi e la striscia subito attorno (con l'ombra sulla lana). Il resto della lana resta quello della base.
import sys,json,glob,os,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as EDT, label
P=json.load(open(sys.argv[1])); I=np.asarray(Image.open(P['base']).convert('RGB'),np.float32)/255; H,W=I.shape[:2]; L=np.array([.299,.587,.114],np.float32); st=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); D=P['out'][:-4]+'_pezzi'; M=np.zeros((H,W),np.float32)
for p in [p for g in P['giri'] for p in g if p['nome'].startswith('punte')]:
    x0,y0,x1,y1=p['px'] if 'px' in p else [round(a*b) for a,b in zip(p['zona'],(W,H,W,H))]; n=np.asarray(Image.open(f"{D}/{p['nome']}_f{p['forza']}_s{p['seme']}.png").convert('RGB').resize((x1-x0,y1-y0),Image.LANCZOS),np.float32)/255
    a,b=G(I[y0:y1,x0:x1]@L,1.),G(n@L,1.); cap=np.zeros(a.shape,bool)
    ya,xa=np.mgrid[y0:y1,x0:x1]; manica=((xa<1248)&(ya>1385))|((xa>1972)&(ya>1290)) # il buio tra braccio e busto non e' capelli
    for Y in (a,b): c=((Y<np.minimum(.30,G(Y,30)*.72))|(Y<.20))&~manica; lab,_=label(c); gr=np.bincount(lab.ravel()); gr[0]=0; cap|=np.isin(lab,np.where(gr>45)[0])
    M[y0:y1,x0:x1]=np.maximum(M[y0:y1,x0:x1],1-st(EDT(~cap),7,26)); print(p['nome'],'capelli',round(float(cap.mean()),3))
Image.fromarray((G(M,1.5)*255).astype(np.uint8)).save(sys.argv[2])
