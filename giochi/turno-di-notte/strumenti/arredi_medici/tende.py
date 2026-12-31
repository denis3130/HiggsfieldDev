"""Tende da corsia col binario: aperta (un telo da 2,1 m) e raccolta (0,45 m). La stoffa e' una texture che si ripete, le pieghe sono vere."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cv2
import numpy as np
from scipy import ndimage
import comune as c, pezzi as p, stoffa as s, superfici, esporta

ZB, TELO, H, PASSO = 2.25, 2.95, 1.86, .40  # quota del binario, larghezza della stoffa stesa, altezza, metri coperti dalla texture


def stoffa_ripetuta(lato=1024):
    """Texture che si ripete: tela di cotone verde acqua lavata tante volte."""
    n = lato; ry = np.arange(n) / n; V, U = np.meshgrid(ry[::-1], ry, indexing='ij'); f = superfici.immagine('Fabric060'); q = cv2.resize(f, (n // 2, n // 2), interpolation=cv2.INTER_AREA); q = np.tile(q, (2, 2, 1)); g = q.mean(2) / q.mean()
    def onda(seme, k):
        r = np.random.default_rng(seme).random((k, k)).astype(np.float32); r = np.tile(r, (3, 3)); a = cv2.resize(r, (3 * n, 3 * n), interpolation=cv2.INTER_CUBIC)[n:2 * n, n:2 * n]; return a - .5
    l = onda(1, 5) * .5 + onda(2, 11) * .3 + onda(3, 27) * .2; C = superfici.esa('#a6bfba')[None, None] * (1 + .55 * (g - 1) + .07 * l)[..., None]; C = C + (np.array([.80, .76, .64]) - C) * (np.clip(onda(4, 7) + .05, 0, 1) * .16)[..., None]
    nor = cv2.resize(superfici.immagine('Fabric060', 'NormalGL'), (n // 2, n // 2), interpolation=cv2.INTER_AREA); nor = np.tile(nor, (2, 2, 1)) * 2 - 1; h = l * 9 + onda(6, 60) * .45; gx, gy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, 1, 0) - np.roll(h, -1, 0); nor = np.stack([nor[..., 0] * .8 - gx * .5, nor[..., 1] * .8 - gy * .5, np.ones((n, n))], -1); nor /= np.linalg.norm(nor, axis=-1, keepdims=True)
    esporta.texture(np.clip(C, 0, 1), f'{c.ARREDI}/tenda_c.webp', n, 82); esporta.texture(nor * .5 + .5, f'{c.ARREDI}/tenda_n.webp', n, 82); return dict(colore='tenda_c.webp', normale='tenda_n.webp', ruvido=.94, metallo=0., doppio=True)


def cala(xs, onde, seme, fotogrammi, passo=.026, stretta=False):
    """Stoffa appesa ai ganci `xs`: parte gia' a onde e si assesta col peso. `stretta`: tenuta raccolta da quattro pareti invisibili, se no si apre a gonna."""
    rng = np.random.default_rng(seme); n = len(xs) - 1; amp = onde * (1 + rng.normal(0, .16, n)); U = np.linspace(0, 1, n + 1)
    def piega(x, y):
        u = min(.99999, max(0, x / TELO + .5)) * n; i = int(u); t = u - i; v = (H / 2 - y) / H; k = 1 + .30 * v * math.sin(i * 1.9 + seme) + .10 * v; X = xs[i] + (xs[i + 1] - xs[i]) * t; seg = 1 if i % 2 else -1; return (X + .012 * v * math.sin(i * 2.7 + 5 * v), seg * amp[i] * math.sin(math.pi * t) * (.55 + .45 * min(1, v * 6)) * k, ZB - .040 - H * v)
    nx = max(round(TELO / passo), n * 6) // n * n; o = s.telo(TELO, H, passo, mat='x', nome='tenda', piega=piega); g = o.vertex_groups.new(name='fermi'); uv = np.empty(len(o.data.loops) * 2, np.float32); o.data.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2) - 1000
    alti = {}
    for l in o.data.loops:
        if uv[l.index, 1] > H / 2 - 1e-3: alti[l.vertex_index] = uv[l.index, 0]
    for i in range(n + 1): u = (i / n - .5) * TELO; v = min(alti, key=lambda k: abs(alti[k] - u)); g.add([v], 1, 'REPLACE'); o.data.vertices[v].co = (xs[i], 0, ZB - .040)
    if stretta: x0, x1 = xs[0] - .045, xs[-1] + .045; m = (x0 + x1) / 2; O = [s.ostacolo(c.scatola(d, q_, 0, 1, 'x', nome='urto'), .003, 4) for d, q_ in (((x1 - x0 + .2, .1, 2.2), (m, -.150, 1.2)), ((x1 - x0 + .2, .1, 2.2), (m, .150, 1.2)), ((.1, .2, 2.2), (x0 - .05, 0, 1.2)), ((.1, .2, 2.2), (x1 + .05, 0, 1.2)))]
    s.stoffa(o, .30, 22, .55, 7, fermi='fermi', distanza=.002, distanza_se=.0035, aria=2.2, smorza=9, se=onde > .05 or True); s.simula([o], fotogrammi); a = s.ferma(o); [c.bpy.data.objects.remove(q_) for q_ in ([o, *O] if stretta else [o])]; return a


