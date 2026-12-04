import numpy as np, adatta, vista, sovrapponi
from PIL import Image
P, F, fb, Wt, names, T, J, gp = adatta.adatta(verbose=True)
T3 = vista.tris(F[fb]); used = np.unique(T3.ravel())
print('height', P[used,1].max().round(3))
col = np.array([0.95, 0.72, 0.52])
im = sovrapponi.sopra([(P, T3, col)], 'sopra1.png', 0.45)
ims = [vista.render([(P, T3, col)], yaw=y, size=(400, 760), box=(-0.55, 0.55, -0.02, 1.95))[0] for y in (90, 180)]
c = Image.new('RGB', (1024 // 2 + 800, 768), (255,255,255)); c.paste(Image.open('sopra1.png').resize((512, 768)), (0, 0)); c.paste(ims[0], (512, 4)); c.paste(ims[1], (912, 4)); c.save('prova_corpo2.png')
