# sovrapponi_web.py: the viewer's own render (three.js, orthographic, at the drawing's scale) next to and over his
# drawings: front (3-view sheet) and profile (his left side). Usage: python3 sovrapponi_web.py model.json out.png
import os, sys, subprocess, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); S = os.path.abspath(os.path.join(HERE, '..', '..'))
REF = os.path.join(S, 'ren', 'lab', 'ref'); A = os.path.join(HERE, '..', 'anteprima')
C = (0.0, 1.635, 0.03)
def gira(model, nome, yaw, orto, dim):
    env = dict(os.environ, THREE=os.path.join(HERE, '..', 'web', 'three.min.js'), ORTO=','.join('%.5f' % v for v in orto),
               DIM='%d,%d' % dim, CENTRO='%g,%g,%g' % C)
    out = os.path.join(HERE, '_ow_' + nome)
    subprocess.run(['node', '_calva.js', model, out, '%d:0:1' % yaw], cwd=A, env=env, check=True, capture_output=True)
    return Image.open(out + '_%d_0_1.png' % yaw).convert('RGB')
def tre(ref, ren, k=0.5):
    W, H = ref.size; c = Image.new('RGB', (W * 3, H), 'white')
    c.paste(ref, (0, 0)); c.paste(ren, (W, 0)); c.paste(Image.blend(ref, ren, k), (2 * W, 0)); return c
if __name__ == '__main__':
    model, out = sys.argv[1], sys.argv[2]
    # profile: rif_profilo.png 735x720, 0.402 mm/px, ear centre z 0.026 at col 445, eye row 398 at y 1.615
    s, E1 = 0.000402, 0.026
    z0 = E1 + 445 * s; z1 = E1 + (445 - 735) * s; ytop = 1.615 + 398 * s; ybot = 1.615 - (720 - 398) * s
    rp = gira(model, 'prof', 90, (-(z0 - C[2]), -(z1 - C[2]), ybot, ytop), (735, 720))
    pp = Image.open(os.path.join(S, 'ren2', 'rif_profilo.png')).convert('RGB')
    # front: ren_testa_3viste.png crop (600,0,1200,700), 0.545 mm/px, centre col 902.5, eye row 377.5 at 1.6164
    s2 = 0.000545
    x0 = (600 - 902.5) * s2; x1 = (1200 - 902.5) * s2; yt = 1.6164 + 377.5 * s2; yb = 1.6164 - (700 - 377.5) * s2
    rf = gira(model, 'fronte', 0, (x0, x1, yb, yt), (600, 700))
    pf = Image.open(os.path.join(REF, 'ren_testa_3viste.png')).convert('RGB').crop((600, 0, 1200, 700))
    a, b = tre(pf, rf), tre(pp, rp)
    k = a.size[1] / b.size[1]; b = b.resize((int(b.size[0] * k), a.size[1]))
    c = Image.new('RGB', (max(a.size[0], b.size[0]), a.size[1] * 2), 'white'); c.paste(a, (0, 0)); c.paste(b, (0, a.size[1]))
    c.save(out); print(out, c.size)
