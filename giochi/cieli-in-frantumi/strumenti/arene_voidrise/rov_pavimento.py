import json
from comune import *
import geo
from pavimento import costruisci
P = carica('sfondo-rovine.png'); Hh, Ww = P.shape[:2]
h, s, v = hsv(P)
yy, xx = np.mgrid[0:Hh, 0:Ww].astype(np.float32)
# fili d'erba sfocati in primo piano (angoli in basso): via, si rifà il pavimento copiandolo di lato sulla stessa riga
verde = ((h > 55) & (h < 170) & (s > 0.3)).astype(np.float32)
zone = [([(0,780),(330,780),(330,941),(0,941)], 430), ([(1470,800),(1672,800),(1672,941),(1470,941)], -430)]
Q = P.copy()
for poly, sposta in zone:
    pm = poligono(P.shape, poly)
    m = cv2.dilate(verde * pm, np.ones((9, 9), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    m = np.clip(cv2.GaussianBlur(m, (0, 0), 4) * 1.6, 0, 1) * pm
    src = np.roll(P, sposta, axis=1)
    Q = Q * (1 - m[..., None]) + src * m[..., None]
salva_png(Q[700:941], 'dbg_rov_pav_pulito.png')
meta = costruisci(Q, None, 'rovine', y_bordo=722.0, z_b=-0.6, riga_fine=893.0, riga_banda=800.0, crop=(716, 941))
r_b = meta['r_b']; K = meta['K']
rs_gradino = r_b + (893.0 - 722.0) / K
meta['z_gradino'] = float(geo.punto_pavimento(geo.W / 2, rs_gradino)[2])
json.dump(meta, open('rov_pav.json', 'w'), indent=1, default=float)
print(json.dumps(meta, indent=1, default=float))
