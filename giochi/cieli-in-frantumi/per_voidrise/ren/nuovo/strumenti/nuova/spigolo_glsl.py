# spigolo_glsl.py: the jaw's edge for the page's shader. mento.py (and mascella.py before it) give the edge as a few
# points (|x|, height, depth) joined by monotone cubic pieces (PCHIP); the shader needs the same curve, so here the
# pieces are written out as GLSL Hermite segments (yV: height of the V by |x|, zE: depth of the edge by |x|) and put
# in the page in place of the old ones, with the constants of yBordo (the edge seen from the side) that follow from
# the edge's ends.
#   python3 spigolo_glsl.py param.json page.html
import sys, json, re, numpy as np
from scipy.interpolate import PchipInterpolator

def funzione(nome, X, Y, dopo):
    m = PchipInterpolator(X, Y).derivative()(X)
    righe = ['float %s(float a) {' % nome]
    for i in range(len(X) - 1):
        cond = 'if' if i == 0 else 'else if'
        righe.append('  %s (a < %.6f) return herm(a, %.6f, %.6f, %.6f, %.6f, %.6f, %.6f);'
                     % (cond, X[i + 1], X[i], X[i + 1], Y[i], Y[i + 1], m[i], m[i + 1]))
    righe.append('  return %s;' % dopo)
    righe.append('}')
    return '\n'.join(righe)

def glsl(X, Y, Z, salita=3.0):
    yv = funzione('yV', X, Y, '%.6f + (a - %.6f) * %.1f' % (Y[-1], X[-1], salita))
    ze = funzione('zE', X, Z, '%.6f' % Z[-1])
    return yv, ze

def sostituisci(html, nome, nuovo):
    i = html.index('float %s(float a) {' % nome); j = html.index('\n}', i) + 2
    return html[:i] + nuovo + html[j:]

if __name__ == '__main__':
    par = json.load(open(sys.argv[1])); f = sys.argv[2]
    b = par['bordo']; X, Y, Z = (np.array(b[k], float) for k in ('x', 'y', 'z'))
    html = open(f).read()
    yv, ze = glsl(X, Y, Z)
    html = sostituisci(html, 'yV', yv); html = sostituisci(html, 'zE', ze)
    # yBordo: in front of the chin the V's bottom; behind the jaw's corner the corner's height; between, a bisection
    i = html.index('float yBordo(float z) {'); j = html.index('\n}', i) + 2
    html = html[:i] + ('float yBordo(float z) {\n  if (z >= %.4f) return yV(0.0);\n  if (z < %.4f) return %.4f;\n'
                       '  float lo = 0.0; float hi = %.4f;\n'
                       '  for (int i = 0; i < 12; i++) { float m = 0.5 * (lo + hi); if (zE(m) > z) lo = m; else hi = m; }\n'
                       '  return yV(0.5 * (lo + hi));\n}' % (Z[0], Z[-1], Y[-1], X[-1])) + html[j:]
    open(f, 'w').write(html)
    print('edge written: %d pieces, chin y %.4f z %.4f, corner |x| %.4f y %.4f z %.4f' % (len(X) - 1, Y[0], Z[0], X[-1], Y[-1], Z[-1]))
