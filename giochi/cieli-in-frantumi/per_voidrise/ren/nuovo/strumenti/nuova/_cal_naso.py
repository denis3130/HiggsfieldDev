# decode the calibration render: each lit pixel's colour gives the texture (col, row) it shows
import sys, json, numpy as np
from PIL import Image
c0, r0, r1 = 380, 330, 640
im = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float)
R, G, B = im[..., 0], im[..., 1], im[..., 2]
H, W = R.shape
ys, xs = np.mgrid[0:H, 0:W]
lit = (B > 245) & (R < 250)            # lit, inside the patch (skin has B 137)
sh = (B > 140) & (B < 158) & (np.abs(R / 0.675 - R / 0.675) < 1)   # shadowed (ambient only), checked below
col = np.where(lit, c0 + R, np.nan)
row = np.where(lit, r0 + G * (r1 - r0 - 1) / 255.0, np.nan)
ok = lit & (R > 1) & (R < 254) & (G > 1) & (G < 254)
print('lit px', int(lit.sum()), 'usable', int(ok.sum()))
# skin-coloured or other pixels inside the patch bbox
yy, xx = np.where(ok)
print('screen bbox', xx.min(), xx.max(), yy.min(), yy.max())
np.savez(sys.argv[2], sx=xx + 0.5, sy=yy + 0.5, col=col[ok] + 0.5, row=row[ok] + 0.5)
# a few samples: the texture line at col 511 -> screen x per row
for r in range(380, 620, 20):
    m = ok & (np.abs(row - r) < 1.0) & (np.abs(col - 511) < 1.0)
    if m.any(): print('tex (511,%d) -> screen (%.1f, %.1f)' % (r, xs[m].mean() + 0.5, ys[m].mean() + 0.5))
for c in (440, 470, 511, 550, 580):
    m = ok & (np.abs(row - 500) < 1.0) & (np.abs(col - c) < 1.0)
    if m.any(): print('tex (%d,500) -> screen (%.1f, %.1f)' % (c, xs[m].mean() + 0.5, ys[m].mean() + 0.5))
