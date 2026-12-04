import numpy as np, time, adatta, vista, testa, fetta, confronta_testa
from PIL import Image
P, F, fb, Wt, names, T, J, gp = adatta.adatta(); T3 = vista.tris(F[fb])
V, Fm, info = testa.anime(P, T3, verbose=True)
np.savez('testa_mc.npz', V=V, F=Fm, zf=info['zf'], zt=info['zt'], W=info['W'])
col = np.array([0.98, 0.74, 0.53]); box2 = (-0.13, 0.13, 1.47, 1.76); ims = []
for PP, TT in ((P, T3), (V, Fm)):
    for yaw in (0, 35, 90):
        ims.append(vista.render([(PP, TT, col)], yaw=yaw, size=(300, 340), box=box2)[0])
c = Image.new('RGB', (900, 680)); [c.paste(im, ((i % 3) * 300, (i // 3) * 340)) for i, im in enumerate(ims)]; c.save('prova_sdf.png')
fetta.disegna([fetta.segmenti(V, Fm, 0, 0.0), fetta.segmenti(V, Fm, 0, 0.0258), fetta.segmenti(P, T3, 0, 0.0)], (-0.04, 0.20, 1.50, 1.72), 700).save('fetta_sdf.png')
confronta_testa.sopra([(V, Fm, col)], 'confronto_anime.png')
