# the front render laid over his drawing at the same scale (soles at 1490 px, 1.22 mm a pixel, the body's middle at x 507)
import numpy as np, vista
from PIL import Image, ImageChops
A = 0.00122; SOLE = 1490; CX = 507
def sopra(parts, out, alpha=0.5, ref='../ren/lab/ref/ren.png', yaw=0):
    r = Image.open(ref).convert('RGB'); W, H = r.size
    box = ((0 - CX) * A, (W - CX) * A, (SOLE - H) * A, SOLE * A)
    im, _ = vista.render(parts, yaw=yaw, size=(W, H), box=box, bg=(255, 255, 255))
    Image.blend(r, im, alpha).save(out)
    return im
