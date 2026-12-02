from comune import *
from cas_maschere import P, P8
h, s, v = hsv(P)
FUORI_DX = [(1350,640),(1440,628),(1500,596),(1512,560),(1555,520),(1620,520),(1665,556),(1672,566),(1672,731),(1345,731)]
poly = poligono(P.shape, FUORI_DX)
nebbia = (h > 186) & (h < 214) & (s > 0.48) & (v > 0.76)
ogg = (~nebbia).astype(np.float32) * poly
ogg = cv2.morphologyEx(ogg, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats((ogg > 0.5).astype(np.uint8))
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] < 30: ogg[lab == i] = 0
# buchi piccoli dentro (non le finestre)
inv = (1 - ogg).astype(np.uint8) * (poly > 0.5).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(inv)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] < 12: ogg[lab == i] = 1
np.save('cas_dx.npy', ogg)
out = P8.copy()
cnts, _ = cv2.findContours((ogg > 0.5).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
cv2.drawContours(out, cnts, -1, (255,0,255), 1)
salva_png(out, 'dbg_cas_dx.png')
