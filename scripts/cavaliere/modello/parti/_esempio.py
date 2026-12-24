# Esempio di parte: bracciale sinistro in un pezzo modellato, con orli, ribattini, costola, due cinghie con fibbia. Guardalo e copia il metodo, non la forma.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np, lamiera as L, tela, ferramenta as FE
from lamiera import rad, liscio, campana, spigolo, curva
def costruisci():
    a = L.arti()['avambraccio']                                              # asse gomito -> polso; angolo 0 = dorso, +90 = davanti; t in metri dal gomito
    us = np.r_[np.linspace(0, .5, 10), np.linspace(.5, 1, 10)[1:]]; vs = np.r_[0, .03, np.linspace(.09, .92, 10), .97, 1]; U, V = np.meshgrid(us, vs)
    th = rad(-128 + 256 * U); t = .060 + (a.L - .060 - .020) * V - .016 * campana(U, .5, .20) * (1 - V)     # il bordo verso il gomito fa una punta al centro
    aria = curva([0, .12, .55, .9, 1], [.019, .012, .010, .010, .014])(V)                                     # svasato ai due capi
    r = np.maximum(a.raggio(th, t), .029) + aria + .006 * spigolo(U, .5, .20)                                   # costola viva sul dorso
    p = L.piastra(a.punto(th, t, r), sp=.0018, orlo=dict(su=.0030, giu=.0036, sx=0, dx=0), fuori=lambda P: a.A + a.a * ((P - a.A) @ a.a)[..., None], mat='acciaio', nome='es_bracciale').osso('LeftForeArm')
    T = tela.Tela(p); y0, y1 = p.metri[..., 1].min(), p.metri[..., 1].max(); x1 = p.metri[..., 0].max()          # coordinate in metri: x = 0 in mezzeria, y lungo il pezzo
    for s in (-1, 1): T.linea([(s * .022, y0 + .03), (s * .017, y1 - .02)], .0026, -.0011); [T.ribattino(s * (x1 - .011), y, .0036, mat='ottone') for y in (y0 + .040, y1 - .035)]
    out = [p]
    for i, q in enumerate((.085, .185)):                                                                          # cinghie: girano dietro, passano sotto i bordi della piastra
        g = lambda h, q=q: np.where(np.abs((h + np.pi) % (2 * np.pi) - np.pi) < rad(118), .0135, .006)
        C, N = FE.giro(a, q, 112, 248, .0065, 16); C, N = C, N; pz = FE.cinghia(C, N, .018, .0028, fibbia_a=.42, avanzo=.045, nome=f'es_cinghia{i}'); [x.osso('LeftForeArm') for x in pz]; out += pz
    return out
if __name__ == '__main__':
    from vedi import vedi, incastri; pz = costruisci(); print(sum(p.tri() for p in pz), 'triangoli'); c = (.45, -.12, 1.22)
    vedi(pz, 'prove/esempio.png', [dict(az=60, el=10, centro=c, alto=.42, nome='fuori'), dict(az=10, el=5, centro=c, alto=.42, nome='davanti'), dict(az=-60, el=5, centro=c, alto=.42, nome='dentro'), dict(az=170, el=10, centro=c, alto=.42, nome='dietro')], w=420, h=420); vedi(pz + [L.specchia(p) for p in pz], 'prove/esempio_pose.png', [dict(az=35, centro=(0, 0, 1.05), alto=2.1)], posa='guardia'); print(incastri(pz, (None, 'guardia'))[:5])
