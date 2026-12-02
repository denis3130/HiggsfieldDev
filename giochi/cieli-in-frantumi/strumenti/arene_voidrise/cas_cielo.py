from comune import *
P = carica('sfondo-cascata.png'); Hh, Ww = P.shape[:2]
cielo = np.load('cas_cielo2.npy'); sx = np.load('cas_sx.npy'); band = np.load('cas_band.npy'); fo = np.load('cas_foglie.npy')
props = cv2.dilate(np.maximum(sx, band), np.ones((5, 5), np.uint8))
zona = (cielo > 0.5) & (props < 0.5) & (fo < 0.5)
zona_f = zona.astype(np.float32)
BIANCO = np.array([0.985, 0.985, 0.995], np.float32)
h_, s_, v_ = hsv(P)
def stima(sig, soglie):
    peso = zona_f * (v_ > 0.45)
    for sg, so in zip(sig, soglie):
        S = cv2.GaussianBlur(push_pull(P, peso), (0, 0), sg)
        d = BIANCO[None, None] - S
        a = np.clip(((P - S) * d).sum(-1) / np.maximum((d * d).sum(-1), 1e-4), 0, 1)
        peso = zona_f * (a < so) * (v_ > 0.45)
    return S
S_liscio = stima([40, 32, 26, 20, 16, 12], [0.05, 0.04, 0.035, 0.03, 0.03, 0.03])
S_caldo = stima([18, 18, 14, 10], [0.06, 0.06, 0.06, 0.06])
yy, xx = np.mgrid[0:Hh, 0:Ww].astype(np.float32)
g = np.exp(-(((xx - 60) / 330) ** 2 + ((yy - 90) / 210) ** 2))
g = np.clip(g * 1.4, 0, 1)[..., None]
S = S_liscio * (1 - g) + S_caldo * g
np.save('cas_S.npy', S)
d = BIANCO[None, None] - S
a = np.clip(((P - S) * d).sum(-1) / np.maximum((d * d).sum(-1), 1e-4), 0, 1)
al = np.clip((a - 0.035) / 0.965, 0, 1) * zona_f
al = cv2.GaussianBlur(al, (0, 0), 0.6)
C = np.clip((P - (1 - al[..., None]) * S) / np.maximum(al[..., None], 1e-3), 0, 1)
rec = al[..., None] * C + (1 - al[..., None]) * S
err = np.abs(rec - P).sum(-1)
print('errore medio ricostr.', err[zona].mean(), ' >0.1:', (err[zona] > 0.1).mean())
np.save('cas_nuv_al.npy', al); np.save('cas_nuv_C.npy', C)
salva_png(np.concatenate([S[:300], np.repeat(al[:300, :, None], 3, -1)], 0), 'dbg_S_al.png')
