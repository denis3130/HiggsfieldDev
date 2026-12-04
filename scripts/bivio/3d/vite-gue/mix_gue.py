# mix_gue.py <video.mp4|-> <uscita.mp4|.wav> [voce.wav] [basi.wav]
# L'audio di «E se fossi nato come Guè Pequeno?» (da vite-tesla/mix_tesla.py): la voce di Luc montata da voce.py (entra a 0,5 s, già nei
# tempi del film), sotto i suoni veri CC0 (audio/licenze.json di questo video e le cartelle dei video di prima, tutte CC0) e le basi rap
# montate da basi.py. I tempi vengono da film.js: i momenti (eventi), le inquadrature (sh) e i disegni (dati, nomi, dischi, bollini) si
# leggono dal file e si calcolano con assets/parole.json, così ogni suono cade dove si vede la sua cosa anche se le inquadrature cambiano.
# Livelli: ogni suono ha un livello rispetto ai picchi della voce (il picco del pezzo usato, RMS su 50 ms), come in Tesla.
# Le basi: sotto la voce di MUS_SOTTO LU (predefinito 13) mentre Luc parla, e salgono di PAUSA_DB (predefinito 4) nelle pause lunghe
# (tra un capitolo e l'altro voce.py lascia respirare la base). Uscita a -14 LUFS, 48 kHz, AAC 256k.
# STEMS=1: scrive anche voce, suoni e musica da soli (<uscita>_voce.wav, _suoni.wav, _musica.wav). Video «-»: solo l'audio (WAV).
import sys, subprocess, os, json, re, math, tempfile
import numpy as np
from scipy.signal import butter, sosfiltfilt

VID, OUT = sys.argv[1:3]
B = os.path.dirname(os.path.abspath(__file__))
VOCE = sys.argv[3] if len(sys.argv) > 3 else '/home/user/lavoro3d/voce_gue/voce_gue.wav'
MUS = sys.argv[4] if len(sys.argv) > 4 else '/home/user/lavoro3d/vite-gue-audio/basi.wav'
SR = 48000
DUR = json.load(open(os.path.join(B, 'film.json')))['duration']
P = json.load(open(os.path.join(B, 'assets', 'parole.json')))
MUS_SOTTO, PAUSA_DB = float(os.environ.get('MUS_SOTTO', '13')), float(os.environ.get('PAUSA_DB', '4'))
A = os.path.join(B, 'audio')
CARTELLE = {'': A, 'sfx': os.path.join(B, '..', '..', 'sfx'), 'l7': os.path.join(B, '..', 'gioco7-prova', 'audio', 'sfx'),
            'g7': os.path.join(B, '..', 'gioco7-ep1', 'audio_ep1'), 't1': os.path.join(B, '..', 'taxi-ep1', 'audio'), 'ts': os.path.join(B, '..', 'vite-tesla', 'audio')}
# i file di questo video tagliati per stare leggeri nel repository: da dove comincia il pezzo tenuto, nei secondi dell'anteprima Freesound
# (i tempi qui sotto sono sempre quelli dell'anteprima intera)
INIZI = json.load(open(os.path.join(A, 'licenze.json'))).get('tagli', {})
def fpath(nome):
    c, _, n = nome.rpartition('/'); return os.path.join(CARTELLE[c], n + '.mp3')

# ------------------------------------------------------------------ i tempi di film.js
def norm(s): return re.sub(r'[.,:;!?…«»"“”]', '', s.lower())
def R(n): return next(x[0] for x in P if x[3] == n)
def T0(n): return R(n) - 0.2
def F(n): return [x for x in P if x[3] == n][-1][1]
def w(p, r=None, k=0):
    xs = [x for x in P if norm(x[2]) == norm(p) and (r is None or x[3] == r)]
    if len(xs) <= k: raise KeyError(f'{p} riga {r}')
    return xs[k][0]
JS = open(os.path.join(B, 'film.js')).read()
_b = JS[JS.index('Object.assign(e, {'):]; _b = _b[:_b.index('});')]
e = {m.group(1): eval(m.group(2)) for m in re.finditer(r"(\w+): (w\((?:'[^']*'|\"[^\"]*\"), \d+\)|R\(\d+\))", _b)}
e['fine'] = DUR
class _E(dict): __getattr__ = dict.__getitem__
E = _E(e)
def argomenti(s, i):                                       # gli argomenti di primo livello della chiamata che si apre in s[i]
    out, cur, d, q = [], '', 0, None
    for j in range(i + 1, len(s)):
        c = s[j]
        if q:
            cur += c; q = None if c == q and s[j - 1] != '\\' else q; continue
        if c in '\'"`': q = c; cur += c; continue
        if c in '([{': d += 1
        if c in ')]}':
            if d == 0: out.append(cur.strip()); return out
            d -= 1
        if c == ',' and d == 0: out.append(cur.strip()); cur = ''; continue
        cur += c
    return out
