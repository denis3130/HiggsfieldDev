# draws horizontal (or vertical) sections of several meshes in one PNG with PIL (no matplotlib here)
import numpy as np
from PIL import Image, ImageDraw
def tavola(sezioni, titoli, out, xl=(-0.06, 0.14), yl=(-0.002, 0.085), scala=3000, colonne=3):
    """sezioni: list of panels; each panel is a list of (points Nx2 [horizontal, vertical], rgb)"""
    W = int((xl[1] - xl[0]) * scala); H = int((yl[1] - yl[0]) * scala)
    righe = (len(sezioni) + colonne - 1) // colonne
    img = Image.new('RGB', (W * colonne, (H + 24) * righe), 'white'); d = ImageDraw.Draw(img)
    for k, (pan, tit) in enumerate(zip(sezioni, titoli)):
        ox = (k % colonne) * W; oy = (k // colonne) * (H + 24) + 24
        d.text((ox + 6, oy - 20), tit, fill='black')
        for g in np.arange(np.ceil(xl[0] / 0.01) * 0.01, xl[1], 0.01):
            gx = ox + (g - xl[0]) * scala; d.line([(gx, oy), (gx, oy + H)], fill=(225, 225, 225) if abs(g) > 1e-9 else (150, 150, 150))
        for g in np.arange(np.ceil(yl[0] / 0.01) * 0.01, yl[1], 0.01):
            gy = oy + H - (g - yl[0]) * scala; d.line([(ox, gy), (ox + W, gy)], fill=(225, 225, 225) if abs(g) > 1e-9 else (150, 150, 150))
        for pts, col in pan:
            for a, b in pts:
                px = ox + (a - xl[0]) * scala; py = oy + H - (b - yl[0]) * scala
                if ox <= px < ox + W and oy <= py < oy + H: d.ellipse([px - 1.2, py - 1.2, px + 1.2, py + 1.2], fill=col)
        d.rectangle([ox, oy, ox + W - 1, oy + H - 1], outline=(120, 120, 120))
    img.save(out)
