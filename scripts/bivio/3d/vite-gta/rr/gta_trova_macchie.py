#!/usr/bin/env python3
"""gta_trova_macchie.py <pezzo.mp4> ...: cerca nei pezzi già resi le «macchie» di un fotogramma (o pochi di fila) scure o troppo chiare solo in una parte dell'immagine.

Il baco del rendering (un pixel NaN nel disegno 3D, che il bagliore spalma) di solito annerisce quasi tutto il fotogramma, e lo trovano gta_trova_isolati.py
e gta_controlla_pezzo.py; ma una macchia più piccola (un quarto dell'immagine, un angolo) può sfuggire perché sposta poco l'errore medio. Qui si confronta
blocco per blocco (blocchi di 10x10 su 160x90, cioè 16x9 blocchi): per ogni serie di 1-8 fotogrammi di fila, un blocco è «macchiato» se in TUTTA la serie è molto
più scuro (o più chiaro) di entrambi i fotogrammi ai lati, mentre quei due si assomigliano. Un fotogramma è sospetto se ci sono macchiati almeno 30 blocchi (circa un quinto dell'immagine; sotto, le scene di carte con alone e strisce di luce fanno falsi allarmi).
I tagli di inquadratura, le dissolvenze e i movimenti non scattano (lì i due fotogrammi ai lati non si assomigliano). I lampi voluti si segnano in isolati_ok.txt
(stesso file di gta_trova_isolati.py: «range_X.mp4 idx idx # commento»).
Uscita: righe «ATTENZIONE macchia …» e «CONTROLLARE», oppure «nessuna macchia». Codice di uscita 1 se trova qualcosa.
"""
import os
import subprocess
import sys

import numpy as np

W, H, B = 160, 90, 10
MIN_BLOCCHI = 30       # blocchi macchiati (su 144) da cui un fotogramma è sospetto (misurato il 15/12: le scene di carte con alone e strisce di luce arrivano a 20, i glitch veri a 51-137)
DIFF = 25.0            # livelli di grigio (0-255) di scarto minimo tra la serie e i due lati
RAPP_SCURO = 0.55      # il blocco nella serie vale meno di 0,55 volte quello più scuro dei due lati
RAPP_CHIARO = 1.8      # o più di 1,8 volte quello più chiaro dei due lati
COERENZA = 0.5         # i due lati differiscono tra loro meno della metà dello scarto della serie
LUNG_MAX = 8


def blocchi(path):
    cmd = ['nice', '-n', '15', 'ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-an', '-vf',
           f'scale={W}:{H}:flags=area,format=gray', '-f', 'rawvideo', '-']
    a = np.frombuffer(subprocess.run(cmd, stdout=subprocess.PIPE, check=True).stdout, np.uint8)
    n = a.size // (W * H)
    y = a[:n * W * H].reshape(n, H, W).astype(np.float32)
    return y.reshape(n, H // B, B, W // B, B).mean(axis=(2, 4))          # (n, 9, 16)


def voluti(path):
    ok = set()
    p = os.path.join(os.path.dirname(os.path.abspath(path)), 'isolati_ok.txt')
    if os.path.exists(p):
        for riga in open(p, encoding='utf8'):
            parti = riga.split('#')[0].split()
            if len(parti) > 1 and parti[0] == os.path.basename(path):
                ok.update(int(x) for x in parti[1:])
    return ok


trovati = 0
for f in sys.argv[1:]:
    bm = blocchi(f)
    n = len(bm)
    ok = voluti(f)
    visti = set()
    for L in range(1, LUNG_MAX + 1):
        for i in range(1, n - L):
            if i in visti:
                continue
            serie, a, b = bm[i:i + L], bm[i - 1], bm[i + L]
            lato_scuro, lato_chiaro = np.minimum(a, b), np.maximum(a, b)
            sc = serie.max(axis=0)                                            # il più chiaro che il blocco diventa nella serie
            ch = serie.min(axis=0)                                            # il più scuro
            scarto_lati = np.abs(a - b)
            macchia_scura = (sc < RAPP_SCURO * lato_scuro) & (lato_scuro - sc > DIFF) & (scarto_lati < COERENZA * (lato_scuro - sc))
            macchia_chiara = (ch > RAPP_CHIARO * lato_chiaro) & (ch - lato_chiaro > DIFF) & (scarto_lati < COERENZA * (ch - lato_chiaro))
            for nome_tipo, m in (('scure', macchia_scura), ('chiare', macchia_chiara)):
                k = int(m.sum())
                if k >= MIN_BLOCCHI:
                    nome = f'{i}' if L == 1 else f'{i}-{i + L - 1}'
                    if set(range(i, i + L)) <= ok:
                        print(f'NOTA {f}: fotogrammi {nome} con macchie {nome_tipo} volute (isolati_ok.txt): {k} blocchi')
                    else:
                        print(f'ATTENZIONE macchia {f}: fotogrammi {nome} ({i / 30:.2f} s nel pezzo, {L} di fila) con {k} blocchi {nome_tipo} su 144')
                        trovati += 1
                    visti.update(range(i, i + L))
                    break
    print(f'{f}: {n} fotogrammi guardati')
print('CONTROLLARE' if trovati else 'nessuna macchia')
sys.exit(1 if trovati else 0)
