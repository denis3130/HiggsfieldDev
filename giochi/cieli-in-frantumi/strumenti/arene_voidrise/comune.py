import numpy as np, cv2
from PIL import Image
A = '/home/user/HiggsfieldDev/giochi/cieli-in-frantumi/assets/arene_voidrise/'
SCR = '/tmp/claude-0/-home-user-HiggsfieldDev/e05d4f0f-04fb-5faf-93b7-38d83c8f1992/scratchpad/lv/'

def carica(nome, modo='RGB'):
    return np.asarray(Image.open(A + nome).convert(modo)).astype(np.float32) / 255.0

def salva_png(arr, nome):
    a = np.clip(arr * 255 + 0.5, 0, 255).astype(np.uint8) if arr.dtype != np.uint8 else arr
    Image.fromarray(a).save(SCR + nome)

def salva_webp(rgba, nome, q=85, dest=A):
    a = np.clip(rgba * 255 + 0.5, 0, 255).astype(np.uint8) if rgba.dtype != np.uint8 else rgba
    im = Image.fromarray(a)
    im.save(dest + nome, 'WEBP', quality=q, method=6, alpha_quality=90 if a.shape[-1] == 4 else 100, exact=False)
    import os
    return os.path.getsize(dest + nome)

def poligono(shape, punti, valore=1.0, sfuma=0):
    m = np.zeros(shape[:2], np.float32)
    cv2.fillPoly(m, [np.round(np.array(punti) * 8).astype(np.int32)], valore, lineType=cv2.LINE_AA, shift=3)
    if sfuma:
        m = cv2.GaussianBlur(m, (0, 0), sfuma)
    return m

def push_pull(img, peso, livelli=14):
    """Riempie dove peso ~ 0 con un'interpolazione liscia dai bordi (piramide spingi-tira)."""
    img = img.astype(np.float32); peso = np.clip(peso.astype(np.float32), 0, 1)
    due = img.ndim == 2
    if due: img = img[..., None]
    pir = []
    c = img * peso[..., None]; w = peso.copy()
    while True:
        pir.append((c, w))
        if min(c.shape[:2]) <= 2 or len(pir) >= livelli: break
        h2, w2 = max(1, (c.shape[0] + 1) // 2), max(1, (c.shape[1] + 1) // 2)
        c = cv2.resize(c, (w2, h2), interpolation=cv2.INTER_AREA)
        if c.ndim == 2: c = c[..., None]
        w = cv2.resize(w, (w2, h2), interpolation=cv2.INTER_AREA)
    cs, ws = pir[-1]
    media = cs.reshape(-1, cs.shape[-1]).sum(0) / max(float(ws.sum()), 1e-6)
    stima = np.where(ws[..., None] > 1e-6, cs / np.maximum(ws[..., None], 1e-6), media[None, None])
    for c, w in reversed(pir[:-1]):
        su = cv2.resize(stima, (c.shape[1], c.shape[0]), interpolation=cv2.INTER_LINEAR)
        if su.ndim == 2: su = su[..., None]
        k = np.clip(w * 4.0, 0, 1)[..., None]
        val = np.where(w[..., None] > 1e-6, c / np.maximum(w[..., None], 1e-6), su)
        stima = val * k + su * (1 - k)
    out = img * peso[..., None] + stima * (1 - peso[..., None])
    return out[..., 0] if due else out

def sbava(rgb, alfa, soglia=0.02):
    """Porta il colore dentro le zone trasparenti (niente aloni scuri ai bordi col filtro bilineare)."""
    return push_pull(rgb, (alfa > soglia).astype(np.float32))

def hsv(rgb):
    h = cv2.cvtColor((rgb * 255).astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
    return h[..., 0] * 2, h[..., 1] / 255, h[..., 2] / 255

def riempi_dettaglio(img, visibile, donatori, sig=5.0, forza=1.0):
    """Riempie i buchi (visibile < 0.5) con colori lisci (spingi-tira) più il dettaglio fine di un donatore.
    donatori: lista di (maschera_zona, funzione (yy, xx) -> (ys, xs)) che dice da dove copiare il dettaglio."""
    vis = visibile.astype(np.float32)
    liscio = push_pull(img, vis)
    liscio = cv2.GaussianBlur(liscio, (0, 0), 2.0) * (1 - vis[..., None]) + liscio * vis[..., None]
    alto = img - cv2.GaussianBlur(img, (0, 0), sig)
    Hh, Ww = vis.shape
    yy, xx = np.mgrid[0:Hh, 0:Ww].astype(np.float32)
    dett = np.zeros_like(img)
    for zona, mappa in donatori:
        ys, xs = mappa(yy, xx)
        ys = np.clip(ys, 0, Hh - 1).astype(np.float32); xs = np.clip(xs, 0, Ww - 1).astype(np.float32)
        d = cv2.remap(alto, xs, ys, cv2.INTER_LINEAR)
        dett = dett + d * zona[..., None]
    buco = 1 - vis
    k = cv2.GaussianBlur(buco, (0, 0), 3.0)[..., None]
    return np.clip(liscio + dett * forza * k * buco[..., None], 0, 1)

def riempi_copia(img, visibile, donatori, sig=10.0, sfuma=45.0):
    """Riempie i buchi copiando per intero il dipinto da un donatore (per esempio a specchio): vicino al bordo del
    buco il colore medio si raccorda con quello attorno (spingi-tira), lontano resta il donatore com'è."""
    vis = visibile.astype(np.float32)
    Hh, Ww = vis.shape
    liscio = push_pull(img, vis)
    yy, xx = np.mgrid[0:Hh, 0:Ww].astype(np.float32)
    don = np.zeros_like(img)
    for zona, mappa in donatori:
        ys, xs = mappa(yy, xx)
        ys = np.clip(ys, 0, Hh - 1).astype(np.float32); xs = np.clip(xs, 0, Ww - 1).astype(np.float32)
        d = cv2.remap(img, xs, ys, cv2.INTER_LINEAR)
        don = don + d * zona[..., None]
    dist = cv2.distanceTransform((vis < 0.5).astype(np.uint8), cv2.DIST_L2, 5)
    wb = np.exp(-dist / sfuma)[..., None]
    corr = cv2.GaussianBlur(liscio, (0, 0), sig) - cv2.GaussianBlur(don, (0, 0), sig)
    fill = np.clip(don + corr * wb, 0, 1)
    k = cv2.GaussianBlur(1 - vis, (0, 0), 1.5)[..., None]
    k = np.clip(k * (1 - vis[..., None]) + (1 - vis[..., None]) * 0, 0, 1)
    return img * vis[..., None] + fill * (1 - vis[..., None])
