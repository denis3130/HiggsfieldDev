#!/usr/bin/env python3
"""gta_trova_isolati.py <pezzo.mp4> ...: cerca fotogrammi isolati «fuori posto» in un pezzo già reso.

Il baco di rendering (canvas 3D nero, restano solo i testi) lascia un fotogramma molto diverso da quello prima e da quello dopo, mentre
quei due si assomigliano. Funziona a qualsiasi luminosità e anche con grandi testi o carte sopra (il controllo sulla sola luminosità
di gta_controlla_pezzo.py li può perdere). Un taglio di inquadratura non scatta: lì cambia una volta sola. Decodifica a 160x90 in grigio.
Uscita: righe «ATTENZIONE fotogramma i ...» e «CONTROLLARE», oppure «nessun fotogramma isolato». Codice di uscita 1 se trova qualcosa.
Cerca anche i tratti di fotogrammi di fila col canvas 3D quasi tutto nero (oltre 0,62 di pixel neri), di qualsiasi lunghezza.
I lampi voluti (es. i flash dei fotografi di cap/a.js, che durano un fotogramma) si segnano in isolati_ok.txt nella cartella del pezzo,
una riga per pezzo: «range_0-30.mp4 570 583  # commento»; quei fotogrammi escono come «NOTA … voluto» e non fanno fallire il controllo.
"""
import os
import subprocess
import sys

import numpy as np

W, H = 160, 90
SOGLIA_ASS = 600.0     # errore quadratico medio minimo (su 0-255) tra il fotogramma e ognuno dei due vicini (il canvas nero ne dà migliaia)
RAPPORTO = 4.0         # e almeno 4 volte l'errore tra i due vicini
SOGLIA_NERO = 0.62     # frazione di pixel neri (valore 0-1) da cui un fotogramma è «canvas nero» (misurato: glitch 0,77-0,80, scene buie volute fino a 0,50)


def frames(path):
    cmd = ['nice', '-n', '15', 'ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-an', '-vf',
           f'scale={W}:{H}:flags=area,format=gray', '-f', 'rawvideo', '-']
    a = np.frombuffer(subprocess.run(cmd, stdout=subprocess.PIPE, check=True).stdout, np.uint8)
    n = a.size // (W * H)
    return a[:n * W * H].reshape(n, H, W).astype(np.float32)


def mse(a, b):
    d = a - b
    return float((d * d).mean())


def voluti(path):
    """Fotogrammi del pezzo segnati come voluti (lampi) in isolati_ok.txt, nella cartella del pezzo."""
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
    y = frames(f)
    n = len(y)
    ok = voluti(f)
    # pezzi di 1, 2 o 3 fotogrammi di fila molto diversi da quelli prima e dopo, mentre quei due (prima e dopo) si assomigliano
    visti = set()
    for L in (1, 2, 3):
        for i in range(1, n - L):
            if i in visti:
                continue
            tra = mse(y[i - 1], y[i + L])
            ent, usc = mse(y[i], y[i - 1]), mse(y[i + L - 1], y[i + L])
            if ent > SOGLIA_ASS and usc > SOGLIA_ASS and ent > RAPPORTO * max(tra, 1.0) and usc > RAPPORTO * max(tra, 1.0):
                nome = f'{i}' if L == 1 else f'{i}-{i + L - 1}'
                if set(range(i, i + L)) <= ok:
                    print(f'NOTA {f}: fotogramma {nome} ({i / 30:.2f} s nel pezzo) voluto (isolati_ok.txt): errore in entrata {ent:.0f}, in uscita {usc:.0f}')
                else:
                    print(f'ATTENZIONE {f}: fotogramma {nome} ({i / 30:.2f} s nel pezzo) fuori posto: errore in entrata {ent:.0f}, in uscita {usc:.0f}, '
                          f'tra i due vicini {tra:.0f}')
                    trovati += 1
                visti.update(range(i, i + L))
    # primo e ultimo fotogramma: li si confronta con i due successivi (o precedenti)
    if n > 3:
        for i, a, b, c in ((0, y[0], y[1], y[2]), (n - 1, y[n - 1], y[n - 2], y[n - 3])):
            e1, tra = mse(a, b), mse(b, c)
            if e1 > SOGLIA_ASS and e1 > RAPPORTO * max(tra, 1.0):
                if i in ok:
                    print(f'NOTA {f}: fotogramma {i} ai bordi del pezzo voluto (isolati_ok.txt)')
                    continue
                print(f'ATTENZIONE {f}: fotogramma {i} ({i / 30:.2f} s nel pezzo) ai bordi del pezzo fuori posto: errore {e1:.0f} contro {tra:.0f}')
                trovati += 1
    # canvas 3D nero per più fotogrammi di fila (il 15/12 ne sono usciti 5 di fila, rifatti tre volte dal controllo del rendering e sempre neri):
    # restano solo i testi e le carte, quindi quasi tutto il fotogramma è nero (>= 0,62 di pixel a 0-1), mentre le scene buie volute arrivano a 0,50
    nero = (y <= 1).reshape(n, -1).mean(axis=1)
    i = 0
    while i < n:
        if nero[i] < SOGLIA_NERO:
            i += 1
            continue
        j = i
        while j + 1 < n and nero[j + 1] >= SOGLIA_NERO:
            j += 1
        nome = f'{i}' if i == j else f'{i}-{j}'
        # un glitch entra e esce di colpo (la frazione di neri salta di almeno 0,25 da un fotogramma all'altro); una scena buia voluta
        # (es. la fine di 420:435, che si scurisce piano fino a 0,63 e poi taglia) entra piano
        entra = i == 0 or nero[i] - nero[i - 1] >= 0.25
        esce = j == n - 1 or nero[j] - nero[j + 1] >= 0.25
        if not (entra and esce):
            i = j + 1
            continue
        if set(range(i, j + 1)) <= ok:
            print(f'NOTA {f}: fotogrammi {nome} neri voluti (isolati_ok.txt)')
        else:
            print(f'ATTENZIONE {f}: fotogrammi {nome} ({i / 30:.2f} s nel pezzo, {j - i + 1} di fila) col canvas 3D nero: {nero[i:j + 1].min():.2f}-{nero[i:j + 1].max():.2f} di pixel neri')
            trovati += 1
        i = j + 1
    print(f'{f}: {n} fotogrammi guardati')
print('CONTROLLARE' if trovati else 'nessun fotogramma isolato')
sys.exit(1 if trovati else 0)
