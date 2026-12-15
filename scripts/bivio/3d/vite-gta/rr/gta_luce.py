#!/usr/bin/env python3
# gta_luce.py FILM a:b [sigla]: un fermo immagine al centro di ogni inquadratura tra a e b secondi, con la misura della luce
# (luminosità media, pixel quasi neri, pixel bruciati) e un foglio contatti annotato: serve a vedere subito le inquadrature troppo scure,
# senza guardarle una per una. Uso (dalla cartella di lavoro):  python3 rr/gta_luce.py vite-gta 194:331 c
# Scrive out/<FILM>/luce_<sigla>/ (foglio_N.png + tabella.txt). Giudizio: luminosità media 45–120 (su 255) è la norma del Guè; sotto 35 è buio,
# sopra 150 bruciato; «neri» (pixel sotto 12) oltre il 35% vuol dire che metà dell'immagine è un buco.
import json, re, subprocess, sys, os, math
from PIL import Image, ImageDraw, ImageFont
AQ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FILM = sys.argv[1]; A, B = [float(x) for x in sys.argv[2].split(':')]; SIG = sys.argv[3] if len(sys.argv) > 3 else 'x'
out = subprocess.run(['node', 'rr/render.mjs', '--film', FILM, '--format', '16x9', '--fps', '30', '--workers', '1', '--secco', '0:1'], cwd=AQ, capture_output=True, text=True)
m = re.search(r'INQUADRATURE (\d+) (\[.*\])', out.stdout + out.stderr)
sh = sorted(json.loads(m.group(2)), key=lambda x: x[0])
FINE = json.load(open(os.path.join(AQ, FILM, 'film.json')))['duration']
pts = []
for i, (a, b, s) in enumerate(sh):
    nxt = sh[i + 1][0] if i + 1 < len(sh) else FINE
    lo, hi = max(a, A), min(nxt, B)
    if hi - lo < 0.3: continue
    pts.append((round((lo + hi) / 2, 2), s))
print(len(pts), 'inquadrature da controllare')
os.makedirs(os.path.join(AQ, 'out', FILM, f'luce_{SIG}'), exist_ok=True)
# un solo comando --at per tutti i tempi (la pagina si carica una volta sola)
for k in range(0, len(pts), 40):
    blocco = pts[k:k + 40]
    r = subprocess.run(['node', 'rr/render.mjs', '--film', FILM, '--format', '16x9', '--fps', '30', '--workers', '1', '--at', ','.join(str(t) for t, _ in blocco)], cwd=AQ, capture_output=True, text=True)
    if r.returncode: print(r.stdout[-800:], r.stderr[-800:]); sys.exit(1)
righe = []; thumbs = []
for t, s in pts:
    p = os.path.join(AQ, 'out', FILM, 'stills', f't{t:.3f}.png')
    if not os.path.exists(p): righe.append(f'{t:7.2f} {s:14s} MANCA il fermo immagine'); continue
    im = Image.open(p).convert('RGB').resize((480, 270), Image.BILINEAR)
    g = im.convert('L'); h = g.histogram(); n = sum(h)
    media = sum(i * c for i, c in enumerate(h)) / n; neri = sum(h[:12]) / n * 100; bruc = sum(h[246:]) / n * 100
    giud = 'BUIO' if media < 35 else ('scuro' if media < 45 else ('BRUCIATO' if media > 150 else 'ok'))
    if neri > 35 and giud == 'ok': giud = 'molti neri'
    righe.append(f'{t:7.2f} {s:14s} media {media:5.1f}  neri {neri:4.1f}%  bruciati {bruc:4.1f}%  {giud}')
    thumbs.append((t, s, media, neri, giud, im))
open(os.path.join(AQ, 'out', FILM, f'luce_{SIG}', 'tabella.txt'), 'w').write('\n'.join(righe) + '\n')
print('\n'.join(righe))
f = ImageFont.load_default()
for n, k in enumerate(range(0, len(thumbs), 20)):
    blocco = thumbs[k:k + 20]; rows = math.ceil(len(blocco) / 4)
    sheet = Image.new('RGB', (4 * 480, rows * 300), (20, 20, 24)); d = ImageDraw.Draw(sheet)
    for j, (t, s, media, neri, giud, im) in enumerate(blocco):
        x, y = (j % 4) * 480, (j // 4) * 300; sheet.paste(im, (x, y))
        d.text((x + 6, y + 274), f'{t:.1f}s {s} media {media:.0f} neri {neri:.0f}% {giud}', fill=(255, 210, 63) if giud != 'ok' else (200, 200, 200), font=f)
    sheet.save(os.path.join(AQ, 'out', FILM, f'luce_{SIG}', f'foglio_{n + 1}.png'))
print('fogli in', os.path.join('out', FILM, f'luce_{SIG}'))
