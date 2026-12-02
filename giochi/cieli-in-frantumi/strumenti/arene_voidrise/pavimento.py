import json, sys
from comune import *
import geo

def mappa_righe(r_b, y_bordo):
    K = (geo.H - y_bordo) / (geo.H - r_b)
    return K

def z_da_riga_schermo(rs):
    return geo.punto_pavimento(geo.W / 2, rs)[2]

def riga_pittura(z, x=0.0, r_b=None, y_bordo=None, K=None):
    px, rs = geo.proietta([x, 0.0, z])
    return px, y_bordo + (rs - r_b) * K

def costruisci(P, pulito, nome, y_bordo, z_b, riga_fine, riga_banda, X=10.0, TW=2048, TH=768, crop=(None, None)):
    """P: dipinto pulito (H,W,3). Restituisce i metadati e salva striscia proiettata + texture del mondo."""
    r_b = geo.riga_pavimento(z_b)
    K = (geo.H - y_bordo) / (geo.H - r_b)
    rs_fine = r_b + (riga_fine - y_bordo) / K
    rs_banda = r_b + (riga_banda - y_bordo) / K
    z_f = z_da_riga_schermo(rs_fine)
    z_band = z_da_riga_schermo(rs_banda)
    # striscia proiettata (righe del dipinto)
    c0, c1 = crop
    c0 = c0 if c0 is not None else int(np.floor(y_bordo)) - 6
    c1 = c1 if c1 is not None else int(np.ceil(riga_fine)) + 8
    striscia = P[c0:c1]
    sz1 = salva_webp(striscia, nome + '_pav_dipinto.webp', q=92)
    # texture del mondo: x in [-X, X], z in [z_b, z_f]
    xs = np.linspace(-X, X, TW, endpoint=False) + X / TW
    zs = np.linspace(z_f, z_b, TH, endpoint=False) - (z_f - z_b) / TH / 2   # riga 0 = z_f? no: in alto della texture metto z_b
    zs = np.linspace(z_b, z_f, TH, endpoint=False) + (z_f - z_b) / TH / 2
    XX, ZZ = np.meshgrid(xs, zs)
    pts = np.stack([XX, np.zeros_like(XX), ZZ], -1).reshape(-1, 3)
    d = pts - geo.C0
    zc = d @ geo.f
    nx = (d @ geo.r) / zc / (geo.t * geo.A)
    ny = (d @ geo.u) / zc / geo.t
    px = (nx + 1) / 2 * geo.W
    rs = (1 - ny) / 2 * geo.H
    rp = y_bordo + (rs - r_b) * K
    # specchio fuori dal dipinto in x
    px = np.where(px < 0, -px, px)
    px = np.where(px > geo.W - 1, 2 * (geo.W - 1) - px, px)
    px = np.clip(px, 0, geo.W - 1)
    rp = np.clip(rp, y_bordo, geo.H - 1)
    mx = px.reshape(TH, TW).astype(np.float32); my = rp.reshape(TH, TW).astype(np.float32)
    # campiona con un po' di antialias (il dipinto in fondo è compresso)
    mondo = cv2.remap(P, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    mondo = np.clip(mondo, 0, 1)
    # nella texture: riga 0 = z_b (dietro). Con flipY di three.js v=1 in alto -> v = (z_f - z)/(z_f - z_b)
    sz2 = salva_webp(mondo, nome + '_pav_mondo.webp', q=90)
    meta = dict(r_b=r_b, K=K, y_bordo=y_bordo, z_b=z_b, z_f=z_f, z_banda=z_band, riga_fine=riga_fine, riga_banda=riga_banda,
                striscia=dict(file=nome + '_pav_dipinto.webp', r0=c0, r1=c1, size=sz1),
                mondo=dict(file=nome + '_pav_mondo.webp', X=X, size=sz2, W=TW, H=TH))
    return meta

if __name__ == '__main__':
    P = carica('sfondo-cascata.png')
    sx = np.load('cas_sx.npy'); dx = np.load('cas_dx.npy')
    Q = P.copy()
    # l'erba degli oggetti che copre il bordo del pavimento: specchia il pavimento vicino
    for (m, asse) in [(sx, 352), (dx, 1338)]:
        mm = cv2.dilate((m > 0.5).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        ys, xs_ = np.where(mm[715:760])
        for y, x in zip(ys + 715, xs_):
            if y < 724: continue
            xm = 2 * asse - x
            if 0 <= xm < geo.W: Q[y, x] = P[y, xm]
    meta = costruisci(Q, None, 'cascata', y_bordo=725.5, z_b=-0.6, riga_fine=884.0, riga_banda=768.0, crop=(719, 941))
    json.dump(meta, open('cas_pav.json', 'w'), indent=1, default=float)
    print(json.dumps(meta, indent=1, default=float))
    salva_png(Q[700:941], 'dbg_pav_pulito.png')
