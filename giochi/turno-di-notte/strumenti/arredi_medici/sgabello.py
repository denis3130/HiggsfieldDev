"""Sgabello da ambulatorio: seduta imbottita tonda, pistone, base a cinque razze su ruote."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import comune as c, pezzi as p

c.pulisci(); P = []; NERO, CROMO = 'vinile:#24262b|foto=Leather026|r=.42', 'cromo|ruggine=.3'
H = .445  # sotto della seduta
P.append(c.tornio([(.05, .000), (.150, .000), (.168, .004), (.176, .014), (.1775, .030), (.1765, .034), (.1795, .0365), (.1795, .0405), (.1765, .043), (.1770, .052), (.171, .066), (.155, .0745), (.120, .079), (.06, .081), (0, .0815)], (0, 0, H), lati=36, mat=NERO, nome='seduta', tappi=False))
P.append(c.tornio([(.0, -.004), (.060, -.004), (.150, -.003), (.158, .001), (.150, .004)], (0, 0, H), lati=24, mat='vernice:#2a2b2d|r=.5', nome='piatto', k=.6))
P.append(c.scatola((.16, .11, .022), (0, 0, H - .015), .006, 1, 'vernice:#2a2b2d|r=.5', nome='piastra', k=.7))
P.append(c.tubo([(.03, -.02, H - .014), (.12, -.05, H - .016), (.175, -.075, H - .022)], .0042, 7, .03, mat=CROMO, nome='leva')); P.append(c.sfera(.011, (.178, -.076, H - .0225), 'lucida:#1d1e20|r=.3', 10, 6, (1.5, 1, .8)))
P.append(c.tubo([(0, 0, .26), (0, 0, H - .02)], .014, 14, mat='cromo|r=.07|ruggine=.1', nome='pistone'))
P.append(c.tornio([(.026, .115), (.027, .118), (.027, .262), (.024, .266), (.015, .267)], lati=18, mat='lucida:#1f2022|r=.32', nome='camicia'))
P.append(c.tornio([(.024, .078), (.036, .080), (.040, .086), (.040, .112), (.036, .120), (.026, .124)], lati=18, mat=CROMO, nome='mozzo'))
L, R0 = .285, .034
for i in range(5):
    a = 90 + 72 * i
    raz = c.scatola((L - R0, .046, .030), ((L + R0) / 2, 0, 0), .005, 2, CROMO, nome='razza', taper=lambda v: (v.x, v.y * (1.0 - .30 * (v.x / (L - R0) + .5)) * (1.0 if v.z < 0 else .74), v.z * (1.0 - .32 * (v.x / (L - R0) + .5)))); c.sposta(raz, (0, 0, .102), (0, 3.2, 0)); c.sposta(raz, rot=(0, 0, a)); P.append(raz)
    x, y = L * math.cos(math.radians(a)), L * math.sin(math.radians(a)); P.append(c.sposta(p.ruota_doppia(.027, gambo=.03, lati=12, giro=[20, 140, 75, 250, 310][i]), (x * .965, y * .965, 0)))
ob = c.unisci(P, 'sgabello'); mat = c.atlante(ob, 'sgabello', 1024, seme=3)
c.scrivi('sgabello', [ob], {'sgabello': mat}, [c.solido(-.17, -.17, 0, .17, .17, .52)], 'stoffa', 'gira e scorre; seduta a 52 cm', mobile=False)