def binario(xs, x0, x1, lungo=2.2):
    ALLU, BIANCO = 'acciaio:#c9cbca|r=.38|graffi=.6', 'lucida:#dddcd2|r=.35'; P = [c.trave((-lungo / 2, 0, ZB), (lungo / 2, 0, ZB), .020, .028, .003, 2, ALLU, 'binario')]
    for q in (-1, 1): P.append(c.scatola((.012, .025, .033), (q * (lungo / 2 + .003), 0, ZB), .003, 1, BIANCO, nome='testata'))
    for x in (-.92, .92): P.append(c.tubo([(x, 0, ZB + .012), (x, 0, 3.24)], .0065, 8, mat=ALLU, nome='tirante', pezzo=.5)); P.append(c.scatola((.030, .030, .034), (x, 0, ZB + .002), .003, 1, 'vernice:#d9dad5', nome='morsetto'))
    for x in xs: P.append(c.scatola((.009, .012, .010), (x, 0, ZB - .018), .002, 1, BIANCO, nome='scorri')); P.append(c.tubo([(x, 0, ZB - .021), (x, .004, ZB - .030), (x, -.002, ZB - .041), (x, -.005, ZB - .034)], .0013, 4, mat=BIANCO, nome='gancio'))
    return P


def finisci(id_, alta, xs, tri, nota, solidi=()):
    """Stoffa leggera con UV ripetute + binario col suo atlante."""
    b = s.alleggerisci(alta, tri, 'stoffa'); uv = np.empty(len(b.data.loops) * 2, np.float32); L = b.data.uv_layers[0]; L.data.foreach_get('uv', uv); uv = (uv.reshape(-1, 2) - 1000 + [TELO / 2, H / 2]) / PASSO; L.data.foreach_set('uv', uv.astype(np.float32).ravel()); s.orlo(b, .003); b['mat'] = 'tenda'; b['normali'] = 1
    r = c.unisci(binario(xs, xs[0], xs[-1]), 'tenda_binario'); m = c.atlante(r, 'tenda_binario', 256, seme=31, margine=2) if id_ == 'tenda_aperta' else None; return b, r, m


def principale():
    c.pulisci(); tela = stoffa_ripetuta(); rng = np.random.default_rng(12); n = 22; xs = np.linspace(-1.04, 1.04, n + 1) + np.r_[0, rng.normal(0, .010, n - 1), 0]; (a,), = s.conserva('tenda_aperta', lambda: [[cala(xs, .049, 3, 55)]]); xr = np.linspace(.62, 1.04, n + 1) + np.r_[0, rng.normal(0, .002, n - 1), 0]; (b,), = s.conserva('tenda_raccolta', lambda: [[cala(xr, .060, 5, 60, .024, True)]])
    s1, r1, m = finisci('tenda_aperta', a, xs, 3000, ''); s1['normali'] = 1; M = {'tenda': tela, 'tenda_binario': m}; r1['mat'] = 'tenda_binario'; c.scrivi('tenda_aperta', [s1, r1], M, [], 'stoffa', 'telo di 2,1 m lungo x, orlo a 35 cm da terra, binario a 2,25 m; i tiranti salgono a 3,24 m (nelle stanze basse entrano nel controsoffitto); si attraversa')
    s2 = s.alleggerisci(b, 3000, 'stoffa'); uv = np.empty(len(s2.data.loops) * 2, np.float32); s2.data.uv_layers[0].data.foreach_get('uv', uv); s2.data.uv_layers[0].data.foreach_set('uv', ((uv.reshape(-1, 2) - 1000 + [TELO / 2, H / 2]) / PASSO).astype(np.float32).ravel()); s.orlo(s2, .003); s2['normali'] = 1; s2['mat'] = 'tenda'
    # stesso binario (stesse UV): cambiano solo i ganci, che scorrono in fondo
    r2 = c.copia(r1, nome='binario2'); me = r2.data; co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    sotto = co[:, 2] < ZB - .0125; i = np.abs(co[sotto, 0][:, None] - xs[None]).argmin(1); q = co[sotto]; ok = np.abs(q[:, 0] - xs[i]) < .010; q[ok, 0] += (xr - xs)[i[ok]]; co[sotto] = q; me.vertices.foreach_set('co', co.ravel()); me.update(); r2['mat'] = 'tenda_binario'; r2['normali'] = 1
    c.scrivi('tenda_raccolta', [s2, r2], M, [c.solido(.62, -.09, 0, 1.06, .09, 2.2)], 'stoffa', 'stessa tenda raccolta verso +x; stesso binario di 2,2 m, si affianca all\'altra')


if __name__ == '__main__': principale()
