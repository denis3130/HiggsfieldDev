# palmo sinistro prima (copie/fiale/braccia.pkl) e dopo: prove/fia_palmo_{prima,dopo}.png
import sys, os, pickle; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [QUI, os.path.dirname(QUI)]
import numpy as np, parti_io as IO, vedi as VE
from PIL import Image
CAV = os.path.dirname(os.path.dirname(QUI)); P = {'prima': pickle.load(open(CAV + '/copie/fiale/braccia.pkl', 'rb')), 'dopo': IO.leggi('braccia')}
import scheletro as SC; S = SC.costruisci(); H = SC.g2b(S['P']['LeftHand']); d = SC.g2b(S['P']['LeftHandMiddle1']) - H; c = H + d * .95
im = []
for k, pz in P.items():
    q = [p for p in pz if not p.nome.endswith('_dx') and p.V[:, 0].min() > .3 and np.linalg.norm(p.V.mean(0) - c) < .30]
    VE.vedi(q, f'prove/fia_palmo_{k}.png', [dict(az=a, el=e, centro=tuple(c), alto=.24, nome=f'{k} {n}') for a, e, n in ((-90, -10, 'palmo'), (-60, -45, 'palmo da sotto'), (-120, -30, 'palmo da dietro'))], corpo=False, w=560, h=560, colonne=3, ss=1); im.append(Image.open(CAV + f'/prove/fia_palmo_{k}.png'))
o = Image.new('RGB', (im[0].width, im[0].height * 2)); [o.paste(x, (0, i * im[0].height)) for i, x in enumerate(im)]; o.save(CAV + '/prove/fia_palmo.png'); print(o.size)
