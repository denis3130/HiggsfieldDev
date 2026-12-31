"""Mette accanto la stessa inquadratura in Cycles e nel motore del gioco, con la mappa delle differenze.

    /opt/blender/venv/bin/python -I confronto.py scena.blend uscita/ nome:x,z,yaw,pitch [altri punti…] [--w 640] [--h 360] [--c 96] [--dir ../assets/mondo/] [--ref cartella] [--altro "&solo=luce"] [--rifai]
`--ref`: cartella con mondo/ e, se c'e', una copia ferma di materiali/ e arredi/ che usano tutti e due.
Le foto di Cycles si tengono (nome_cycles.npy) e non si rifanno. Colori lineari, stessa resa per tutte e due, senza bagliore ne' grana.
Mappa: rosso = il motore e' piu' chiaro, blu = piu' scuro; bianco pieno = il doppio o la meta'.
"""
import argparse, base64, json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw

QUI = os.path.dirname(os.path.abspath(__file__)); GIOCO = os.path.dirname(os.path.dirname(QUI)); sys.path.insert(0, QUI)
from resa import LUM, resa  # noqa: E402

p = argparse.ArgumentParser(); p.add_argument('scena'); p.add_argument('uscita'); p.add_argument('punti', nargs='+')
for n, t, v in (('w', int, 640), ('h', int, 360), ('c', int, 96), ('dir', str, '../assets/mondo/'), ('ref', str, ''), ('altro', str, ''), ('strati', str, 'L0,L1'), ('mobili', int, 1)): p.add_argument('--' + n, type=t, default=v)
p.add_argument('--rifai', action='store_true'); a = p.parse_args(); os.makedirs(a.uscita, exist_ok=True)
for q in a.punti:
    nome, v = q.split(':'); x, z, yaw, pitch = map(float, v.split(',')); f = os.path.join(a.uscita, nome); cy = f + '_cycles.npy'
    if a.rifai or not os.path.exists(cy): subprocess.run(['pesante', sys.executable, '-I', os.path.join(QUI, 'vista.py'), a.scena, cy, *map(str, (x, z, yaw, pitch)), '--w', str(a.w), '--h', str(a.h), '--c', str(a.c), '--strati', a.strati, '--mobili', str(a.mobili), *(['--assets', a.ref] if os.path.isdir(os.path.join(a.ref or ' ', 'materiali')) else [])], check=True, stdout=subprocess.DEVNULL)
    pag = f'lab/luce.html?x={x}&z={z}&yaw={yaw}&pitch={pitch}&dir={a.dir}&mobili={a.mobili}&corrente={int("L1" in a.strati)}{a.altro}'; r = subprocess.run(['pesante', 'node', 'prove/foto.mjs', pag, f + '_gioco.png', '--w', str(a.w), '--h', str(a.h), '--attesa', '300', '--js', 'LINEARE() + "\\n" + JSON.stringify(INFO)', *(['--ref', a.ref] if a.ref else [])], cwd=GIOCO, capture_output=True, text=True)
    righe = r.stdout.splitlines()
    if not righe or not righe[0].startswith('{'): print(nome, r.stdout[-1500:], r.stderr[-1500:]); continue
    d = json.loads(righe[0]); g = np.frombuffer(base64.b64decode(d['b']), np.float16).reshape(d['h'], d['w'], 4)[::-1, :, :3].astype(np.float32); c = np.load(cy); np.save(f + '_gioco.npy', g.astype(np.float16)); print(nome, *righe[1:])
    lc, lg = c @ LUM, g @ LUM; k = np.log2((lg + .003) / (lc + .003)); m = np.clip(np.abs(k), 0, 1)[..., None]; mappa = np.where(k[..., None] > 0, [1, .12, .05], [.08, .3, 1]) * m; print(f'   luminanza media Cycles {lc.mean():.4f}, gioco {lg.mean():.4f}; mediana del rapporto {2 ** np.median(k):.3f}; meta\' centrale fra {2 ** np.percentile(k, 25):.2f} e {2 ** np.percentile(k, 75):.2f}')
    im = np.concatenate([resa(c, vignetta=0), resa(g, vignetta=0), mappa], 1); o = Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)); t = ImageDraw.Draw(o)
    for i, s in enumerate(('Cycles', 'motore del gioco', 'differenza')): t.text((a.w * i + 8, 6), s, fill=(255, 255, 255))
    o.save(f + '_confronto.jpg', quality=92); print('   ', f + '_confronto.jpg')
