# voce.py <cartella delle voci dell'ep.2> <cartella delle voci dell'ep.1>: monta la voce dell'episodio 2 del taxi.
# La narrazione di Luc (luc_ep2.mp3, una lettura sola, 4,95 crediti) si taglia nel silenzio vero tra una frase e l'altra (mai dentro
# l'attacco di una parola), con le pause per le azioni; tra le frasi entrano, riusati dall'episodio 1, il «Ehi! Like e iscriviti!» del
# biondo (like_biondo.mp3) e la frase della C detta da Luc (ritagliata da luc.mp3 dell'episodio 1). Tempi di Luc da parole_luc.json
# (allinea.py), quelli dei pezzi riusati da Whisper sul pezzo.
# Uscite: <cartella>/voce_ep2.wav (48 kHz mono, la voce entra a INIZIO secondi), assets/parole.json [inizio, fine, parola, riga, chi]
# nei tempi del film e data/horror/taxi/ep2/copione_completo.json (le righe nell'ordine del film, con chi parla).
import sys, os, json, re, difflib, subprocess, unicodedata
import numpy as np
CART, CART1 = sys.argv[1:3]
B = os.path.dirname(os.path.abspath(__file__)); RADICE = os.path.abspath(os.path.join(B, '..', '..', '..', '..'))
SR, INIZIO = 48000, 0.4
COP = json.load(open(os.path.join(RADICE, 'data/horror/taxi/ep2/copione_luc.json')))['righe']
PL = json.load(open(os.path.join(CART, 'parole_luc.json')))            # [inizio, fine, parola, riga] sulla lettura di Luc

