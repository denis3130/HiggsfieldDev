# naso_tex.py: redraws the nose of a flat-colour face texture from a profile measured on a drawing: a dark line whose
# width and sideways drift are given along its length, and a shadow on one side of it whose outer edge is given the same
# way. Everything is drawn 4x larger and laid back as coverage over the old texture, so the rest of the image is left
# exactly as it was (no resampling outside the nose).
# The profile (where the line lies on the texture, the measured widths, the region to clear, the colours) lives in a
# JSON file next to the texture; measured from someone's drawing it stays with that drawing, local. This code is generic.
#   python3 naso_tex.py profile.json in.png out.png [preview.png]
# profile.json:
#   cima, punta      [x, y] texture px of the line's centre at t = 0 and t = 1
#   scala            texture px per drawing px across the line
#   spessore         [[t, w], ...] the line's width (drawing px) along it, t may run a little past 0 and 1
#   deriva           [[t, dx], ...] the line's centre moved sideways (drawing px, + toward image right)
#   ombra            [[t, d], ...] the shadow's outer edge, distance from the line's centre (drawing px)
#   lato             -1 for the shadow on the image's left, +1 on its right
#   pulisci          [x0, y0, x1, y1] the box cleared to skin first (the old nose)
#   pelle, colore_ombra, colore_linea   RGB
import sys, json, numpy as np
from PIL import Image, ImageDraw

K = 4    # supersampling

def interp(prof, t):
    a = np.array(prof, float)
    return np.interp(t, a[:, 0], a[:, 1], left=a[0, 1], right=a[-1, 1])

def ridisegna(img, P):
    a = np.asarray(img.convert('RGB')).astype(np.float64)
    H, W = a.shape[:2]
    p0, p1 = np.array(P['cima'], float), np.array(P['punta'], float)
    d = p1 - p0
    u = d / np.linalg.norm(d)
    n = np.array([u[1], -u[0]])
    if n[0] < 0: n = -n                                 # toward the image's right
    S = float(P['scala'])
    ts_l = np.array(P['spessore'], float)[:, 0]
    t_lo, t_hi = ts_l.min(), ts_l.max()
    ts = np.linspace(t_lo, t_hi, 400)

    def centro(t):
        return p0[None, :] + d[None, :] * t[:, None] + n[None, :] * (interp(P.get('deriva', [[0, 0]]), t) * S)[:, None]

    def maschera(poly):
        m = Image.new('L', (W * K, H * K), 0)
        ImageDraw.Draw(m).polygon([(float(x) * K, float(y) * K) for x, y in poly], fill=255)
        return np.asarray(m.resize((W, H), Image.BOX)).astype(np.float64) / 255.0

    # the shadow: from the line's centre out to its measured edge
    om = np.array(P['ombra'], float)
    to = np.linspace(om[:, 0].min(), om[:, 0].max(), 300)
    c = centro(to)
    fuori = c + (P.get('lato', -1) * interp(om, to) * S)[:, None] * n[None, :]
    m_ombra = maschera(list(map(tuple, fuori)) + list(map(tuple, c[::-1])))
    # the line: its two sides
    c = centro(ts)
    w = interp(P['spessore'], ts) * S * 0.5
    sx = c - w[:, None] * n[None, :]
    dx = c + w[:, None] * n[None, :]
    m_linea = maschera(list(map(tuple, sx)) + list(map(tuple, dx[::-1])))

    out = a.copy()
    x0, y0, x1, y1 = P['pulisci']
    out[y0:y1, x0:x1] = P['pelle']
    for m, col in ((m_ombra, P['colore_ombra']), (m_linea, P['colore_linea'])):
        out = out * (1 - m[..., None]) + np.array(col, float)[None, None, :] * m[..., None]
    return Image.fromarray(np.clip(np.round(out), 0, 255).astype(np.uint8))

if __name__ == '__main__':
    P = json.load(open(sys.argv[1]))
    im = Image.open(sys.argv[2])
    out = ridisegna(im, P)
    out.save(sys.argv[3])
    if len(sys.argv) > 4:
        x0, y0, x1, y1 = P['pulisci']
        box = (x0 - 60, y0 - 40, x1 + 80, y1 + 40)
        A = im.convert('RGB').crop(box); B = out.crop(box)
        c = Image.new('RGB', (A.width * 2 + 10, A.height), 'white'); c.paste(A, (0, 0)); c.paste(B, (A.width + 10, 0))
        c.resize((c.width * 2, c.height * 2), Image.LANCZOS).save(sys.argv[4])
    print('saved', sys.argv[3])
