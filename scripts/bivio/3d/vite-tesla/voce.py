# voce.py <cartella della voce>: monta la voce del video su Nikola Tesla (copiato da taxi-ep2/voce.py, solo Luc).
# La narrazione di Luc (luc_tesla.mp3, una lettura sola, 4,95 crediti, 2/12) si taglia nel silenzio vero tra una frase e l'altra (mai
# dentro l'attacco di una parola) e si rimonta con pause corte, più lunghe solo dove serve un momento (l'esplosione, la morte).
# Tempi di Luc da parole_luc.json (allinea.py). Uscite: <cartella>/voce_tesla.wav (48 kHz mono, la voce entra a INIZIO secondi) e
# assets/parole.json [inizio, fine, parola, riga, chi] nei tempi del film.
import sys, os, json, re, difflib, subprocess, unicodedata
import numpy as np
CART = sys.argv[1]
B = os.path.dirname(os.path.abspath(__file__)); RADICE = os.path.abspath(os.path.join(B, '..', '..', '..', '..'))
SR, INIZIO = 48000, 0.4
COP = json.load(open(os.path.join(RADICE, 'data/horror/vite/tesla_copione.json')))['righe']
PL = json.load(open(os.path.join(CART, 'parole_luc.json')))            # [inizio, fine, parola, riga] sulla lettura di Luc

