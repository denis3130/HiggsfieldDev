# tratti_tex.py: draws flat-colour shapes onto one region of a texture: polygons, and strokes whose width changes along
# them, with round ends. Everything is drawn 8x larger and laid back as coverage, so the rest of the image is left exactly
# as it was (no resampling outside the shapes and the boxes cleared first).
# The shapes live in a JSON file, in units of your choice mapped linearly to texture pixels; measured from someone's
# drawing that file stays with the drawing, local. This code is generic.
#   python3 tratti_tex.py forme.json in.png out.png [preview.png]
# forme.json:
#   mappa     [ax, bx, ay, by]   texture px = (ax * X + bx, ay * Y + by); default [1, 0, 1, 0] (texture px already)
#   pulisci   [[X0, Y0, X1, Y1], ...]   boxes filled with 'pelle' before drawing (the old marks)
#   schiarisci  [[X0, Y0, X1, Y1], ...]   boxes where only what is darker than 'pelle' goes back to it (an old mark goes,
#             a lighter glow around it stays)
#   pelle     RGB
#   forme     drawn in order, each {"tipo": "poligono", "punti": [[X, Y], ...], "colore": RGB}
#                                or {"tipo": "tratto", "punti": [[X, Y, w], ...], "colore": RGB}   (w: full width, same units)
import sys, json, math, numpy as np
from PIL import Image, ImageDraw

K = 8    # supersampling

def carica(P):
    ax, bx, ay, by = P.get('mappa', [1, 0, 1, 0])
    s = math.sqrt(abs(ax * ay))
    tx = lambda X, Y: (ax * X + bx, ay * Y + by)
    return tx, s

def maschera(forma, tx, s, box):
    # coverage of one shape over the box (x0, y0, x1, y1) of texture px
    x0, y0, x1, y1 = box
    m = Image.new('L', ((x1 - x0) * K, (y1 - y0) * K), 0); d = ImageDraw.Draw(m)
    loc = lambda p: ((p[0] - x0) * K, (p[1] - y0) * K)
    if forma['tipo'] == 'poligono':
        d.polygon([loc(tx(*p[:2])) for p in forma['punti']], fill=255)
    else:
        pts = [(np.array(tx(p[0], p[1]), float), p[2] * s * 0.5) for p in forma['punti']]
        for (a, ra), (b, rb) in zip(pts[:-1], pts[1:]):
            u = b - a; n = np.linalg.norm(u)
            if n > 1e-9:
                v = np.array([-u[1], u[0]]) / n
                d.polygon([loc(a + v * ra), loc(b + v * rb), loc(b - v * rb), loc(a - v * ra)], fill=255)
        for c, r in pts:
            if r > 0:
                (cx, cy), rr = loc(c), r * K
                d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=255)
    return np.asarray(m.resize((x1 - x0, y1 - y0), Image.BOX)).astype(np.float64) / 255.0

def disegna(img, P):
    a = np.asarray(img.convert('RGB')).astype(np.float64)
    H, W = a.shape[:2]
    tx, s = carica(P)
    out = a.copy()
    for (X0, Y0, X1, Y1) in P.get('pulisci', []):
        (u0, v0), (u1, v1) = tx(X0, Y0), tx(X1, Y1)
        u0, u1 = sorted((u0, u1)); v0, v1 = sorted((v0, v1))
        out[int(round(v0)):int(round(v1)), int(round(u0)):int(round(u1))] = P['pelle']
    for (X0, Y0, X1, Y1) in P.get('schiarisci', []):
        (u0, v0), (u1, v1) = tx(X0, Y0), tx(X1, Y1)
        u0, u1 = sorted((u0, u1)); v0, v1 = sorted((v0, v1))
        sl = (slice(int(round(v0)), int(round(v1))), slice(int(round(u0)), int(round(u1))))
        out[sl] = np.maximum(out[sl], np.array(P['pelle'], float)[None, None, :])
    for f in P['forme']:
        xs, ys = [], []
        for p in f['punti']:
            u, v = tx(p[0], p[1]); r = (p[2] * s * 0.5 if len(p) > 2 else 0) + 2
            xs += [u - r, u + r]; ys += [v - r, v + r]
        box = (max(0, int(min(xs))), max(0, int(min(ys))), min(W, int(math.ceil(max(xs)))), min(H, int(math.ceil(max(ys)))))
        m = maschera(f, tx, s, box)
        x0, y0, x1, y1 = box
        sub = out[y0:y1, x0:x1]
        out[y0:y1, x0:x1] = sub * (1 - m[..., None]) + np.array(f['colore'], float)[None, None, :] * m[..., None]
    return Image.fromarray(np.clip(np.round(out), 0, 255).astype(np.uint8))

if __name__ == '__main__':
    P = json.load(open(sys.argv[1]))
    im = Image.open(sys.argv[2])
    out = disegna(im, P)
    out.save(sys.argv[3])
    if len(sys.argv) > 4:
        tx, s = carica(P)
        us, vs = [], []
        for f in P['forme']:
            for p in f['punti']:
                u, v = tx(p[0], p[1]); us.append(u); vs.append(v)
        box = (int(min(us)) - 30, int(min(vs)) - 30, int(max(us)) + 30, int(max(vs)) + 30)
        A = im.convert('RGB').crop(box); B = out.crop(box)
        c = Image.new('RGB', (A.width * 2 + 10, A.height), 'white'); c.paste(A, (0, 0)); c.paste(B, (A.width + 10, 0))
        c.resize((c.width * 3, c.height * 3), Image.NEAREST).save(sys.argv[4])
    print('saved', sys.argv[3])
