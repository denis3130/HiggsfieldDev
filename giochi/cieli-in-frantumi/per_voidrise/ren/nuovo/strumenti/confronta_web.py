# confronta_web.py: three.js renders (rendi.js) of the new Ren at the exact scale of his drawings, side by side with
# them: front and back over ren.png / ren_retro.png (head crop, 2x), front and profile over the head panels.
import numpy as np, subprocess, os, sys
from PIL import Image
S = '/tmp/claude-0/-home-user-HiggsfieldDev/e05d4f0f-04fb-5faf-93b7-38d83c8f1992/scratchpad'
HERE = os.path.dirname(os.path.abspath(__file__))
A, SOLE, CX = 0.00122, 1490, 507
EYE_Y, CHIN_Y, EYE_FRONT_Z = 1.6154, 1.54, 0.1424
RIF = {'fronte': dict(file='rif_fronte.png', ye=425, yc=628, xc=398, yaw=0),
       'profilo': dict(file='rif_profilo.png', ye=395, yc=620, xe=225, yaw=90)}

def rendi(viste, pref='cw'):
    arg = [','.join(str(round(v, 5)) for v in vv) for vv in viste]
    subprocess.run(['node', 'rendi.js', pref] + arg, check=True, cwd=HERE, env=dict(os.environ, FILE=os.environ.get('FILE', 'modello.json')))
    return [Image.open(os.path.join(HERE, '%s_%d.png' % (pref, i))).convert('RGB') for i in range(len(viste))]

def affianca(ims, out):
    W = sum(i.size[0] for i in ims); H = max(i.size[1] for i in ims)
    c = Image.new('RGB', (W, H), 'white'); x = 0
    for i in ims: c.paste(i, (x, 0)); x += i.size[0]
    c.save(os.path.join(HERE, out)); return c

def foglio(out='confronto_web.png'):
    # 1) ren.png / ren_retro.png head crops (330..690, 0..300), 2x
    x0 = (330 - CX) * A; x1 = (690 - CX) * A; y1 = SOLE * A; y0 = (SOLE - 300) * A
    viste = [(0, 0, x0, x1, y0, y1, 720, 600), (180, 0, -x1, -x0, y0, y1, 720, 600)]
    # 2) the head panels
    pann = []
    for v in ('fronte', 'profilo'):
        r = RIF[v]; ref = Image.open(os.path.join(HERE, r['file'])).convert('RGB'); W, H = ref.size
        s = (EYE_Y - CHIN_Y) / (r['yc'] - r['ye']); py1 = EYE_Y + r['ye'] * s; py0 = EYE_Y - (H - r['ye']) * s
        if v == 'fronte': px0 = -r['xc'] * s; px1 = (W - r['xc']) * s
        else: px0 = -EYE_FRONT_Z - r['xe'] * s; px1 = -EYE_FRONT_Z + (W - r['xe']) * s
        viste.append((r['yaw'], 0, px0, px1, py0, py1, W, H)); pann.append(ref)
    R = rendi(viste)
    fr = Image.open('%s/ren/lab/ref/ren.png' % S).convert('RGB').crop((330, 0, 690, 300)).resize((720, 600), Image.LANCZOS)
    rr = Image.open('%s/ren/lab/ref/ren_retro.png' % S).convert('RGB').crop((330, 0, 690, 300)).resize((720, 600), Image.LANCZOS)
    rr = rr.transpose(Image.FLIP_LEFT_RIGHT)       # ren_retro is stored mirrored to front coordinates
    riga1 = affianca([fr, R[0], rr, R[1]], '_r1.png')
    riga2 = affianca([pann[0], R[2], pann[1], R[3]], '_r2.png')
    c = Image.new('RGB', (max(riga1.size[0], riga2.size[0]), riga1.size[1] + riga2.size[1]), 'white')
    c.paste(riga1, (0, 0)); c.paste(riga2, (0, riga1.size[1])); c.save(os.path.join(HERE, out))
    return c

if __name__ == '__main__':
    foglio(*sys.argv[1:])
