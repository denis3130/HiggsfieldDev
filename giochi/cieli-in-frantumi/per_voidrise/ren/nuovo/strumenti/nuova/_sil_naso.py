# _sil_naso.py: from calibration renders (texel coordinates coded in the colour), the far edge of the visible nose
# in texture columns, per texture row band: where the nose surface ends (its silhouette) on the far side
import sys, numpy as np
from PIL import Image
def boxes(a, z):
    sg = 1 if a > 0 else -1
    if z == 'z0':
        cx = int(341 - sg * 2.75 * abs(a)) - sg * 6; return (cx - 50, 250, cx + 50, 335)
    return (90, 235, 240, 400) if sg > 0 else (450, 235, 600, 400)
bande = list(range(440, 600, 10))
for spec in sys.argv[1:]:
    d, angs, z = spec.split(':')
    print(f'== {d} {z}   far edge of the visible nose (texture column), per texture row band; * = gap after it')
    print('angle ' + ' '.join(f'{b:>5}' for b in bande))
    for a in [int(v) for v in angs.split(',')]:
        sg = 1 if a > 0 else -1
        im = np.asarray(Image.open(f'{d}/{a}_0.png').convert('RGB').crop(boxes(a, z))).astype(int)
        ok = im[..., 2] >= 245
        tx = 380 + im[..., 0]; row = 330 + im[..., 1] * 309 / 255
        out = []
        for b in bande:
            m = ok & (row >= b) & (row < b + 10) & (tx >= 430) & (tx <= 600)
            xs = np.unique(tx[m])
            if len(xs) == 0 or not ((xs >= 505) & (xs <= 517)).any(): out.append('    -'); continue
            # the cluster of visible columns that holds the line, followed toward the far side until a gap > 6
            if sg > 0:
                cur = xs[(xs >= 505) & (xs <= 517)].min()
                for x in xs[::-1]:
                    if x < cur and cur - x <= 6: cur = x
                gap = (xs < cur).any()
            else:
                cur = xs[(xs >= 505) & (xs <= 517)].max()
                for x in xs:
                    if x > cur and x - cur <= 6: cur = x
                gap = (xs > cur).any()
            out.append(f'{cur:>4}' + ('*' if gap else ' '))
        print(f'{a:>5} ' + ' '.join(out))
