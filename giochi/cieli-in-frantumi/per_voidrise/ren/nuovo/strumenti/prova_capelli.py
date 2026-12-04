import numpy as np, time, sys, capelli as cp, ciocche_ren, vista, rifai
from PIL import Image
t0 = time.time()
phi_c, assi = cp.cranio(); campo = cp.Campo(phi_c, assi); print('skull field', round(time.time() - t0, 1), phi_c.shape)
L = ciocche_ren.tutte(campo); print('locks', len(L))
phi = cp.capelli(L, campo, phi_c, assi, cap=ciocche_ren.spessore, k=0.006, linea=ciocche_ren.linea); print('hair field', round(time.time() - t0, 1))
phi = __import__('scipy.ndimage', fromlist=['x']).gaussian_filter(phi, 0.6)
V, F = rifai.superficie(phi, assi, assi[0][1] - assi[0][0]); print('surface', len(V), round(time.time() - t0, 1))
np.savez('capelli_mc.npz', V=V, F=F)
s = np.load('pelle.npz'); P, T = s['P'], s['T']
skin = np.array([0.98, 0.74, 0.53]); hair = np.array([0.31, 0.23, 0.28])
A, SOLE, CX = 0.00122, 1490, 507
def sopra_rif(file, yaw, mirror, out):
    ref = Image.open('%s/ren/lab/ref/%s' % ('/tmp/claude-0/-home-user-HiggsfieldDev/e05d4f0f-04fb-5faf-93b7-38d83c8f1992/scratchpad', file)).convert('RGB').crop((330, 0, 690, 300))
    W, H = ref.size
    x0 = (330 - CX) * A; x1 = (690 - CX) * A; y1 = SOLE * A; y0 = (SOLE - 300) * A
    if mirror: x0, x1 = -x1, -x0
    im, _ = vista.render([(P, T, skin), (V, F, hair)], yaw=yaw, size=(W * 2, H * 2), box=(x0, x1, y0, y1), bg=(255, 255, 255), smooth=True)
    a = np.asarray(im).astype(float); b = np.asarray(ref.resize((W * 2, H * 2))).astype(float)
    m = (np.abs(a - 255).sum(2) > 0)[..., None]; o = np.where(m, b * 0.45 + a * 0.55, b)
    return Image.fromarray(o.astype(np.uint8)), im
f, fr = sopra_rif('ren.png', 0, False, 'f'); b, br = sopra_rif('ren_retro.png', 180, True, 'b')
c = Image.new('RGB', (f.size[0] * 2, f.size[1] * 2), 'white'); c.paste(f, (0, 0)); c.paste(b, (f.size[0], 0)); c.paste(fr, (0, f.size[1])); c.paste(br, (f.size[0], f.size[1]))
c.save('capelli_sopra.png')
ims = [vista.render([(P, T, skin), (V, F, hair)], yaw=y, size=(360, 360), box=(-0.2, 0.2, 1.45, 1.85), smooth=True)[0] for y in (30, 90, 150, -60)]
c2 = Image.new('RGB', (1440, 360)); [c2.paste(im, (i * 360, 0)) for i, im in enumerate(ims)]; c2.save('capelli_giro.png')
print('done', round(time.time() - t0, 1))
