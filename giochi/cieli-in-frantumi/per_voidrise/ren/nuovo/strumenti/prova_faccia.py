import numpy as np, adatta, vista, faccia, forma
from PIL import Image
P, F, fb, Wt, names, T, J, gp = adatta.adatta()
# J is in MakeHuman space; the head joint after fitting:
Jh = {'head': T['head'][:3, :3] @ J['head'] + T['head'][:3, 3]}
Q = faccia.anime(P, F, fb, Jh)
T3 = vista.tris(F[fb]); col = np.array([0.98, 0.74, 0.53])
box = (-0.13, 0.13, 1.47, 1.76)
ims = []
for PP in (P, Q):
    for yaw in (0, 35, 90):
        ims.append(vista.render([(PP, T3, col)], yaw=yaw, size=(300, 340), box=box)[0])
c = Image.new('RGB', (900, 680)); [c.paste(im, ((i % 3) * 300, (i // 3) * 340)) for i, im in enumerate(ims)]; c.save('prova_faccia.png')
