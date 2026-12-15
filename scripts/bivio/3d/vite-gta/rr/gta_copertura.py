#!/usr/bin/env python3
# gta_copertura.py [film]: controlla che le inquadrature del film GTA coprano tutti i secondi, senza buchi né sovrapposizioni strane,
# che nessuna duri troppo, e che ogni frase della voce abbia almeno un cambio di inquadratura vicino. Non disegna niente (prova a vuoto).
# Uso (dalla cartella di lavoro):  python3 rr/gta_copertura.py [vite-gta]
import json, re, subprocess, sys, os
FILM = sys.argv[1] if len(sys.argv) > 1 else 'vite-gta'
AQ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
out = subprocess.run(['node', 'rr/render.mjs', '--film', FILM, '--format', '16x9', '--fps', '30', '--workers', '1', '--secco', '0:1'], cwd=AQ, capture_output=True, text=True)
txt = out.stdout + out.stderr
m = re.search(r'INQUADRATURE (\d+) (\[.*\])', txt)
if not m:
    print('nessuna riga INQUADRATURE: il film non parte?\n' + txt[-1500:]); sys.exit(2)
sh = json.loads(m.group(2)); n = int(m.group(1))
errs = [l for l in txt.splitlines() if ('rror' in l or 'ERRORE' in l or '404' in l or '[page]' in l) and 'INQUADRATURE' not in l and not l.startswith('prova a vuoto')]
FINE = json.load(open(os.path.join(AQ, FILM, 'film.json')))['duration']
print(f'{n} inquadrature, film di {FINE:.1f} s')
if errs: print('ERRORI nel caricamento:\n  ' + '\n  '.join(errs[:12]))
sh.sort(key=lambda x: x[0])
problemi = []
if not sh: print('nessuna inquadratura'); sys.exit(1)
if sh[0][0] > 0.05: problemi.append(f'il film comincia a {sh[0][0]:.2f} s senza inquadratura')
for i, (a, b, s) in enumerate(sh):
    if b <= a: problemi.append(f'inquadratura {i} ({s}) con b<=a: {a}–{b}')
    nxt = sh[i + 1][0] if i + 1 < len(sh) else FINE
    if nxt - b > 0.08: problemi.append(f'buco di {nxt - b:.2f} s dopo {b:.2f} (set {s}): si vede la fine dell\'inquadratura {i} tenuta ferma')
    if b - nxt > 0.08 and i + 1 < len(sh): problemi.append(f'inquadratura {i} ({a:.2f}–{b:.2f}, {s}) tagliata dalla successiva che parte a {nxt:.2f}')
    if nxt - a > 8: problemi.append(f'inquadratura {i} lunga {nxt - a:.1f} s ({a:.1f}–{nxt:.1f}, {s})')
    if nxt - a < 0.8 and i + 1 < len(sh): problemi.append(f'inquadratura {i} cortissima {nxt - a:.2f} s a {a:.1f} ({s})')
if sh[-1][1] < FINE - 0.1: problemi.append(f'l\'ultima inquadratura finisce a {sh[-1][1]:.2f} s, il film dura {FINE:.1f}')
durate = [(sh[i + 1][0] if i + 1 < len(sh) else FINE) - a for i, (a, b, s) in enumerate(sh)]
durate_o = sorted(durate)
if durate_o: print(f'durata mediana {durate_o[len(durate_o) // 2]:.1f} s, minima {durate_o[0]:.1f}, massima {durate_o[-1]:.1f}')
# ogni frase della voce deve avere un cambio di inquadratura (o una inquadratura in corso con movimento) entro la frase
P = json.load(open(os.path.join(AQ, FILM, 'assets', 'parole.json')))
frasi = []; ini = None
for w in P:
    if ini is None: ini = w[0]
    if re.search(r'[.?!…]["»”]?$', w[2]): frasi.append((ini, w[1])); ini = None
if ini is not None: frasi.append((ini, P[-1][1]))
lunghe = []
for (a, b) in frasi:
    cambi = [x for x in sh if a - 0.2 <= x[0] <= b + 0.2]
    if b - a > 6.5 and len(cambi) == 0: lunghe.append((a, b))
print(f'{len(frasi)} frasi; {len(lunghe)} frasi lunghe (>6,5 s) senza nessun cambio di inquadratura')
for a, b in lunghe[:10]: print(f'   frase {a:.1f}–{b:.1f} s')
# i set usati
from collections import Counter
c = Counter(s for _, _, s in sh)
print('set usati:', ', '.join(f'{k} ×{v}' for k, v in c.most_common()))
if problemi:
    print(f'\n{len(problemi)} PROBLEMI:'); [print('  -', p) for p in problemi[:40]]; sys.exit(1)
print('copertura OK')
