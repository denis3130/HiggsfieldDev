"""Copie leggere delle texture per il telefono.   python3 -I leggeri.py < lavoro.json     lavoro = [[da, a, lato, colore], ...]
I canali si rimpiccioliscono uno per uno: il colore sotto le parti trasparenti (capelli, tende) resta quello, se no intorno viene un bordo nero."""
import json, os, sys
from multiprocessing import Pool
from PIL import Image

def fai(v):
    da, a, lato, colore = v; m = Image.open(da); m = m.convert('RGBA' if 'A' in m.getbands() or m.info.get('transparency') is not None else 'RGB'); k = lato / max(m.size)
    if k >= 1: return None
    g = (max(1, round(m.width * k)), max(1, round(m.height * k))); m = Image.merge(m.mode, [c.resize(g, Image.LANCZOS) for c in m.split()])
    os.makedirs(os.path.dirname(a), exist_ok=True); m.save(a, 'WEBP', quality=80 if colore else 86, method=6, exact=True); return [a, os.path.getsize(da), os.path.getsize(a)]

if __name__ == '__main__':
    with Pool(2) as p: print(json.dumps([r for r in p.imap_unordered(fai, json.load(sys.stdin), 8) if r]))
