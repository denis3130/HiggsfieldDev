# anteprime di armi: python parti/armi_vista.py gruppo...
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, armi as AR, parti_io as IO, math
from vedi import vedi, incastri, matrici_posa, POSE, _carica_pose
pz = IO.leggi('armi'); alt = IO.altri('armi'); S = AR.S; t = lambda v: tuple(np.asarray(v, float)); N = {p.nome: p for p in pz}
def aggancia(pos):                                                        # viste legate agli assi della spada
    d = pos; return math.degrees(math.atan2(d[0], -d[1])), math.degrees(math.asin(d[2] / np.linalg.norm(d)))
def v(dirz, c, alto, nome): az, el = aggancia(dirz); return dict(az=az, el=el, centro=t(c), alto=alto, nome=nome)
for q in sys.argv[1:]:
    if q == 'spada':
        s = [p for p in pz if 'Spada' in p.W]
        vedi(s, 'prove/arm_spada.png', [v(AR.X, S(A_ := .38), 1.25, 'piatto'), v(AR.Z, S(.38), 1.25, 'filo'), v(AR.X + .4 * AR.Z + .5 * AR.Y, S(.02), .30, 'elsa sopra'), v(AR.X + .3 * AR.Z - .4 * AR.Y, S(-.05), .34, 'elsa sotto')], corpo=False, w=480, h=640)
        vedi(s, 'prove/arm_spada2.png', [v(AR.X + .25 * AR.Z, S(.20), .24, 'forte'), v(AR.X + .3 * AR.Z, S(.55), .24, 'medio'), v(-AR.X - .3 * AR.Z, S(.86), .28, 'punta'), v(AR.X - .4 * AR.Z - .6 * AR.Y, S(-.16), .14, 'pomo')], corpo=False, w=480, h=480)
    if q == 'giro': vedi(alt + pz, 'prove/arm_giro.png', [dict(az=a, el=4, centro=(0, 0, .98), alto=2.1, nome=str(a)) for a in (0, 40, 90, 135, 180, 225, 270, 315)], corpo=True, posa='in_piedi', w=460, h=640, colonne=4)
    if q == 'cinta': vedi(alt + pz, 'prove/arm_cinta.png', [dict(az=a, el=e, centro=(0, 0, .96), alto=.62, nome=str(a)) for a, e in ((0, 8), (45, 8), (90, 8), (135, 8), (180, 8), (225, 8), (270, 8), (315, 8))], corpo=True, posa=None, w=480, h=480, colonne=4)
    if q == 'pezzi':
        def c(n): V = N[n].V; return (V.min(0) + V.max(0)) / 2
        o = [N[k] for k in N if 'Spada' not in N[k].W]; vedi(o, 'prove/arm_pezzi.png', [dict(az=-55, el=8, centro=t(c('arm_borsa')), alto=.22, nome='borsa'), dict(az=-80, el=5, centro=t(c('arm_chiave')), alto=.20, nome='chiave'), dict(az=-135, el=5, centro=t(c('arm_spegnitoio')), alto=.40, nome='spegnitoio'), dict(az=-90, el=-5, centro=t(c('arm_spegnitoio')), alto=.40, nome='spegnitoio lato'), dict(az=155, el=8, centro=t(c('arm_cordino')), alto=.36, nome='cordino'), dict(az=80, el=5, centro=t(AR.FB + AR.FD * .14), alto=.42, nome='fodero alto'), dict(az=60, el=45, centro=t(AR.FB), alto=.24, nome='bocca'), dict(az=90, el=5, centro=t(AR.FB + AR.FD * .80), alto=.36, nome='puntale')], corpo=False, w=480, h=480, colonne=4)
    if q == 'pose':
        im = []
        for i, po in enumerate(('guardia', 'corsa', 'affondo', 'accovacciato', 'pesante_alto', 'capriola')): b = _carica_pose()[po].get('_bacino', [0, 1, 0]); c0 = (b[0], -b[2], b[1] - .08); im += vedi(alt + pz, None, [dict(az=a, el=8, centro=c0, alto=2.4, nome=f'{po} {a}') for a in (30, 200)], posa=po, w=420, h=460, ritorna=True)
        from vedi import foglio; foglio(im, 'prove/arm_pose.png', 6)
    if q == 'mano':
        for po in ('guardia', 'pesante_alto'):
            Mz = matrici_posa(po)['Spada']; R = Mz[:3, :3]; T = Mz[:3, 3]; vv = lambda d, c, a, n: v(R @ d, R @ c + T, a, n); X, Y, Z = AR.X, AR.Y, AR.Z; z = [p for p in alt if p.nome.startswith('bra') or p.nome.startswith('_')]; vedi(z + [p for p in pz if 'Spada' in p.W], f'prove/arm_mano_{po}.png', [vv(X, S(-.02), .34, 'x+'), vv(-X, S(-.02), .34, 'x-'), vv(Z, S(-.02), .34, 'z+'), vv(-Z, S(-.02), .34, 'z-')], posa=po, w=460, h=460)
    if q == 'nero': vedi(alt + pz, 'prove/arm_nero.png', [dict(az=a, el=4, centro=(0, 0, .98), alto=2.12, nome=str(a)) for a in (0, 90, 150, 180, 210, 270)], posa='in_piedi', nero=True, w=200, h=320, colonne=6)
    if q == 'incastri':
        n = {p.nome for p in pz}; al = IO.altri('armi')
        for r in incastri([p for p in al if p.nome[:3] in ('bus','sto','gam','bra')] + pz, (None, 'guardia', 'corsa')):
            if (r[1] in n) != (r[2] in n) and r[4] > 5 and not (r[0] == 'riposo' and 'bra' in r[1] + r[2]): print(r)
