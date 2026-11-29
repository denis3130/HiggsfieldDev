# voce_v2.py <cartella delle voci>: la voce dell'episodio 1 rifatta come ha chiesto l'utente il 29/11 sera («togli le voci dei pg tieni
# solo luc» — ma il «Like e iscriviti» del biondo resta: «lui lascialo così» — e «non spiegare ogni gioco»).
# Si parte dalla voce montata da voce.py (voce_ep1.wav e i tempi in assets/parole.json) e la si cambia a pezzi, così tutto quello che non
# cambia resta allo stesso istante (e i pezzi di video già fatti si possono riusare):
#   - via l'elenco dei giochi della fiera (al suo posto il silenzio: la fiera si vede, con la musica);
#   - la battuta del liscio diventa Luc: «Gli chiedete quanto viene fino a casa vostra.» (e «Lui ve lo dice sottovoce» slitta di 0,35 s,
#     mangiando la pausa prima del bisbiglio, che resta dov'era);
#   - le battute dell'uomo enorme e del tassista diventano Luc («Chiede al tassista…», «Gli mette in mano cinquanta euro.», «Il tassista
#     si gira verso di voi, sorridendo: …»), poi «Siete stanchi. Siete ingenui.», poi Luc: «Dite di no.»; da lì in poi tutto slitta.
# Le frasi nuove di Luc sono una lettura sola (luc_v2.mp3, 0,75 crediti). Uscite: voce_ep1_v2.wav, assets/parole.json (nuovo),
# data/horror/taxi/ep1/copione_completo.json (nuovo) e assets/mappa_righe.json (riga vecchia -> righe nuove, per film.js e mix_ep1.py).
import sys, os, json, re, difflib, subprocess, unicodedata
import numpy as np
CART = sys.argv[1]
B = os.path.dirname(os.path.abspath(__file__)); RADICE = os.path.abspath(os.path.join(B, '..', '..', '..', '..'))
SR = 48000
VECCHIA = os.path.join(CART, 'voce_ep1.wav')
PV = json.load(open(os.path.join(CART, 'parole_ep1_v1.json')))          # i tempi della voce vecchia (copia di assets/parole.json di prima)
CV = json.load(open(os.path.join(CART, 'copione_completo_v1.json')))['righe']
def leggi(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).copy()
V0, L2 = leggi(VECCHIA), leggi(os.path.join(CART, 'luc_v2.mp3'))
def energia(x, hop=0.005, win=0.02):
    h, w = int(SR * hop), int(SR * win); n = max(1, (len(x) - w) // h)
    return np.array([10 * np.log10(np.mean(x[i * h:i * h + w] ** 2) + 1e-12) for i in range(n)]), hop
def norm(s):
    s = unicodedata.normalize('NFKD', s.lower()); s = ''.join(c for c in s if not unicodedata.combining(c)); return re.sub(r'[^a-z0-9]', '', s)
R0 = lambda n: min(p[0] for p in PV if p[3] == n)
RF0 = lambda n: max(p[1] for p in PV if p[3] == n)

# le frasi nuove di Luc: i tempi delle parole nella lettura (Whisper + il testo esatto)
NUOVE = ['Gli chiedete quanto viene fino a casa vostra.', 'Chiede al tassista di portare prima lui: abita lontano.', 'Gli mette in mano cinquanta euro.',
         'Il tassista si gira verso di voi, sorridendo: «Per voi è un problema?»', 'Dite di no.']
from faster_whisper import WhisperModel
y16 = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(CART, 'luc_v2.mp3'), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout
segs, _ = WhisperModel('large-v3-turbo', device='cpu', compute_type='int8').transcribe(np.frombuffer(y16, np.float32), language='it', beam_size=5, word_timestamps=True, condition_on_previous_text=False)
sentite = [(w.start, w.end, w.word.strip()) for s in segs for w in s.words]
NUM = {'50': 'cinquanta'}
script = [(w, i) for i, r in enumerate(NUOVE) for w in r.split(' ')]
a = [norm(w) for w, _ in script]; b = [NUM.get(norm(h[2]), norm(h[2])) for h in sentite]; tt = [None] * len(script)
for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(a=a, b=b, autojunk=False).get_opcodes():
    if tag == 'equal':
        for k in range(i2 - i1): tt[i1 + k] = sentite[j1 + k][:2]
    elif j2 > j1 and i2 > i1:
        t0, t1 = sentite[j1][0], sentite[j2 - 1][1]
        for k in range(i2 - i1): tt[i1 + k] = (t0 + (t1 - t0) * k / (i2 - i1), t0 + (t1 - t0) * (k + 1) / (i2 - i1))
        print('diverso:', ' '.join(w for w, _ in script[i1:i2]), '|', ' '.join(h[2] for h in sentite[j1:j2]))
assert all(tt), 'parole non allineate'
PN = [[s, e, w, i] for (s, e), (w, i) in zip(tt, script)]
# dove tagliare la lettura nuova: nel silenzio vero fra una frase e l'altra
EL, HOP = energia(L2)
def silenzio(t0, t1):
    a_, b_ = int(t0 / HOP), int(t1 / HOP); i = a_ + int(np.argmin(EL[a_:b_])); return i * HOP
fine = lambda i: max(p[1] for p in PN if p[3] == i); inizio = lambda i: min(p[0] for p in PN if p[3] == i)
TAGLI_N = [0.0] + [silenzio(fine(i) - 0.05, inizio(i + 1) + 0.05) for i in range(len(NUOVE) - 1)] + [len(L2) / SR]
pezzoN = lambda i, j: (TAGLI_N[i], TAGLI_N[j + 1])                     # dalle frasi i..j comprese

# il montaggio: (sorgente, da, a, dove va nella voce nuova). sorgente 'v' = voce vecchia, 'n' = lettura nuova di Luc, None = silenzio
SIL = (None, 0, 0)
taglio_giochi = (RF0(1) + R0(2)) / 2                                  # fra «…alla fiera.» e «Autoscontri.»
taglio_like = (RF0(6) + R0(7)) / 2                                    # fra «…nel vaso.» e «Ehi!»
taglio_troppo = RF0(16) + 0.22                                        # dopo «Forse troppo.»
inizio_lui = R0(18) - 0.18; fine_lui = RF0(18) + 0.06                 # «Lui ve lo dice sottovoce.» (finisce prima del bisbiglio)
taglio_enorme = RF0(27) + 0.25                                        # dopo «È un uomo enorme.»
inizio_siete, fine_siete = R0(30) - 0.12, RF0(31) + 0.18
inizio_uomo = R0(33) - 0.2                                            # «L'uomo enorme sale dietro…» e tutto il resto
SPOST_LUI = 0.44                                                     # «Lui» 0,22 s dopo «…casa vostra.»; il bisbiglio resta dov'era
pz = []
pz.append(('v', 0.0, taglio_giochi, 0.0))
pz.append((None, 0.0, taglio_like - taglio_giochi, taglio_giochi))    # la fiera senza parole
pz.append(('v', taglio_like, taglio_troppo, taglio_like))
a_, b_ = pezzoN(0, 0)
t_lui = inizio_lui + SPOST_LUI
pz.append(('n', a_, b_, RF0(16) + 0.25 - 0.035))                       # «Gli chiedete…» comincia 0,25 s dopo «Forse troppo.» (la voce parte a 0,035 s)
pz.append(('v', inizio_lui, fine_lui, t_lui))
pz.append(('v', fine_lui + SPOST_LUI, taglio_enorme, fine_lui + SPOST_LUI))   # dal bisbiglio a «È un uomo enorme.», tutto al suo posto
t = taglio_enorme + 0.08
a_, b_ = pezzoN(1, 3); pz.append(('n', a_, b_, t)); t += b_ - a_ + 0.3
pz.append(('v', inizio_siete, fine_siete, t)); t += fine_siete - inizio_siete + 0.05
a_, b_ = pezzoN(4, 4); pz.append(('n', a_, b_, t)); t += b_ - a_ + 0.45
SPOST_CODA = t - inizio_uomo
pz.append(('v', inizio_uomo, len(V0) / SR, t)); t += len(V0) / SR - inizio_uomo
# la voce nuova
out = np.zeros(int((t + 0.2) * SR), np.float32)
for src, s0, s1, dove in pz:
    if src is None: continue
    x = (V0 if src == 'v' else L2)[int(s0 * SR):int(s1 * SR)]
    if src == 'n':                                                    # la lettura nuova allo stesso livello della voce vecchia
        e1, _ = energia(x); e0, _ = energia(V0[int(R0(17) * SR):int(RF0(17) * SR)] if False else V0[:int(9 * SR)])
        rv = lambda e: float(np.mean(10 ** (e[e > -40] / 10))) ** 0.5
        x = x * (rv(e0) / max(rv(e1), 1e-6))
        f = int(0.01 * SR); x = x.copy(); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    i0 = int(dove * SR); out[i0:i0 + len(x)] += x[:len(out) - i0]
out = out / max(1.0, float(np.max(np.abs(out))) / 0.98)
# le righe nuove e i tempi delle parole
MAPPA = {0: [0], 1: [1], 7: [2], 8: [3], 9: [4], 10: [5], 11: [6], 12: [7], 13: [8], 14: [9], 15: [10], 16: [11], 17: [12], 18: [13], 19: [14], 20: [15], 21: [16],
         22: [17], 23: [18], 24: [19], 25: [20], 26: [21], 27: [22], 28: [23, 24], 29: [25], 30: [26], 31: [27], 32: [28]}
for k in range(33, 47): MAPPA[k] = [k - 4]
righe = []
for vecchia in sorted(MAPPA):
    for nuova in MAPPA[vecchia]:
        while len(righe) <= nuova: righe.append(None)
for k, v in MAPPA.items():
    if k in (17, 28, 29, 32): continue
    righe[v[0]] = CV[k]
righe[12] = {'t': NUOVE[0], 'chi': 'luc'}; righe[23] = {'t': NUOVE[1], 'chi': 'luc'}; righe[24] = {'t': NUOVE[2], 'chi': 'luc'}
righe[25] = {'t': NUOVE[3], 'chi': 'luc'}; righe[28] = {'t': NUOVE[4], 'chi': 'luc'}
parole = []
def da_vecchia(p, spost):
    return [round(p[0] + spost, 3), round(p[1] + spost, 3), p[2], MAPPA[p[3]][0], p[4]]
for p in PV:
    r = p[3]
    if 2 <= r <= 6 or r in (17, 28, 29, 32): continue
    if r <= 16: parole.append(da_vecchia(p, 0.0))
    elif r == 18: parole.append(da_vecchia(p, SPOST_LUI))
    elif r <= 27: parole.append(da_vecchia(p, 0.0))
    elif r in (30, 31): parole.append(da_vecchia(p, [d for s, s0, s1, d in pz if s == 'v' and abs(s0 - inizio_siete) < 1e-6][0] - inizio_siete))
    else: parole.append(da_vecchia(p, SPOST_CODA))
nuove_righe = {0: 12, 1: 23, 2: 24, 3: 25, 4: 28}
for s, s0, s1, dove in pz:
    if s != 'n': continue
    for p in PN:
        if s0 - 0.01 <= p[0] < s1: parole.append([round(p[0] - s0 + dove, 3), round(p[1] - s0 + dove, 3), p[2], nuove_righe[p[3]], 'luc'])
parole.sort(key=lambda p: p[0])
# l'inizio vero delle parole dopo una pausa (come voce.py)
EY, HY = energia(out); SOTTO = -50.0
for i, p in enumerate(parole):
    if p[4] == 'bisbiglio': continue
    a0, b0 = int(p[0] / HY), int(p[1] / HY); dopo, run = None, 0
    for k, z in enumerate(EY[a0:max(a0 + 1, b0 - 6)] < SOTTO):
        if z: run += 1
        else:
            if run >= 10: dopo = k
            run = 0
    if dopo is not None and dopo * HY > 0.03:
        p[0] = round(p[0] + dopo * HY, 3)
        if i and parole[i - 1][1] > p[0] - 0.02: parole[i - 1][1] = p[0]
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'pcm_s16le', os.path.join(CART, 'voce_ep1_v2.wav')], input=out.astype(np.float32).tobytes(), check=True)
json.dump(parole, open(os.path.join(B, 'assets', 'parole.json'), 'w'), ensure_ascii=False)
json.dump({str(k): v for k, v in MAPPA.items()}, open(os.path.join(B, 'assets', 'mappa_righe.json'), 'w'))
json.dump({'nota': "L'episodio 1 nell'ordine del film, versione del 29/11 sera: solo Luc (tranne il «Like e iscriviti» del biondo), niente elenco dei giochi. Fatto da voce_v2.py.",
           'righe': righe}, open(os.path.join(RADICE, 'data/horror/taxi/ep1/copione_completo.json'), 'w'), ensure_ascii=False, indent=1)
print(f'voce nuova: {len(out) / SR:.2f} s; la coda slitta di {SPOST_CODA:.2f} s; «Lui ve lo dice» di {SPOST_LUI} s')
for i, r in enumerate(righe):
    ws = [p for p in parole if p[3] == i]; print(f'{i:2d} {r["chi"]:9s} {ws[0][0]:7.2f}-{ws[-1][1]:7.2f}  {r["t"][:70]}')
