import numpy as np, luce, time
s = np.load('pelle_c.npz'); P, T = s['P'], s['T']
keep = P[T][:, :, 1].min(1) > 1.42; T = T[keep]
h = 0.0005; o = np.array([-0.09, 1.43]); W, H = int(0.18 / h), int(0.20 / h)
t0 = time.time()
Pa = P[:, :2]
front = luce._rasterizza(Pa, T, P[:, 2], W, H, o, h)
back = -luce._rasterizza(Pa, T, -P[:, 2], W, H, o, h)
print('raster', round(time.time() - t0, 1), 's')
np.savez('_fronte_c.npz', front=front, back=back, o=o, h=h)
def f(x, y, A=front):
    i = int(round((y - o[1]) / h - 0.5)); j = int(round((x - o[0]) / h - 0.5)); return A[i, j]
print('front z (face) at x mm (cols) and y (rows):')
xs = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]
print('  y    ' + ''.join('%7d' % x for x in xs))
for y in np.arange(1.515, 1.601, 0.005):
    print('%.3f ' % y + ''.join('%7.4f' % f(x / 1000, y) for x in xs))
print('back z (nape) at x=0 and x=30mm:')
for y in np.arange(1.45, 1.60, 0.01):
    print('%.3f  %.4f  %.4f   width at y (max |x| of skin): %.4f' % (y, f(0, y, back), f(0.03, y, back),
          (lambda r: (np.isfinite(front[r]).nonzero()[0].max() + 0.5) * h + o[0])(int((y - o[1]) / h))))
