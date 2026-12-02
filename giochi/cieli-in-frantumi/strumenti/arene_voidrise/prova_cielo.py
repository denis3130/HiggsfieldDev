from comune import *
P = carica('sfondo-cascata.png')
h, s, v = hsv(P)
R, G, B = P[..., 0], P[..., 1], P[..., 2]
blu = (B > R + 0.12) & (B > G + 0.02) & (h > 185) & (h < 250)
bianco = (v > 0.78) & (s < 0.32)
cielo = (blu | bianco).astype(np.uint8)
salva_png(np.stack([cielo*255]*3, -1).astype(np.uint8), 'cielo_colore.png')
