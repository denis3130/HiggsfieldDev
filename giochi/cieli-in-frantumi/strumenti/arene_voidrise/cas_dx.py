from comune import *
from cas_maschere import P, P8
h, s, v = hsv(P)
FUORI_DX = [(1350,640),(1440,628),(1500,596),(1512,560),(1555,520),(1620,520),(1665,556),(1672,566),(1672,731),(1345,731)]
x0, y0, x1, y1 = 1290, 470, 1672, 731
rough = poligono(P.shape, FUORI_DX)[y0:y1, x0:x1]
crop8 = np.ascontiguousarray(P8[y0:y1, x0:x1])
m = np.full(rough.shape, cv2.GC_BGD, np.uint8)
m[rough > 0.5] = cv2.GC_PR_FGD
for (a, b, c, d) in [(1562,600,1618,700),(1532,562,1648,584),(1580,532,1596,548),(1508,706,1660,728),(1545,645,1640,700)]:
    m[b-y0:d-y0, a-x0:c-x0] = cv2.GC_FGD
bgd = np.zeros((1, 65)); fgd = np.zeros((1, 65))
cv2.grabCut(cv2.cvtColor(crop8, cv2.COLOR_RGB2BGR), m, None, bgd, fgd, 10, cv2.GC_INIT_WITH_MASK)
loc = ((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)).astype(np.float32)
dx = np.zeros(P.shape[:2], np.float32); dx[y0:y1, x0:x1] = loc
# erba: verde-gialla dentro il poligono
erba = ((h > 45) & (h < 110) & (s > 0.3) & (v > 0.35)).astype(np.float32) * poligono(P.shape, FUORI_DX)
dx = np.maximum(dx, erba)
dx = cv2.morphologyEx(dx, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
np.save('cas_dx.npy', dx)
# foglie: togli quelle dentro i gruppi
fo = np.load('cas_foglie.npy'); sx = np.load('cas_sx.npy')
fo[(cv2.dilate(dx, np.ones((9,9),np.uint8)) > 0.5) | (sx > 0.5)] = 0
np.save('cas_foglie.npy', fo)
out = P8.copy()
for msk, col in [(dx, (255,0,255)), (fo, (255,0,0))]:
    cnts, _ = cv2.findContours((msk > 0.5).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    cv2.drawContours(out, cnts, -1, col, 1)
salva_png(out, 'dbg_cas_dx.png')