def leggi(f):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).copy()
def energia(x, hop=0.005, win=0.02):                                    # dB per finestre di 20 ms ogni 5 ms
    h, w = int(SR * hop), int(SR * win); n = max(1, (len(x) - w) // h)
    return np.array([10 * np.log10(np.mean(x[i * h:i * h + w] ** 2) + 1e-12) for i in range(n)]), hop

LUC = leggi(os.path.join(CART, 'luc_tesla.mp3')); EL, HOP = energia(LUC)
parla = EL[EL > -40]; SOGLIA = max(-52.0, float(np.percentile(EL, 5)) + 12)
def taglio(r):
    """Il punto di taglio tra la riga r e la r+1: il centro del silenzio più lungo vicino al confine indicato da Whisper."""
    fine = max(x[1] for x in PL if x[3] == r); dopo = min(x[0] for x in PL if x[3] == r + 1)
    a, b = int((min(fine, dopo) - 0.35) / HOP), int((max(fine, dopo) + 0.9) / HOP)   # Whisper può sbagliare di quasi un secondo (Edison. / Edison)
    zona = EL[a:b] < SOGLIA; best, run, start = (0, None), 0, 0
    for i, z in enumerate(list(zona) + [False]):
        if z: run, start = run + 1, (start if run else i)
        else:
            if run > best[0]: best = (run, start)
            run = 0
    if best[0] * HOP >= 0.06: return (a + best[1] + best[0] / 2) * HOP, best[0] * HOP
    i = a + int(np.argmin(EL[a:b])); print(f'  attenzione: tra la riga {r} e la {r + 1} nessun silenzio lungo, taglio al minimo'); return i * HOP, 0.0
TAGLI = {r: taglio(r) for r in range(len(COP) - 1)}
for r, (t, d) in TAGLI.items():
    if d < 0.12: print(f'  silenzio corto tra {r} e {r + 1}: {d:.2f} s a {t:.2f}')

def ritaglia(x, margine=0.04):                                         # toglie il silenzio prima e dopo (resta un margine)
    e, hop = energia(x); su = np.where(e > max(-60.0, float(e.max()) - 36))[0]   # soglia rispetto al picco: il bisbiglio è piano
    a = max(0, int((su[0] * hop - margine) * SR)); b = min(len(x), int((su[-1] * hop + 0.02 + margine) * SR)); return x[a:b]
def rms_voce(x): e, _ = energia(x); e = e[e > -40]; return float(np.mean(10 ** (e / 10))) ** 0.5
R_LUC = rms_voce(LUC)
def a_livello(x, db=0.0): return x * (R_LUC / max(rms_voce(x), 1e-6)) * 10 ** (db / 20)


# la pausa dopo ogni riga (secondi di silenzio aggiunti al taglio): corte, tranne dove serve un momento
PAUSA = {0: 0.25, 1: 0.45, 2: 0.35, 5: 0.35, 6: 0.4, 10: 0.7, 11: 0.35, 14: 0.45, 15: 0.75, 17: 0.6, 18: 0.6, 19: 0.4, 20: 0.5}
pezzi, parole, t = [np.zeros(int(INIZIO * SR), np.float32)], [], INIZIO
for r in range(len(COP)):
    a = TAGLI[r - 1][0] if r > 0 else max(0.0, min(x[0] for x in PL if x[3] == 0) - 0.05)
    b = TAGLI[r][0] if r < len(COP) - 1 else min(len(LUC) / SR, max(x[1] for x in PL if x[3] == r) + 0.4)
    seg = ritaglia(LUC[int(a * SR):int(b * SR)], 0.06)
    # dove comincia il pezzo ritagliato dentro la lettura (per spostare i tempi delle parole)
    e_seg, h_seg = energia(LUC[int(a * SR):int(b * SR)]); su = np.where(e_seg > max(-60.0, float(e_seg.max()) - 36))[0]
    off = max(0.0, su[0] * h_seg - 0.06)
    ws = [[round(t + x[0] - a - off, 3), round(t + x[1] - a - off, 3), x[2], r, 'luc'] for x in PL if x[3] == r]
    if abs(ws[0][0] - (t + 0.06)) > 0.15:                               # la prima parola comincia dove si accende la voce del pezzo
        ws[0][0] = round(t + 0.06, 3); ws[0][1] = round(max(ws[0][1], ws[0][0] + 0.3), 3)
        if len(ws) > 1: ws[0][1] = min(ws[0][1], ws[1][0] - 0.02)
    parole += ws
    pezzi.append(seg); t += len(seg) / SR
    p = PAUSA.get(r, 0.28); pezzi.append(np.zeros(int(p * SR), np.float32)); t += p
pezzi.append(np.zeros(int(1.4 * SR), np.float32))
y = np.concatenate(pezzi); y = y / max(1.0, float(np.max(np.abs(y))) / 0.98)
# Whisper fa cominciare le parole dopo una pausa troppo presto (si mangia il silenzio): l'inizio vero è dove la voce si accende,
# la fine vera dove si spegne. Così il sottotitolo di una parola esce quando la si sente.
EY, HY = energia(y); SOTTO = -50.0; spostate = 0
for i, p in enumerate(parole):
    if p[4] == 'bisbiglio': continue
    a, b = int(p[0] / HY), int(p[1] / HY); dopo_silenzio, run = None, 0
    for k, z in enumerate(EY[a:max(a + 1, b - 6)] < SOTTO):        # l'ultimo silenzio di almeno 50 ms dentro la parola: la parola comincia dopo
        if z: run += 1
        else:
            if run >= 10: dopo_silenzio = k
            run = 0
    if dopo_silenzio is not None and dopo_silenzio * HY > 0.03:
        p[0] = round(p[0] + dopo_silenzio * HY, 3); spostate += 1
        if i and parole[i - 1][1] > p[0] - 0.02: parole[i - 1][1] = p[0]
for i, p in enumerate(parole):                                     # se comincia ancora nel silenzio: al primo istante con la voce
    if p[4] == 'bisbiglio': continue
    a, b = int(p[0] / HY), int(p[1] / HY); su = np.where(EY[a:max(a + 1, b - 8)] > SOTTO)[0]
    if len(su) and su[0] > 2:
        p[0] = round(p[0] + su[0] * HY, 3)
        if i and parole[i - 1][1] > p[0] - 0.02: parole[i - 1][1] = p[0]
for i, p in enumerate(parole):                                     # la fine: dove la voce si spegne, se dopo c'è una pausa
    if p[4] == 'bisbiglio': continue
    dopo = parole[i + 1][0] if i + 1 < len(parole) else p[1] + 1
    su = np.where(EY[int(p[0] / HY):int(p[1] / HY)] > SOTTO)[0]
    if len(su) and dopo - p[1] > -0.01: p[1] = round(min(p[1], p[0] + su[-1] * HY + 0.04), 3)
print("parole con l'inizio spostato sulla voce vera:", spostate)
OUT = os.path.join(CART, 'voce_tesla.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'pcm_s16le', OUT], input=y.astype(np.float32).tobytes(), check=True)
os.makedirs(os.path.join(B, 'assets'), exist_ok=True)
for p in parole: p[0] = max(0.0, p[0])
json.dump(parole, open(os.path.join(B, 'assets', 'parole.json'), 'w'), ensure_ascii=False)
print(f'voce: {len(y) / SR:.2f} s -> {OUT}')
for i, r in enumerate(COP):
    ws = [p for p in parole if p[3] == i]; print(f'{i:2d} {ws[0][0]:7.2f}-{ws[-1][1]:7.2f}  {r["t"][:70]}')
