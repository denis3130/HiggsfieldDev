# confronta_testa.py: the head rendered at the scale of his two head panels (eye line and chin aligned) and laid over them
import numpy as np, vista
from PIL import Image
RIF = {  # crop of ren_testa_dettagli (x1.5): eye line y, chin y, and the reference point on x
    'fronte': dict(file='rif_fronte.png', ye=425, yc=628, xc=398, yaw=0),
    'profilo': dict(file='rif_profilo.png', ye=395, yc=620, xe=225, yaw=90),
}
EYE_Y, CHIN_Y, EYE_FRONT_Z = 1.6154, 1.54, 0.1424
def sopra(parts, out, alfa=0.55, viste=('fronte', 'profilo'), eye_y=EYE_Y, chin_y=CHIN_Y):
    ims = []
    for v in viste:
        r = RIF[v]; ref = Image.open(r['file']).convert('RGB'); W, H = ref.size
        s = (eye_y - chin_y) / (r['yc'] - r['ye'])
        y1 = eye_y + r['ye'] * s; y0 = eye_y - (H - r['ye']) * s
        if v == 'fronte': x0 = -r['xc'] * s; x1 = (W - r['xc']) * s
        else: x0 = -EYE_FRONT_Z - r['xe'] * s; x1 = -EYE_FRONT_Z + (W - r['xe']) * s
        im, _ = vista.render(parts, yaw=r['yaw'], size=(W, H), box=(x0, x1, y0, y1), bg=(255, 255, 255))
        a = np.asarray(im).astype(float); b = np.asarray(ref).astype(float)
        m = (np.abs(a - 255).sum(2) > 0)[..., None]
        o = np.where(m, b * (1 - alfa) + a * alfa, b)
        ims.append(Image.fromarray(o.astype(np.uint8)))
    c = Image.new('RGB', (sum(i.size[0] for i in ims), ims[0].size[1]), 'white'); x = 0
    for i in ims: c.paste(i, (x, 0)); x += i.size[0]
    c.save(out); return c
