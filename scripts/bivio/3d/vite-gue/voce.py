# voce.py <cartella della voce>: monta la narrazione del video su Guè (da vite-tesla/voce.py).
# La voce di Luc è in due letture (gue_parte1.mp3 e gue_parte2.mp3, 17,85 crediti in tutto, 4/12: Higgsfield accetta al massimo 5000
# caratteri per richiesta). Ogni riga si taglia nel silenzio vero tra una frase e l'altra (mai dentro l'attacco di una parola) e si
# rimonta con pause naturali: più lunghe tra un capitolo e l'altro (lì respira la base) e nei momenti forti (il titolo, la morte del padre,
# San Siro). Tempi di Luc da parole_luc1.json / parole_luc2.json (allinea.py).
# Uscite: <cartella>/voce_gue.wav (48 kHz mono, la voce entra a INIZIO secondi) e assets/parole.json [inizio, fine, parola, riga, chi]
# nei tempi del film, più assets/capitoli.json con l'inizio di ogni capitolo.
import sys, os, json, subprocess
import numpy as np
CART = sys.argv[1]
B = os.path.dirname(os.path.abspath(__file__)); RADICE = os.path.abspath(os.path.join(B, '..', '..', '..', '..'))
SR, INIZIO = 48000, 0.5
CJ = json.load(open(os.path.join(RADICE, 'data/horror/vite/gue_copione.json'))); COP = CJ['righe']