LOCALI = {'vince': R(93) + 0.95}
def valore(x):
    return eval(re.sub(r'\be\.(\w+)', r"e['\1']", x), {'e': e, 'R': R, 'T0': T0, 'F': F, **LOCALI})
def riga(i): return JS.count('\n', 0, i) + 1
SH = []                                                    # le inquadrature: (da, a, set)
for m in re.finditer(r'\bsh\(', JS):
    a = argomenti(JS, m.end() - 1)
    if len(a) >= 3 and a[2].startswith("'"): SH.append((valore(a[0]), valore(a[1]), a[2].strip("'")))
SH.sort()
def inq(t):                                                # l'inquadratura che contiene t
    return next(s for s in SH if s[0] <= t < s[1])
GRAFICA = []                                               # i disegni che entrano: (tipo, tempo)
for tipo, k in (('D.dato', 2), ('D.bollino', 2), ('D.cdPop', 2), ('D.bigliettoPop', 2), ('D.bustaPop', 2), ('D.commenti', 2), ('D.guercio', 2),
                ('pill', 3), ('bolla', 3), ('anelloOcchio', 2)):
    for m in re.finditer(r'(?<![\w.])' + re.escape(tipo) + r'\(', JS):
        a = argomenti(JS, m.end() - 1)
        try: GRAFICA.append((tipo, round(valore(a[k]), 3)))
        except Exception: pass                             # le definizioni delle funzioni (t0 come nome) e i cicli: a mano qui sotto
GRAFICA = sorted(set(GRAFICA), key=lambda g: g[1])
ETA = sorted(valore(argomenti(JS, m.end() - 1)[0]) for m in re.finditer(r'ETA\.push\(\[', JS))   # l'età e l'anno che cambiano
print(f'{len(SH)} inquadrature, {len(GRAFICA)} disegni, {len(ETA)} cambi di età; voce fino a {P[-1][1]:.2f} s, film {DUR} s')

