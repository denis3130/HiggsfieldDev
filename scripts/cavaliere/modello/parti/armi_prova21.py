"""passo laterale: chi buca le lame, quanto e dove, e anteprima. uso: armi_prova21.py uscita.png indice_variante"""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__))), os.path.dirname(os.path.abspath(__file__))]
import runpy, numpy as np
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'armi_prova20.py')).read(); src = src[:src.index("i = int(sys.argv[2]); q = fa(*VAR[i])")]; exec(compile(src, 'p20', 'exec'))
i = int(sys.argv[2]); q = fa(*VAR[i]); bus = [p for p in q if p.nome.startswith(('bus_falda', 'bus_scarsella', 'bus_panz'))]
for m, tt in (('StrafeR', np.linspace(0, .95, 9)), ('StrafeL', np.linspace(0, .95, 9))):
    for t in tt:
        MM = AM.matrici(m, float(t)); H = MM['Hips']; loc = lambda V: (V - H[:3, 3]) @ H[:3, :3]; Vg, Tg, cg = AM.maglia(gam, MM); Rg = Raggi(loc(Vg), Tg); hg = Rg.distanza(O, D, .42); Vb, Tb, cb = AM.maglia(bus, MM); Rb = Raggi(loc(Vb), Tb); db = Rb.distanza(O, D, .45); b = np.isfinite(hg) & (hg < db - .0005) & np.isfinite(db)
        if not b.any(): print(m, round(float(t), 2), 0); continue
        hh = Rg.sc.run(O.astype(np.float32), D.astype(np.float32), query='INTERSECT', output=1); k = np.where(b)[0]; chi = {}
        for j in k: chi.setdefault(gam[cg[hh['primID'][j]]].nome, []).append((int(np.degrees(A.ravel()[j])), float(Z.ravel()[j]), (db[j] - hg[j]) * 1000))
        print(m, round(float(t), 2), int(b.sum()), {n: f"{len(v)} celle, gradi {min(x[0] for x in v)}..{max(x[0] for x in v)}, z {min(x[1] for x in v):.2f}..{max(x[1] for x in v):.2f}, max {max(x[2] for x in v):.0f} mm" for n, v in chi.items()})
AM.viste([p for p in q if not p.nome.startswith('bus_cot')] + gam, [('StrafeR', .5, 0., 5.), ('StrafeR', .5, 45., 5.), ('StrafeR', .5, 315., 5.), ('StrafeR', .25, 45., 5.)], sys.argv[1], w=460, h=460, colonne=4, alto=.50, dz=-.10)