def leggi(f):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).copy()
def energia(x, hop=0.005, win=0.02):                                    # dB per finestre di 20 ms ogni 5 ms
    h, w = int(SR * hop), int(SR * win); n = max(1, (len(x) - w) // h)
    return np.array([10 * np.log10(np.mean(x[i * h:i * h + w] ** 2) + 1e-12) for i in range(n)]), hop

LETTURE = {}
for parte in (1, 2):
    x = leggi(os.path.join(CART, f'gue_parte{parte}.mp3')); e, hop = energia(x)
    LETTURE[parte] = dict(x=x, e=e, pl=json.load(open(os.path.join(CART, f'parole_luc{parte}.json'))), soglia=max(-52.0, float(np.percentile(e, 5)) + 12))
HOP = 0.005

def taglio(parte, r):
    """il punto di taglio tra la riga r e la r+1 della stessa lettura: il centro del silenzio più lungo vicino al confine di Whisper"""
    L = LETTURE[parte]; PL, EL = L['pl'], L['e']
    fine = max(x[1] for x in PL if x[3] == r); dopo = min(x[0] for x in PL if x[3] == r + 1)
    a, b = int((min(fine, dopo) - 0.35) / HOP), int((max(fine, dopo) + 0.9) / HOP)
    zona = EL[a:b] < L['soglia']; best, run, start = (0, None), 0, 0
    for i, z in enumerate(list(zona) + [False]):
        if z: run, start = run + 1, (start if run else i)
        else:
            if run > best[0]: best = (run, start)
            run = 0
    if best[0] * HOP >= 0.06: return (a + best[1] + best[0] / 2) * HOP, best[0] * HOP
    i = a + int(np.argmin(EL[a:b])); print(f'  attenzione: tra la riga {r} e la {r + 1} nessun silenzio lungo, taglio al minimo'); return i * HOP, 0.0

def ritaglia(x, margine=0.06):                                         # toglie il silenzio prima e dopo (resta un margine)
    e, hop = energia(x); su = np.where(e > max(-60.0, float(e.max()) - 36))[0]
    a = max(0, int((su[0] * hop - margine) * SR)); b = min(len(x), int((su[-1] * hop + 0.02 + margine) * SR)); return x[a:b], max(0.0, su[0] * hop - margine)

def riga(testo):                                                        # il numero della riga che comincia così
    for i, r in enumerate(COP):
        if r['t'].startswith(testo): return i
    raise KeyError(testo)

# le pause dopo le righe (secondi di silenzio): 0,42 di base, 1,2 tra un capitolo e l'altro, di più nei momenti forti
PAUSA = {riga('E lo conoscerà tutta Italia'): 0.55, riga('E se fossi nato come'): 2.6, riga('Il giorno di Natale'): 0.6,
         riga('Diventi «il Guercio»'): 0.7, riga('Ed ecco che nasci per la seconda volta'): 1.9, riga('Gennaio 2017. Tuo padre'): 1.1,
         riga('Hai trentasei anni'): 0.9, riga('E il 28 giugno, San Siro'): 1.5, riga('Il bambino che a scuola abbassava'): 1.8,
         riga('Il titolo?'): 0.9, riga('«Il Guercio nei palasport»'): 1.0, riga('Questa è stata la tua vita'): 1.1,
         riga('Vincete. E il teatro vi fischia'): 0.8, riga('Marracash chiede chi c'): 1.0, riga('In uno, per una sigaretta'): 0.7}
FINE_CAP = {i: 1.25 for i in range(len(COP) - 1) if COP[i]['cap'] != COP[i + 1]['cap']}

pezzi, parole, capitoli, t = [np.zeros(int(INIZIO * SR), np.float32)], [], {}, INIZIO
for r, R in enumerate(COP):
    parte = R['parte']; L = LETTURE[parte]; PL = L['pl']; LUC = L['x']
    prima = r > 0 and COP[r - 1]['parte'] == parte; ultima = r == len(COP) - 1 or COP[r + 1]['parte'] != parte
    a = taglio(parte, r - 1)[0] if prima else max(0.0, min(x[0] for x in PL if x[3] == r) - 0.25)
    b = taglio(parte, r)[0] if not ultima else min(len(LUC) / SR, max(x[1] for x in PL if x[3] == r) + 0.6)
    seg, off = ritaglia(LUC[int(a * SR):int(b * SR)])
    if R['cap'] not in capitoli: capitoli[R['cap']] = round(t, 3)
    ws = [[round(t + x[0] - a - off, 3), round(t + x[1] - a - off, 3), x[2], r, 'luc'] for x in PL if x[3] == r]
    if abs(ws[0][0] - (t + 0.06)) > 0.15:                               # la prima parola comincia dove si accende la voce del pezzo
        ws[0][0] = round(t + 0.06, 3); ws[0][1] = round(max(ws[0][1], ws[0][0] + 0.3), 3)
        if len(ws) > 1: ws[0][1] = min(ws[0][1], ws[1][0] - 0.02)
    parole += ws
    pezzi.append(seg); t += len(seg) / SR
    p = max(PAUSA.get(r, 0.42), FINE_CAP.get(r, 0.0)); pezzi.append(np.zeros(int(p * SR), np.float32)); t += p
pezzi.append(np.zeros(int(3.0 * SR), np.float32))
y = np.concatenate(pezzi); y = y / max(1.0, float(np.max(np.abs(y))) / 0.98)
# Whisper fa cominciare le parole dopo una pausa troppo presto: l'inizio vero è dove la voce si accende, la fine dove si spegne
EY, HY = energia(y); SOTTO = -50.0; spostate = 0
for i, p in enumerate(parole):
    a, b = int(p[0] / HY), int(p[1] / HY); dopo_silenzio, run = None, 0
    for k, z in enumerate(EY[a:max(a + 1, b - 6)] < SOTTO):
        if z: run += 1
        else:
            if run >= 10: dopo_silenzio = k
            run = 0
    if dopo_silenzio is not None and dopo_silenzio * HY > 0.03:
        p[0] = round(p[0] + dopo_silenzio * HY, 3); spostate += 1
        if i and parole[i - 1][1] > p[0] - 0.02: parole[i - 1][1] = p[0]
for i, p in enumerate(parole):
    a, b = int(p[0] / HY), int(p[1] / HY); su = np.where(EY[a:max(a + 1, b - 8)] > SOTTO)[0]
    if len(su) and su[0] > 2:
        p[0] = round(p[0] + su[0] * HY, 3)
        if i and parole[i - 1][1] > p[0] - 0.02: parole[i - 1][1] = p[0]
for i, p in enumerate(parole):
    dopo = parole[i + 1][0] if i + 1 < len(parole) else p[1] + 1
    su = np.where(EY[int(p[0] / HY):int(p[1] / HY)] > SOTTO)[0]
    if len(su) and dopo - p[1] > -0.01: p[1] = round(min(p[1], p[0] + su[-1] * HY + 0.04), 3)
print("parole con l'inizio spostato sulla voce vera:", spostate)
OUT = os.path.join(CART, 'voce_gue.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'pcm_s16le', OUT], input=y.astype(np.float32).tobytes(), check=True)
os.makedirs(os.path.join(B, 'assets'), exist_ok=True)
for p in parole: p[0] = max(0.0, p[0])
json.dump(parole, open(os.path.join(B, 'assets', 'parole.json'), 'w'), ensure_ascii=False)
json.dump({'durata_voce': round(len(y) / SR, 3), 'capitoli': {str(k): v for k, v in capitoli.items()}}, open(os.path.join(B, 'assets', 'capitoli.json'), 'w'), indent=1)
print(f'voce: {len(y) / SR:.2f} s -> {OUT}')
for k, v in capitoli.items(): print(f'capitolo {k:2d} {int(v // 60)}:{v % 60:05.2f}  {CJ["capitoli"][k - 1]["titolo"]}')