# ------------------------------------------------------------------ l'audio dei suoni
_cache = {}
def leggi(nome):
    if nome not in _cache:
        x = subprocess.run(['ffmpeg', '-v', 'error', '-i', fpath(nome), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        _cache[nome] = np.frombuffer(x, np.float32).reshape(-1, 2).copy()
    return _cache[nome]
def rms_db(x, win):
    m = x.mean(1); n = int(win * SR); k = max(1, len(m) // n)
    if len(m) < n: return np.array([10 * np.log10(float((m ** 2).mean()) + 1e-12)])
    return 10 * np.log10((m[:k * n].reshape(k, n) ** 2).mean(1) + 1e-12)
def filtra(x, f):
    for p in [p for p in f.split(',') if p]:
        k, *v = p.split(':'); v = [float(z) for z in v]
        if k == 'lp': x = sosfiltfilt(butter(4, v[0], 'lowpass', fs=SR, output='sos'), x, axis=0)
        elif k == 'hp': x = sosfiltfilt(butter(4, v[0], 'highpass', fs=SR, output='sos'), x, axis=0)
        elif k == 'bp': x = sosfiltfilt(butter(3, v, 'bandpass', fs=SR, output='sos'), x, axis=0)
        elif k == 'eco':                                    # il ricordo: ripetizioni che si spengono (un cortile vuoto)
            y = x.copy(); d = int(v[0] * SR)
            for i in range(1, 6): y[d * i:] += x[:len(x) - d * i] * (0.5 ** i)
            x = y
    return np.ascontiguousarray(x, dtype=np.float32)

# ------------------------------------------------------------------ i suoni: (nome, inizio nel film, da dove nell'anteprima, quanto, livello, dissolvenze, filtro, giro)
# livello: il picco del pezzo (RMS 50 ms) rispetto ai picchi della voce; 0 = forte come la voce, -25 = un fondo appena udibile
EV = []
def S(nome, t, ss=0.0, dur=None, db=-12, fi=0.005, fo=0.08, filtro='', giro=False):
    EV.append(dict(nome=nome, t=t, ss=ss, dur=dur, db=db, fi=fi, fo=fo, filtro=filtro, giro=giro))
def letto(nome, a, b, ss, db, fi=0.4, fo=0.5, filtro=''):     # un fondo da a a b (in giro se il file è più corto)
    S(nome, a, ss, b - a, db, fi, fo, filtro, giro=True)
pop = lambda t, db=-12: S('t1/pop', t - 0.01, 0, 0.5, db, 0.002, 0.1)
colpo = lambda t, db=-8, filtro='': S('sfx/colpo', t - 0.02, 0, 0.62, db, 0.005, 0.25, filtro)
whoosh = lambda t, db=-10: S('l7/whoosh_profondo', t - 0.3, 0, 1.4, db, 0.03, 0.6)
fruscio = lambda t, db=-14: S('l7/whoosh_aria', t - 0.25, 0, 0.47, db, 0.02, 0.1)
clic = lambda t, db=-14: S('sfx/interruttore', t - 0.03, 0, 0.45, db, 0.002, 0.1)
tasto = lambda t, db=-10: S('t1/tasto', t - 0.02, 0, 0.6, db, 0.002, 0.15)
def salita(nome, fine, dur, db, fi=0.3):                      # una salita che finisce esattamente a «fine»
    L = len(leggi(nome)) / SR + INIZI.get(nome.split('/')[-1], 0); dur = min(dur, L - 0.05)
    S(nome, fine - dur, L - dur - 0.05, dur, db, fi, 0.04)
CD = [(0.1, 0.3), (1.65, 0.35), (4.05, 0.3), (6.75, 0.3), (8.7, 0.35)]   # gli scatti della custodia del CD
cd = lambda t, i=0, db=-14: S('cd_custodia', t - 0.03, CD[i % 5][0], CD[i % 5][1], db, 0.003, 0.08)
def risata(t, pezzo, db=-11, fo=0.6, filtro=''):            # i bambini che ridono: tre pezzi diversi della registrazione
    ss, d = {'a': (4.6, 2.2), 'b': (8.3, 2.0), 'c': (19.2, 2.8)}[pezzo]; S('bambini_ridono', t, ss, d, db, 0.05, fo, filtro)

# ================================================================ 1 · l'apertura: il cortile, il palco, lo stadio, il titolo
letto('cortile_bambini', 0.0, T0(3), 30.0, -21, 1.0, 0.5)
S('bambini_ridono', E.guercio0 - 0.25, 19.2, R(1) + 0.3 - E.guercio0 + 0.25, -12, 0.05, 0.6)   # «GUERCIO!»: i bulli che lo indicano e ridono
risata(w('te', 2) + 0.12, 'b', -11, 0.9)                     # «Ridono di te.»
letto('concerto_folla', T0(3), T0(4), 2.0, -24, 0.4, 0.3)   # il palco buio, la folla che aspetta
fruscio(E.nome3 - 0.1, -12); colpo(E.nome3, -7)             # «IL GUERCIO» diventa «GUÈ» (il lampo bianco)
S('folla_ondate', E.nome3 - 0.05, 2.3, T0(4) - E.nome3 + 0.3, -15, 0.2, 0.4)
S('stadio_folla', T0(4) - 0.05, 25.5, T0(5) - T0(4) + 0.4, -14, 0.25, 0.5)   # «E lo conoscerà tutta Italia»
whoosh(T0(5) + 0.1, -10); colpo(w('se', 5) - 0.02, -6)      # il titolo: la camera vola indietro, la cassa entra su «E se fossi nato…»
letto('sfx/amb_bosco', T0(5), T0(6), 12.0, -24, 0.6, 0.6)

# ================================================================ 2 · Natale 1980: Milano, la nursery, il papà, la palpebra
S('campane', T0(6), 2.0, T0(8) - T0(6) + 0.6, -13, 1.2, 1.0)
letto('t1/strada_notte', T0(6), T0(8), 5.0, -25, 0.5, 0.6)
letto('monitor_cuore', T0(8), T0(9), 0.3, -24, 0.2, 0.2)
S('ts/neonato', T0(8) + 0.15, 4.2, T0(9) - T0(8), -17, 0.2, 0.8)
S('macchina_scrivere', T0(9), 10.0, T0(10) - T0(9), -17, 0.05, 0.3)  # il papà giornalista che batte a macchina
letto('monitor_cuore', T0(10), T0(12) + 0.1, 5.3, -25, 0.3, 0.3)
letto('cortile_bambini', inq(R(12))[0], T0(16), 42.0, -24, 0.5, 0.6)   # il cortile: «PSST… PSST…», poi il bambino timido

# ================================================================ 3 · il bambino timido
risata(E.mira + 0.4, 'a', -10)                              # «ti prendono di mira»: «AH AH AH!»
colpo(E.bullismo - 0.05, -9)                                # «BULLISMO»
letto('sfx/pendolo_tic', T0(16), T0(19), 1.0, -25, 0.4, 0.3)
salita('sfx/riser', R(18) + 0.45, R(18) + 0.45 - R(17), -15); colpo(R(18) + 0.45, -9)   # «E il perché lo scoprirai alla fine» (il «?»)

# ================================================================ 4–5 · il rap, le Sacre Scuole
S('campanella_scuola', T0(19) + 0.05, 0.1, 3.3, -15, 0.01, 0.8)
S('penna_scrive', E.dargen - 0.6, 0.9, 2.6, -17, 0.05, 0.4)  # il quaderno delle rime
letto('sfx/amb_bosco', T0(21), T0(25), 30.0, -26, 0.6, 0.5)  # il parchetto di giorno
colpo(E.guercio23 - 0.02, -9)                               # «Diventi il Guercio»
letto('l7/grilli_notte', T0(25), T0(31), 2.0, -28, 0.5, 0.5)  # il parchetto di notte, i graffiti
letto('t1/strada_notte', T0(25), T0(31), 20.0, -29, 0.5, 0.5)
S('bomboletta_agita', T0(25) + 0.05, 0.35, max(0.4, E.writer - 0.35 - T0(25)), -15, 0.02, 0.1)
S('bomboletta', E.writer - 0.3, 5.6, E.fame + 0.5 - E.writer + 0.3, -13, 0.05, 0.2)   # Jake che scrive «FAME» sul muro
colpo(E.sacre - 0.1, -10)                                   # «SACRE SCUOLE»
S('teatro_applausi', T0(31) + 0.2, 1.0, T0(32) - T0(31) - 0.2, -17, 0.5, 1.2)   # Dargen a Sanremo
pop(E.balla - 0.12, -12)

# ================================================================ 6–7 · il Club Dogo, il nome
letto('t1/strada_notte', T0(32), inq(R(33))[0], 30.0, -25, 0.3, 0.3)
S('scratch', E.club - 0.98, 0.0, 0.95, -13, 0.005, 0.05); colpo(E.club - 0.02, -7)   # la cassa su «il Club Dogo»
S('cane', F(35) + 0.05, 1.72, 1.45, -11, 0.005, 0.2)        # il dogo argentino (dopo la frase)
fruscio(E.guercio38 - 0.15, -12); colpo(E.guercio38 + 0.35, -10)   # «Guè viene da Guercio»
S('g7/tv_accende', T0(39) - 0.05, 0.0, 1.0, -13, 0.005, 0.2)
letto('g7/tv_statica', T0(39), T0(42), 0.5, -36, 0.3, 0.3)
pop(E.city - 0.12, -13)
S('cani_lontano', T0(40) + 0.2, 0.8, T0(41) - T0(40), -27, 0.3, 0.6, 'bp:350:3200')   # la favela nel televisore
pop(E.ze - 0.12, -13)
letto('g7/neon', E.seconda - 0.3, T0(43), 2.0, -27, 0.1, 0.4)   # l'insegna che si accende lettera per lettera
for i in range(10): clic(E.seconda - 0.2 + i * 0.12, -20 - (i % 3))
colpo(w('guè', 42) - 0.02, -7)

# ================================================================ 8 · Mi Fist, i lavori, Fastlife, il contratto, i concerti
for i in range(14): cd(R(44) - 0.1 + (T0(45) - 0.3 - R(44) + 0.1) * (i + 0.5) / 14, i, -21)   # la pila dei CD masterizzati
cd(R(45) + 0.6, 1, -17); cd(R(45) + 1.4, 3, -17)            # i CD che passano di mano
colpo(E.ristampato - 0.05, -10)                             # «RISTAMPA»
S('g7/busta_scivola', E.affitto - 0.5, 0.0, 1.0, -14, 0.01, 0.2)   # l'affitto
letto('call_center', T0(47), E.magazzino - 0.05, 20.0, -21, 0.1, 0.15)
S('scatoloni', E.magazzino - 0.15, 2.6, T0(48) - E.magazzino + 0.1, -13, 0.02, 0.3)
_s = max(F(47) + 0.05, R(48) - 0.98); S('scratch', _s, 0.95 - (R(48) - _s), R(48) - _s - 0.02, -12, 0.005, 0.04)   # «Poi tutto cambia in fretta»
S('scratch_lungo', E.harsh + 0.25, 0.6, 0.6, -16, 0.005, 0.1)   # DJ Harsh
S('firma', E.firma - 0.1, 0.0, 2.5, -13, 0.01, 0.3)         # il contratto con la casa discografica
letto('concerto_folla', T0(51), E.lontano + 0.6, 30.0, -17, 0.3, 1.2)
S('folla_ondate', E.concerti - 0.1, 17.3, 3.0, -13, 0.2, 1.0)

# ================================================================ 9 · Tanta Roba, Fedez, la lite
pop(E.due - 0.08, -11)
for k in ('salmo', 'gemitaiz', 'madman'): pop(e[k] - 0.08, -14)
colpo(w('male', 58) - 0.02, -11, 'lp:500')                  # «Con Fedez, però, finirà male»
whoosh(E.storie - 0.1, -10); colpo(E.storie - 0.05, -7)     # VS
for i, d in enumerate((0.35, 0.8, 1.25, 1.9, 2.4, 3.1, 3.7)): S('sfx/notifica', E.storie + d, 0.0, 0.6, -18 - (i % 2) * 2, 0.002, 0.1)
letto('ts/ronzio', T0(60), T0(61), 2.0, -31, 0.4, 0.3)       # lo studio TV

# ================================================================ 10 · la fine di un'epoca
letto('concerto_folla', T0(64), E.siFerma + 0.5, 12.0, -21, 0.3, 0.4)
S('interruttore_grande', E.siFerma - 0.27, 0.24, 1.0, -9, 0.003, 0.4)   # «il Club Dogo si ferma»: i fari si spengono
for i in range(1, 6): clic(E.siFerma - 0.05 + i * 0.07, -16)
S('interruttore_grande', R(65) - 0.25, 0.24, 1.0, -11, 0.003, 0.4)      # tre luci separate
S('firma', E.firmi - 0.2, 0.0, 2.2, -13, 0.01, 0.3)          # Def Jam
letto('g7/neon', T0(67), E.fineEpoca + 0.7, 5.0, -26, 0.3, 0.2)
for i in range(8): clic(E.fineEpoca - 0.2 + i * 0.09, -19)   # l'insegna CLUB DOGO che si spegne
letto('sfx/amb_bosco', T0(68), T0(69), 50.0, -25, 0.5, 0.5)
tasto(E.like - 0.02, -10); pop(E.like + 0.04, -13)           # like
tasto(E.iscriviti - 0.02, -9); S('campanello', E.iscriviti + 0.15, 0.0, 1.4, -18, 0.002, 0.6)   # iscriviti, la campanella

# ================================================================ 11 · Santeria
colpo(E.santeria70 - 0.03, -8)
letto('concerto_folla', T0(71), T0(72), 44.0, -19, 0.4, 0.3)
S('concerto_folla', T0(72), 36.8, T0(73) - T0(72) + 0.2, -15, 0.2, 0.3)   # il tutto esaurito
S('concerto_folla', T0(73), 52.0, E.colpo - T0(73), -16, 0.2, 0.03)       # la festa…
S('folla_ondate', T0(73) + 0.3, 32.3, E.colpo - T0(73) - 0.3, -18, 0.2, 0.03)
S('interruttore_grande', E.colpo - 0.27, 0.24, 1.2, -6, 0.003, 0.6)       # «…arriva il colpo più duro»: tutto si spegne
colpo(E.colpo, -5, 'lp:350')

# ================================================================ 12 · gennaio 2017
letto('sfx/pendolo_tic', T0(74) + 0.3, T0(76), 0.0, -22, 0.6, 0.4)
S('auto_rombo', E.lambo76 - 0.15, 5.6, 2.2, -13, 0.01, 0.8); colpo(E.lambo76 - 0.02, -7)   # «Lamborghini»
letto('t1/strada_notte', T0(78), T0(80), 35.0, -24, 0.3, 0.3)
S('auto_rombo', T0(78) + 0.5, 1.0, 3.5, -24, 0.5, 1.0)        # l'auto gialla ferma, accesa

# ================================================================ 13 · il lato nascosto
S('auto_passa', E.troppo + 0.1 - 3.5, 0.0, 5.0, -7, 0.05, 1.0); whoosh(E.troppo + 0.05, -11)   # l'auto che passa accanto alla camera
S('campanello', T0(80) + 0.25, 0.0, 1.5, -17, 0.002, 0.6)    # la reception
letto('ts/ronzio', T0(80), T0(81), 0.0, -33, 0.3, 0.2)
S('accendino', E.sigaretta - 0.1, 1.95, 0.6, -11, 0.002, 0.2)   # «per una sigaretta»
whoosh(E.scoppia, -10); colpo(E.scoppia + 0.02, -10, 'lp:600')   # «scoppia un incendio»
S('sfx/fuoco', E.scoppia - 0.05, 5.0, T0(82) - E.scoppia + 0.05, -18, 0.6, 0.15)
S('allarme_incendio', E.scoppia - 0.05, 0.3, T0(82) - E.scoppia + 0.05, -16, 0.03, 0.05, giro=True)
S('corsa_corridoio', E.scappi - 1.0, 15.6, T0(82) - E.scappi + 1.0, -16, 0.1, 0.05)   # «E tu scappi»
S('sfx/heart60', T0(82) + 0.1, 0.0, T0(83) - T0(82) + 0.4, -17, 0.3, 0.6)   # le droghe: solo il cuore
letto('ts/ronzio', T0(83), T0(84), 4.0, -31, 0.4, 0.3)

# ================================================================ 14 · solo Guè, la tequila
letto('g7/neon', T0(84), E.togli + 0.9, 10.0, -24, 0.4, 0.4)
for i in range(3, 10): clic(E.togli - 0.05 + (i - 3) * 0.11, -16)   # le lettere di PEQUENO che si spengono
letto('g7/neon', E.togli + 0.8, T0(88), 18.0, -28, 0.3, 0.3)
whoosh(T0(87) + 0.2, -13)                                    # «sei solo Guè»: la camera si allontana
S('bottiglie', E.tequila - 0.12, 1.55, 0.9, -11, 0.003, 0.3)  # la bottiglia sul bancone

# ================================================================ 15 · il ritorno, Sanremo, il Forum, San Siro
S('neon_accende', E.torna - 0.25, 0.0, 2.4, -14, 0.005, 0.6); colpo(E.torna - 0.02, -7)   # l'insegna CLUB DOGO che si riaccende
letto('teatro_applausi', T0(91), T0(93), 9.0, -24, 0.5, 0.3)   # Sanremo, la sala
S('teatro_applausi', E.vincete - 0.1, 0.3, 1.8, -13, 0.05, 0.4); S('t1/esulta', E.vincete - 0.05, 0.0, 1.6, -15, 0.02, 0.4)
colpo(E.vincete - 0.02, -8)                                  # «Vincete.» (il lampo)
S('fischi_buu', E.fischia - 0.2, 11.8, T0(94) - E.fischia + 0.35, -12, 0.08, 0.3)   # «E il teatro vi fischia»
S('buu', E.fischia - 0.25, 4.5, T0(94) - E.fischia + 0.35, -15, 0.15, 0.3)
S('concerto_folla', T0(94) - 0.03, 36.5, T0(95) - T0(94) + 0.3, -15, 0.05, 0.4)   # il Forum: dieci sere
S('stadio_folla', T0(95) - 0.05, 44.5, T0(96) - T0(95) + 0.4, -12, 0.15, 0.4)      # «E il 28 giugno, San Siro»
letto('concerto_folla', T0(96), T0(97), 2.0, -17, 0.3, 0.3)
for k, ss in (('marra96', 2.3), ('elodie', 17.3), ('sfera96', 32.3), ('lazza', 2.3)): S('folla_ondate', e[k] - 0.1, ss, 1.8, -16, 0.15, 0.8)
letto('cortile_bambini', T0(97) - 0.05, w('adesso', 97) - 0.25, 56.5, -22, 0.15, 0.25)   # il cortile di allora
risata(R(97) + 0.3, 'b', -20, 0.4, 'lp:2500')
salita('sfx/riser', w('adesso', 97) - 0.05, 1.8, -16)
S('stadio_folla', w('adesso', 97) - 0.1, 4.8, w('stadio', 97) - w('adesso', 97) + 0.2, -15, 0.06, 0.15)   # «adesso ha davanti uno stadio»: la folla sotto le parole…
S('stadio_folla', w('stadio', 97) + 0.05, 26.0, T0(98) - w('stadio', 97) + 0.6, -7, 0.04, 1.0)   # …e il boato su «stadio»
colpo(w('stadio', 97) + 0.05, -9)

# ================================================================ 16 · in TV
S('mappamondo', T0(99) + 0.1, 1.0, T0(100) - T0(99) - 0.1, -20, 0.4, 0.6)
letto('ts/ronzio', T0(100), T0(103), 6.0, -31, 0.4, 0.3)    # lo studio di «Belve»
colpo(E.belve - 0.1, -10)
letto('sfx/pendolo_tic', T0(103), T0(104), 3.0, -27, 0.4, 0.3)

# ================================================================ 17 · il Guercio nei palasport
letto('stadio_folla', T0(104), T0(105), 100.0, -21, 0.5, 0.3)   # l'Ippodromo
colpo(E.santeria104 - 0.03, -8)
letto('stadio_folla', T0(105), T0(106), 86.0, -17, 0.3, 0.3)
letto('stadio_folla', T0(106), E.esplode - 0.1, 63.5, -24, 0.3, 0.1)   # Marracash chiede: la folla aspetta
S('stadio_folla', F(106) - 0.2, 13.6, T0(107) - F(106) + 0.6, -6, 0.04, 0.8)   # «E la folla esplode» (sull'ultima sillaba)
S('folla_ondate', F(106) - 0.2, 2.6, 2.4, -13, 0.1, 0.8)
S('coriandoli', F(106) - 0.1, 0.0, 0.39, -9, 0.001, 0.1); S('coriandoli', F(106) + 0.08, 0.0, 0.39, -12, 0.001, 0.1)
letto('g7/neon', T0(107), T0(110), 22.0, -28, 0.4, 0.3)
salita('sfx/riser', E.il109 - 0.1, E.il109 - 0.1 - R(108) + 0.3, -15)   # «Il titolo?»
S('sfx/stoffa', E.il109 - 0.12, 0.0, 1.0, -9, 0.005, 0.3); whoosh(E.il109 + 0.1, -11)   # il telo che cade
colpo(w('guercio', 109) - 0.02, -8)
letto('cortile_bambini', T0(110), T0(111), 60.0, -27, 0.5, 0.4, 'lp:3000')   # il cortile vuoto, le voci di allora
risata(E.soprannome110 - 0.05, 'c', -15, 1.0, 'lp:2200,eco:0.11')
S('g7/carta_gira', E.stampato - 0.35, 0.0, 1.0, -13, 0.005, 0.2)   # il biglietto

# ================================================================ 18 · la fine
S('stadio_folla', T0(112) - 0.05, 52.5, T0(113) - T0(112) + 0.5, -17, 0.3, 1.8)
whoosh(T0(112) + 0.4, -13)
letto('sfx/amb_bosco', T0(113), DUR, 60.0, -25, 0.6, 2.5)
letto('cortile_bambini', T0(113), DUR, 66.0, -30, 0.8, 2.5)

# ------------------------------------------------------------------ i disegni che entrano: un suono leggero per tipo (come nei video di Senti Qua!)
GIA = {round(x['t'], 1) for x in EV}
for tipo, t in GRAFICA:
    if tipo == 'D.dato': fruscio(t + 0.05, -15)
    elif tipo == 'pill': pop(t + 0.08, -16)
    elif tipo == 'bolla': pop(t + 0.06, -13)
    elif tipo == 'D.cdPop': cd(t + 0.1, int(t * 7), -14); pop(t + 0.12, -17)
    elif tipo == 'D.bollino': pop(t + 0.1, -10); S('t1/tasto', t + 0.06, 0.0, 0.5, -17, 0.002, 0.15)
    elif tipo == 'D.bigliettoPop': pass                        # già sopra (carta_gira)
    elif tipo == 'D.bustaPop': pass
    elif tipo == 'D.commenti': pop(t + 0.1, -10)
    elif tipo == 'D.guercio': pass
    elif tipo == 'anelloOcchio': fruscio(t + 0.1, -15)
for t in ETA[1:]: S('t1/tasto', t + 0.12, 0.0, 0.5, -21, 0.002, 0.15)   # l'età e l'anno che cambiano in alto

if os.environ.get('ELENCO'):                               # ELENCO=file.json: scrive solo l'elenco dei suoni (per tagliare i file) ed esce
    json.dump(EV, open(os.environ['ELENCO'], 'w'), indent=0); sys.exit()

# ------------------------------------------------------------------ somma dei suoni
VOCEx =subprocess.run(['ffmpeg', '-v', 'error', '-i', VOCE, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
VOCEx = np.frombuffer(VOCEx, np.float32)
_r = rms_db(VOCEx[:, None].repeat(2, 1), 0.05); VREF = float(np.percentile(_r[_r > -45], 95))
N = int(round(DUR * SR))
bus = np.zeros((N + SR, 2), np.float32)
mancano = sorted({x['nome'] for x in EV if not os.path.exists(fpath(x['nome']))})
if mancano: sys.exit('mancano: ' + ', '.join(mancano))
for x in EV:
    src = leggi(x['nome']); L = len(src); off = INIZI.get(x['nome'].split('/')[-1], 0.0)
    i0 = int(round((x['ss'] - off) * SR)); n = int(round((x['dur'] if x['dur'] is not None else L / SR - x['ss'] + off) * SR))
    if n <= int(0.02 * SR): continue
    if i0 < 0: sys.exit(f"{x['nome']}: il pezzo comincia prima del file tagliato ({x['ss']} s)")
    if x['giro']:
        i0 %= L; seg = np.concatenate([src[i0:]] + [src] * (1 + n // L))[:n].copy()
    else:
        seg = src[i0:i0 + n].copy()
        if len(seg) < n: print(f"  attenzione: {x['nome']} finisce prima ({x['ss']} + {x['dur']:.2f} s)"); n = len(seg)
    if x['filtro']: seg = filtra(seg, x['filtro'])
    pk = float(rms_db(seg, 0.05).max()); cima = float(20 * np.log10(np.abs(seg).max() + 1e-9))
    g = min(VREF + x['db'] - pk, -1.0 - cima)                # mai un suono da solo oltre -1 dBFS (i suoni secchi, come la carta, hanno picchi alti)
    t = np.arange(n) / SR; env = np.ones(n, np.float32)
    if x['fi'] > 0: env *= np.clip(t / x['fi'], 0, 1)
    if x['fo'] > 0: env *= np.clip((n / SR - t) / x['fo'], 0, 1)
    seg *= (env * 10 ** (g / 20))[:, None]
    j = int(round(x['t'] * SR))
    if j < 0: seg = seg[-j:]; j = 0
    k = min(len(seg), len(bus) - j); bus[j:j + k] += seg[:k]
bus = bus[:N]
print(f'voce: picchi a {VREF:.1f} dB; {len(EV)} suoni; picco dei suoni {20 * math.log10(np.abs(bus).max() + 1e-9):.1f} dBFS')
_h = SR // 2; _p = np.abs(bus[:N // _h * _h]).max(1).reshape(-1, _h).max(1)
print('dove il limitatore lavora di più (s: dBFS prima del limitatore a -4):',
      ' '.join(f'{i / 2:.1f}:{20 * math.log10(_p[i]):+.0f}' for i in np.argsort(_p)[::-1][:12] if _p[i] > 0.63))

# ------------------------------------------------------------------ le basi: sotto la voce, più su nelle pause lunghe
def lufs(file, raw=False):
    a = (['-f', 'f32le', '-ar', str(SR), '-ac', '2'] if raw else []) + ['-i', file]
    o = subprocess.run(['ffmpeg', '-hide_banner', '-nostats'] + a + ['-filter_complex', 'ebur128=framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', o)[-1])
mus = subprocess.run(['ffmpeg', '-v', 'error', '-i', MUS, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
mus = np.frombuffer(mus, np.float32).reshape(-1, 2)[:N].copy()
if len(mus) < N: mus = np.pad(mus, ((0, N - len(mus)), (0, 0)))
Lv, Lm = lufs(VOCE), lufs(MUS)
blocchi = []                                               # quando parla Luc (pause più corte di 0,7 s unite)
for p in P:
    if blocchi and p[0] - blocchi[-1][1] < 0.7: blocchi[-1][1] = p[1]
    else: blocchi.append([p[0], p[1]])
su = np.zeros(N, np.float32); t = np.arange(N) / SR
for (a0, a1), (b0, b1) in zip(blocchi, blocchi[1:] + [[DUR + 5, DUR + 5]]):
    s0, s1 = a1 + 0.15, b0 - 0.05                            # sale dopo la frase, scende prima della frase dopo
    if s1 - s0 < 0.6: continue
    r_su, r_giu = min(0.5, (s1 - s0) / 2), min(0.3, (s1 - s0) / 2)
    k = np.clip((t - s0) / r_su, 0, 1) * np.clip((s1 - t) / r_giu, 0, 1)
    k = k * k * (3 - 2 * k); su = np.maximum(su, k)
su[:int(blocchi[0][0] * SR)] = np.maximum(su[:int(blocchi[0][0] * SR)], 0)
gm = (Lv - Lm) - MUS_SOTTO
mus *= (10 ** ((gm + PAUSA_DB * su) / 20))[:, None]
print(f'voce {Lv:.1f} LUFS, basi {Lm:.1f} LUFS: basi a {gm:+.1f} dB (-{MUS_SOTTO} LU sotto la voce, +{PAUSA_DB} dB nelle pause)')

# ------------------------------------------------------------------ il mix
tmp = tempfile.mkdtemp(); FS, FM = os.path.join(tmp, 'suoni.f32'), os.path.join(tmp, 'musica.f32')
bus.astype('<f4').tofile(FS); mus.astype('<f4').tofile(FM)
STEMS = os.environ.get('STEMS') == '1'
ingressi = ([] if VID == '-' else ['-i', VID]) + ['-i', VOCE, '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', FS, '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', FM]
b0 = 0 if VID == '-' else 1
fc = [f'[{b0}:a]aresample={SR},aformat=channel_layouts=stereo,apad,atrim=0:{DUR}[voce]',
      f'[{b0 + 1}:a]alimiter=limit=0.63:attack=3:release=60:level=0[bus]', f'[{b0 + 2}:a]anull[mus]']
if STEMS:
    d = os.path.splitext(OUT)[0]
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + ingressi + ['-filter_complex', ';'.join(fc), '-map', '[voce]', d + '_voce.wav', '-map', '[bus]', d + '_suoni.wav',
                    '-map', '[mus]', d + '_musica.wav'], check=True)
mix = '[voce][bus][mus]amix=inputs=3:normalize=0,'
mis = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-v', 'info'] + ingressi + ['-filter_complex', ';'.join(fc + [mix + 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json[out]']),
                      '-map', '[out]', '-f', 'null', '-'], capture_output=True, text=True, check=True).stderr
m = json.loads(mis[mis.rindex('{'):mis.rindex('}') + 1])
ln = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
      f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
print('misura del mix:', m['input_i'], 'LUFS, picco', m['input_tp'], 'dBTP')
fc.append(mix + ln + f',aresample={SR},alimiter=limit=0.84:attack=1:release=50:level=0:latency=1[out]')
if VID == '-':
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + ingressi + ['-filter_complex', ';'.join(fc), '-map', '[out]', '-c:a', 'pcm_s16le', OUT], check=True)
else:
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + ingressi + ['-filter_complex', ';'.join(fc), '-map', '0:v', '-map', '[out]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k',
                    '-shortest', '-movflags', '+faststart', OUT], check=True)
print('ok', OUT)
