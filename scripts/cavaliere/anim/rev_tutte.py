# rev_tutte.py (animatore revisore): lancia rev_film.mjs su tutte le mosse (o su quelle date), 3 lavori insieme.
#   ../umano/v/bin/python anim/rev_tutte.py <prefisso> [cavaliere|nemico|mossa,mossa...] [viste] [riquadri]   (MODELLI / NEMICO nell'ambiente)
import sys, os, json, subprocess, math
CAV = '../cav'; os.chdir(CAV)
D = {}
for g in ('passi', 'leggeri', 'pesanti', 'fuoco', 'schivate', 'spento'): D.update({n: (v['durata'], v['loop'], g) for n, v in json.load(open(f'ws/mosse/{g}.json')).items()})
pre, quali = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else 'cavaliere'); viste = [float(x) for x in (sys.argv[3] if len(sys.argv) > 3 else '3.14,1.57').split(',')]; N = int(sys.argv[4]) if len(sys.argv) > 4 else 16
L = [n for n in D if D[n][2] != 'spento' and not n.startswith('Visiera')] if quali == 'cavaliere' else [n for n in D if D[n][2] == 'spento'] if quali == 'nemico' else quali.split(',')
el = []
for n in L:
    d, loop, g = D[n]; dt = max(1 / 60, round((d if loop else d + .12) / (N if loop else N - 1) * 60) / 60); el.append(dict(m=n, viste=viste, dt=round(dt, 4), n=N, dist=float(os.environ.get('DIST', 3.9)), alto=float(os.environ.get('ALTO', .92)), **({'da': .3} if loop and d < 1.3 else {})))
k = int(os.environ.get('INSIEME', 3)); pr = [subprocess.Popen(['banco/turno.sh', 'node', 'anim/rev_film.mjs', pre, json.dumps(el[i::k]), os.environ.get('LATO', '300'), os.environ.get('ALTEZZA', '380')], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) for i in range(k) if el[i::k]]
for p in pr: print(p.communicate()[0][-700:])