def leggi(f):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).copy()
def energia(x, hop=0.005, win=0.02):                                    # dB per finestre di 20 ms ogni 5 ms
    h, w = int(SR * hop), int(SR * win); n = max(1, (len(x) - w) // h)
    return np.array([10 * np.log10(np.mean(x[i * h:i * h + w] ** 2) + 1e-12) for i in range(n)]), hop

LUC = leggi(os.path.join(CART, 'luc_ep2.mp3')); EL, HOP = energia(LUC)
parla = EL[EL > -40]; SOGLIA = max(-52.0, float(np.percentile(EL, 5)) + 12)
def taglio(r):
    """Il punto di taglio tra la riga r e la r+1: il centro del silenzio più lungo vicino al confine indicato da Whisper."""
    fine = max(x[1] for x in PL if x[3] == r); dopo = min(x[0] for x in PL if x[3] == r + 1)
    a, b = int((min(fine, dopo) - 0.35) / HOP), int((max(fine, dopo) + 0.35) / HOP)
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

from faster_whisper import WhisperModel
WM = None
def norm(s):
    s = unicodedata.normalize('NFKD', s.lower()); s = ''.join(c for c in s if not unicodedata.combining(c)); return re.sub(r'[^a-z0-9]', '', s)
def tempi_battuta(x, testo):                                           # i tempi delle parole di una battuta (Whisper + il testo esatto)
    global WM
    if WM is None: WM = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8')
    y = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', '16000', '-f', 'f32le', '-'], input=x.tobytes(), capture_output=True).stdout
    segs, _ = WM.transcribe(np.frombuffer(y, np.float32), language='it', beam_size=5, word_timestamps=True, condition_on_previous_text=False)
    sentite = [(w.start, w.end, w.word.strip()) for s in segs for w in s.words]
    parole = testo.split(' '); tt = [None] * len(parole)
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(a=[norm(p) for p in parole], b=[norm(h[2]) for h in sentite], autojunk=False).get_opcodes():
        if tag == 'equal':
            for k in range(i2 - i1): tt[i1 + k] = sentite[j1 + k][:2]
        elif j2 > j1 and i2 > i1:
            t0, t1 = sentite[j1][0], sentite[j2 - 1][1]
            for k in range(i2 - i1): tt[i1 + k] = (t0 + (t1 - t0) * k / (i2 - i1), t0 + (t1 - t0) * (k + 1) / (i2 - i1))
    if any(t is None for t in tt):                                     # quello che manca: in parti uguali su tutta la battuta
        print('  battuta allineata a occhio:', testo, '| sentito:', ' '.join(h[2] for h in sentite)); d = len(x) / SR
        tt = [(0.05 + (d - 0.1) * k / len(parole), 0.05 + (d - 0.1) * (k + 1) / len(parole)) for k in range(len(parole))]
    return [(float(a), float(b), p) for (a, b), p in zip(tt, parole)]

# la scaletta: le righe di Luc (da, a) e le battute. pausa = silenzio in più dopo il pezzo (secondi)
V = lambda n: os.path.join(CART, n)
# la frase della C dall'episodio 1: luc.mp3 87,3-93,39 s («Altrimenti la C: … sarà la scelta definitiva.»)
C_EP1 = os.path.join(CART, 'c_ep1.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '87.3', '-to', '93.39', '-i', os.path.join(CART1, 'luc.mp3'), '-ac', '1', '-ar', str(SR), C_EP1], check=True)
SCALETTA = [
    ('luc', 0, 0, 0.3),                                                # «Avete scelto la A.»
    ('luc', 1, 1, 0.35),                                               # l'hook
    ('luc', 2, 4, 0.45),                                               # … «Prima uno. Poi l'altro.»: lo schiocco del secondo guanto
    ('luc', 5, 9, 0.45),                                               # … «E sorride, in modo inquietante.»
    ('luc', 10, 12, 0.0),                                              # il loop, «Il biondo prova a sdrammatizzare.»
    ('biondo', [os.path.join(CART1, 'like_biondo.mp3')], 'Ehi! Like e iscriviti!', 0.35),
    ('luc', 13, 20, 0.9),                                              # … «Sta contando i battiti.»: il battito
    ('luc', 21, 22, 0.5),                                              # il cenno, la radio
    ('luc', 23, 26, 0.0),
    ('luc', 27, 27, 0.9),                                              # «La serranda si alza.»: la serranda
    ('luc', 28, 32, 1.0),                                              # … «Lui per primo.»
    ('luc', 33, 35, 0.0),                                              # «Cosa fai?» A, B
    ('luc_c', [C_EP1], 'Altrimenti la C: se il commento con più cuori supera le opzioni, sarà la scelta definitiva.', 0.0),
    ('luc', 36, 36, 0.0),                                              # «Scrivi A, B o C nei commenti.»
]
PRIMA, DOPO = 0.28, 0.32                                               # il respiro intorno a una battuta
pezzi, parole, righe, t = [np.zeros(int(INIZIO * SR), np.float32)], [], [], INIZIO
ultimo_taglio = None
for voce in SCALETTA:
    chi = voce[0]
    if chi == 'luc':
        _, r0, r1, pausa = voce
        a = TAGLI[r0 - 1][0] if r0 > 0 else max(0.0, min(x[0] for x in PL if x[3] == 0) - 0.05)
        b = TAGLI[r1][0] if r1 < len(COP) - 1 else min(len(LUC) / SR, max(x[1] for x in PL if x[3] == r1) + 0.4)
        seg = LUC[int(a * SR):int(b * SR)]
        for r in range(r0, r1 + 1):
            righe.append({'t': COP[r]['t'], 'chi': 'luc'})
            for x in PL:
                if x[3] == r: parole.append([round(t + x[0] - a, 3), round(t + x[1] - a, 3), x[2], len(righe) - 1, 'luc'])
        pezzi.append(seg); t += len(seg) / SR
    else:
        _, files, testo, pausa = voce
        pr = 0.12 if chi == 'luc_c' else PRIMA; pezzi.append(np.zeros(int(pr * SR), np.float32)); t += pr
        clip = [ritaglia(leggi(f if os.path.isabs(f) else V(f))) for f in files]
        if chi == 'bisbiglio': x = a_livello(clip[0], -9.0)
        elif chi == 'luc_c': x = a_livello(clip[0], 0.0)
        elif chi == 'tutti':                                           # tre voci insieme, appena sfalsate
            off = [0, int(0.07 * SR), int(0.14 * SR)]; n = max(len(c) + o for c, o in zip(clip, off)); x = np.zeros(n, np.float32)
            for c, o in zip(clip, off): x[o:o + len(c)] += a_livello(c, -4.0)
        else: x = a_livello(clip[0], {'enorme': 0.5, 'biondo': 0.0}.get(chi, -0.5))
        righe.append({'t': testo, 'chi': 'luc' if chi == 'luc_c' else chi, 'file': [os.path.basename(f) for f in files]})
        tb = tempi_battuta(clip[0], testo) if chi != 'bisbiglio' else [(0.05, len(x) / SR - 0.05, testo)]
        for a_, b_, p in tb: parole.append([round(t + a_, 3), round(t + b_, 3), p, len(righe) - 1, 'luc' if chi == 'luc_c' else chi])
        pezzi.append(x.astype(np.float32)); t += len(x) / SR
        do = 0.2 if chi == 'luc_c' else DOPO; pezzi.append(np.zeros(int(do * SR), np.float32)); t += do
    if pausa: pezzi.append(np.zeros(int(pausa * SR), np.float32)); t += pausa
pezzi.append(np.zeros(int(1.6 * SR), np.float32))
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
print('parole con l\'inizio spostato sulla voce vera:', spostate)
OUT = os.path.join(CART, 'voce_ep2.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'pcm_s16le', OUT], input=y.astype(np.float32).tobytes(), check=True)
os.makedirs(os.path.join(B, 'assets'), exist_ok=True)
json.dump(parole, open(os.path.join(B, 'assets', 'parole.json'), 'w'), ensure_ascii=False)
json.dump({'nota': "L'episodio 2 nell'ordine del film: le righe di Luc, il like del biondo e la C dell'episodio 1. Fatto da scripts/bivio/3d/taxi-ep2/voce.py.",
           'righe': righe}, open(os.path.join(RADICE, 'data/horror/taxi/ep2/copione_completo.json'), 'w'), ensure_ascii=False, indent=1)
print(f'voce: {len(y) / SR:.2f} s -> {OUT}')
for i, r in enumerate(righe):
    ws = [p for p in parole if p[3] == i]; print(f'{i:2d} {r["chi"]:9s} {ws[0][0]:7.2f}-{ws[-1][1]:7.2f}  {r["t"][:70]}')
