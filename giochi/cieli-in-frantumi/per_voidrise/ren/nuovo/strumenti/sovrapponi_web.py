# sovrapponi_web.py: the drawing's contour (red) and inner outline (blue) over the front and back renders of a sheet
import numpy as np, massa4, sys
from PIL import Image, ImageDraw
A, SOLE, CX = 0.00122, 1490, 507
def fai(sheet, out):
    V = massa4.viste(); im = Image.open(sheet).convert('RGB')
    f = im.crop((720, 0, 1440, 600)); b = im.crop((2160, 0, 2880, 600))
    for img, nome, sgn in ((f, 'fronte', 1), (b, 'retro', -1)):
        d = ImageDraw.Draw(img)
        for poly, col in ((V[nome]['P'], (255, 0, 0)), (massa4.inviluppo(V[nome]), (0, 140, 255))):
            # back renders are drawn mirrored to front coordinates in the sheet? (yaw 180 box -x1..-x0): view x = -model x
            xy = [((sgn * x / A + CX - 330) * 2 if sgn > 0 else ((-x) / A + (690 - (CX - 330) - 330) + 0) * 2, (SOLE - y / A) * 2) for x, y in np.vstack([poly, poly[:1]])]
            d.line(xy, fill=col, width=1)
    c = Image.new('RGB', (1440, 600), 'white'); c.paste(f, (0, 0)); c.paste(b, (720, 0)); c.save(out)
if __name__ == '__main__':
    fai(sys.argv[1], sys.argv[2])
