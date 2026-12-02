import json
from comune import *
P = carica('sfondo-cascata.png'); Hh, Ww = P.shape[:2]
meta = json.load(open('cas_meta.json'))
at = meta['atlante']
h, s, v = hsv(P)
sx = np.load('cas_sx.npy'); dx = np.load('cas_dx.npy')
yy = np.mgrid[0:Hh, 0:Ww][0].astype(np.float32)
erba = ((h > 42) & (h < 115) & (s > 0.28) & (v > 0.3)).astype(np.float32)
# solo ciuffi bassi, non l'edera sulla colonna né la muffa della lanterna
zona = np.zeros((Hh, Ww), np.float32)
zona = np.maximum(zona, poligono(P.shape, [(150,600),(352,600),(352,728),(150,728)]))       # ciuffi a destra della colonna
zona = np.maximum(zona, poligono(P.shape, [(0,690),(150,690),(150,728),(0,728)]))           # piede della colonna
zona = np.maximum(zona, poligono(P.shape, [(1338,620),(1545,620),(1545,728),(1338,728)]))   # erba a sinistra della lanterna
zona = np.maximum(zona, poligono(P.shape, [(1640,640),(1672,640),(1672,728),(1640,728)]))   # erba a destra
roccia = poligono(P.shape, [(96,628),(232,622),(240,706),(96,706)])
erba = erba * zona * (1 - roccia) * np.maximum(sx, dx)
erba = cv2.dilate(erba, np.ones((5, 5), np.uint8))
alt = np.clip((725 - yy) / 70, 0, 1) ** 1.2          # 0 alla base, 1 in cima ai fili
w = cv2.GaussianBlur(erba * alt, (0, 0), 2.0)
AW, AH = at['W'], at['H']
EL, ER = 40, 64
we = np.concatenate([w[:, EL:0:-1], w, w[:, -2:-ER - 2:-1]], 1)     # come l'estensione a specchio dell'atlante
out = np.zeros((AH, AW), np.float32)
for nome in ['colonna', 'lanterna']:
    p = at[nome]
    out[p['ay']:p['ay'] + p['py1'] - p['py0'], p['ax']:p['ax'] + p['px1'] - p['px0']] = we[p['py0']:p['py1'], p['px0'] + EL:p['px1'] + EL]
out = cv2.resize(out, (AW // 2, AH // 2), interpolation=cv2.INTER_AREA)
out = np.clip(out / max(out.max(), 1e-3), 0, 1)
sz = salva_webp(np.repeat(out[..., None], 3, -1), 'cascata_vicino_erba.webp', q=90)
print('erba', sz)
