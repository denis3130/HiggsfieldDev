# _linee.py: his drawing's dark lines (red) over the render (blue where dark), front and profile, with a grid in mm
import sys, os, numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); S = os.path.abspath(os.path.join(HERE, '..', '..'))
def sovra(ref, ren, box, conv, out, k=3):
    a = ref[box[1]:box[3], box[0]:box[2]]; b = ren[box[1]:box[3], box[0]:box[2]]
    da = a.sum(2) < 200; db = b.sum(2) < 200; mb = (b.sum(2) < 560) & ~db        # brown shadow in the render
    o = (b * 0.55 + 255 * 0.45).astype(np.uint8)
    o[mb] = (150, 200, 255); o[db] = (60, 90, 255); o[da] = (230, 30, 30); o[da & db] = (150, 0, 150)
    im = Image.fromarray(o).resize(((box[2] - box[0]) * k, (box[3] - box[1]) * k), Image.NEAREST); d = ImageDraw.Draw(im)
    for lab, col, row in conv(box, k):
        if col is not None: d.line([(col, 0), (col, im.size[1])], fill=(0, 170, 0)); d.text((col + 2, 2), lab, fill=(0, 120, 0))
        else: d.line([(0, row), (im.size[0], row)], fill=(255, 150, 0)); d.text((2, row + 2), lab, fill=(200, 100, 0))
    im.save(out); return im
def griglia_f(box, k, s=0.000545):
    out = []
    for xc in np.arange(-0.07, 0.071, 0.01): out.append(('%d' % round(xc * 1000), (302.5 + xc / s - box[0]) * k, None))
    for yc in np.arange(1.45, 1.63, 0.01): out.append(('%.2f' % yc, None, (377.5 - (yc - 1.6164) / s - box[1]) * k))
    return out
def griglia_p(box, k, s=0.000402):
    out = []
    for zc in np.arange(0.0, 0.16, 0.01): out.append(('%.2f' % zc, (445 - (zc - 0.026) / s - box[0]) * k, None))
    for yc in np.arange(1.45, 1.63, 0.01): out.append(('%.2f' % yc, None, (398 - (yc - 1.615) / s - box[1]) * k))
    return out
if __name__ == '__main__':
    tag = sys.argv[1] if len(sys.argv) > 1 else ''
    pf = np.asarray(Image.open(os.path.join(S, 'ren', 'lab', 'ref', 'ren_testa_3viste.png')).convert('RGB').crop((600, 0, 1200, 700))).astype(int)
    rf = np.asarray(Image.open(os.path.join(HERE, '_ow_fronte_0_0_1.png')).convert('RGB')).astype(int)
    pp = np.asarray(Image.open(os.path.join(S, 'ren2', 'rif_profilo.png')).convert('RGB')).astype(int)
    rp = np.asarray(Image.open(os.path.join(HERE, '_ow_prof_90_0_1.png')).convert('RGB')).astype(int)
    a = sovra(pf, rf, (130, 330, 470, 600), griglia_f, os.path.join(HERE, '_lf%s.png' % tag))
    b = sovra(pp, rp, (100, 430, 460, 700), griglia_p, os.path.join(HERE, '_lp%s.png' % tag))
    c = Image.new('RGB', (a.size[0] + b.size[0], max(a.size[1], b.size[1])), 'white'); c.paste(a, (0, 0)); c.paste(b, (a.size[0], 0))
    c = c.resize((c.size[0] * 2 // 3, c.size[1] * 2 // 3)); c.save(os.path.join(HERE, '_linee%s.png' % tag)); print(c.size)
