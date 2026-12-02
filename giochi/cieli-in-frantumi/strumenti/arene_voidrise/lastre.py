# Campo delle fughe del pavimento (per i primi piani), con LO STESSO disegno del dipinto raddrizzato: per ogni punto
# la distanza con segno dalla fuga più vicina (0,5 = bordo della fuga). Lo shader lo taglia con l'antialias dello
# schermo, così le fughe restano nette a qualunque ingrandimento (come le scritte fatte con i campi di distanza),
# senza doppioni né fantasmi: il disegno è quello del dipinto.
import sys, os
from comune import *

def fughe(mondo, nome, soglia, kern=15, area_min=120, lato_min=24, r_px=4.0):
    lum = mondo[..., 0] * 0.3 + mondo[..., 1] * 0.59 + mondo[..., 2] * 0.11
    h, s, v = hsv(mondo)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kern, kern))
    bth = cv2.morphologyEx(lum, cv2.MORPH_CLOSE, k) - lum              # cose scure e strette: fughe e crepe
    f = (bth > soglia).astype(np.uint8)
    f[(h > 45) & (h < 120) & (s > 0.3) & (v > 0.3)] = 0              # l'erba resta colore
    f = cv2.morphologyEx(f, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(f)
    keep = np.zeros(n, bool)
    for i in range(1, n):
        x, y, w, hh, a = st[i]
        keep[i] = a >= area_min and max(w, hh) >= lato_min
    f = keep[lab].astype(np.uint8)
    dentro = cv2.distanceTransform(f, cv2.DIST_L2, 5)
    fuori = cv2.distanceTransform(1 - f, cv2.DIST_L2, 5)
    sd = np.where(f > 0, dentro - 0.5, -(fuori - 0.5))
    campo = np.clip(0.5 + sd / (2 * r_px), 0, 1)
    campo = cv2.GaussianBlur(campo.astype(np.float32), (0, 0), 0.6)
    Image.fromarray((campo * 255 + 0.5).astype(np.uint8)).convert('RGB').save(A + nome, 'WEBP', quality=92, method=6)
    ov = mondo.copy(); ov[f > 0] = ov[f > 0] * 0.3 + np.array([1.0, 0.0, 1.0]) * 0.7
    salva_png(ov, 'vis_' + nome.replace('.webp', '.png'))
    print(nome, 'fughe', round(float(f.mean()) * 100, 1), '%', os.path.getsize(A + nome), 'byte')

if __name__ == '__main__':
    for arena, soglia, area in [('cascata', 0.07, 120), ('rovine', 0.075, 90)]:
        mondo = np.asarray(Image.open(A + arena + '_pav_mondo.webp').convert('RGB')).astype(np.float32) / 255
        fughe(mondo, arena + '_pav_fughe.webp', soglia, area_min=area)
