# mix_tesla.py <video.mp4> <uscita.mp4> <voce.wav> [musica]
# L'audio del video su Nikola Tesla: la voce di Luc montata da voce.py (entra a 0,4 s), sotto i suoni veri CC0 (audio/licenze.json di questo
# video, ../../sfx, ../gioco7-prova/audio/sfx, ../gioco7-ep1/audio_ep1, ../taxi-ep1/audio) e la musica scelta da me (l'utente ha detto
# «scegline una adatta»): gli archi in tensione CC0 (../../musica/archi_tensione.mp3) da 12 s in poi, così il pezzo forte cade sulla fine.
# I tempi dei suoni vengono da assets/parole.json, come le inquadrature di film.js. I passi sono messi uno per uno sui passi delle gambe
# dei pupazzi (passo = sin(w t) in film.js: il piede tocca terra quando il seno vale ±1). Ogni suono ha un livello relativo alla voce
# (il picco del suono rispetto ai picchi della voce), così non conta quanto è forte la registrazione. Uscita a -14 LUFS, 48 kHz.
# STEMS=1: scrive anche voce, suoni e musica da soli (per controllare i livelli), senza il video.
# MAPPA=pezzi.json: il video rimontato (rimonta_tesla.py): [[a, b], ...] i pezzi del film in secondi nell'ordine nuovo. Ogni suono va
# col suo pezzo (quelli dei pezzi tolti spariscono; le rincorse prima di un taglio restano col pezzo dopo), i passi si tagliano come
# il video, la musica resta continua e finisce nello stesso punto (il pezzo forte sulla fine). La voce va data già rimontata.
import sys, subprocess, os, json, unicodedata, re, math, tempfile
import numpy as np
VID, OUT, VOCE = sys.argv[1:4]
B = os.path.dirname(os.path.abspath(__file__))
MUS = sys.argv[4] if len(sys.argv) > 4 else os.path.join(B, '..', '..', 'musica', 'archi_tensione.mp3')
A = os.path.join(B, 'audio'); SFX = os.path.join(B, '..', '..', 'sfx'); L7 = os.path.join(B, '..', 'gioco7-prova', 'audio', 'sfx')
G7 = os.path.join(B, '..', 'gioco7-ep1', 'audio_ep1'); T1 = os.path.join(B, '..', 'taxi-ep1', 'audio')
DUR0 = DUR = json.load(open(os.path.join(B, 'film.json')))['duration']
SEG = json.load(open(os.environ['MAPPA'])) if os.environ.get('MAPPA') else None
if SEG: DUR = round(sum(b - a for a, b in SEG), 4)
P = json.load(open(os.path.join(B, 'assets', 'parole.json')))
MUS_OFF, MUS_DB = 12.0 + (DUR0 - DUR), float(os.environ.get('MUS_DB', '-10'))
def norm(s): return re.sub(r"[^a-z0-9']", '', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode())
def w(p, r=None, n=0):
    x = [x for x in P if norm(x[2]) == norm(p) and (r is None or x[3] == r)]
    if not x: raise KeyError(p)
    return x[n][0]
R = lambda n: next(x[0] for x in P if x[3] == n)
f = lambda d, n: os.path.join(d, n)
def durata(fi): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', fi], capture_output=True, text=True).stdout)
def leggi(fi, sr=48000):
    a = subprocess.run(['ffmpeg', '-v', 'error', '-i', fi, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(a, np.float32)
_cache = {}
def picco(fi, ss=0.0, dur=None):                       # il picco del suono (RMS su 50 ms, dB) nel pezzo usato
    if fi not in _cache: _cache[fi] = leggi(fi, 8000)
    x = _cache[fi]; a = int(ss * 8000); b = len(x) if dur is None else min(len(x), int((ss + dur) * 8000)); x = x[a:b]
    n = 400; m = max(1, len(x) // n)
    if len(x) < n: return 20 * math.log10(math.sqrt(float((x ** 2).mean()) + 1e-12))
    r = np.sqrt((x[:m * n].reshape(m, n) ** 2).mean(1) + 1e-12); return float(20 * np.log10(r.max()))

_cache48 = {}
def picco_campione(fi, ss=0.0, dur=None):              # il picco istantaneo del pezzo usato (dB): i suoni brevissimi (scintille, clic)
    if fi not in _cache48: _cache48[fi] = leggi(fi, 48000)   # hanno l'RMS basso ma il picco alto: senza questo limite si alzano troppo
    x = _cache48[fi]; a = int(ss * 48000); b = len(x) if dur is None else min(len(x), int((ss + dur) * 48000))
    return float(20 * np.log10(np.percentile(np.abs(x[a:b]), 99.95) + 1e-9))
TETTO = 0.0                                              # nessun suono da solo arriva a 0 dBFS; i picchi secchi li taglia il limitatore sugli effetti
LIMITE = 0.63                                            # il limitatore sulla somma degli effetti: picchi a -4 dBFS (la voce arriva a -0,3)

# ------------------------------------------------------------------ i tempi (gli stessi di film.js)
e = dict(fulmini=w('fulmini', 0), levatrice=R(1), tempesta=w('tempesta', 1), madre=w('madre', 1), luce=w('luce', 1), smiljan=R(2), nikola=w('nikola', 2),
         ny=R(3), centesimi=w('quattro', 3), edison=R(4), cinquanta=w('cinquantamila', 4), riusci=w('riuscì', 4), rise=R(5), tu=w('tu', 5), mistero=R(6),
         morte6=w('morte', 6), corrente=R(7), contratto=R(8), strappo=w('strappò', 8), westing=w('westinghouse', 8), alberghi=R(9), camere=w('camere', 9),
         tre=w('tre', 9), torre=R(10), fili=w('fili', 10), a1917=w('1917', 10), dinamite=w('dinamite', 10), strana=R(11), piccione=w('piccione', 11),
         vecchio=R(12), bianca=w('bianca', 12), amavo=R(13), mori=R(14), luce2=w('luce', 14), a78=R(15), giornali=w('giornali', 15), morte15=w('morte', 15),
         gennaio=R(16), cameriera=R(17), entro=w('entrò', 17), morto=w('morto', 17), numero=R(18), n3327=w('3327', 18), divisibile=w('divisibile', 18),
         governo=R(19), raggio2=w('il', 19, 1), corte=R(20), torto=w('torto', 20), citando=w('citando', 20), cta=R(21), scrivilo=w('scrivilo', 21))
E = type('E', (), e)
tS, tA, tNY, tE, tR, tM = E.levatrice - 0.2, E.smiljan - 0.2, E.ny - 0.2, E.edison - 0.2, E.rise - 0.2, E.mistero - 0.2
tC = E.corrente - 0.2                                    # la città (in film.js: tC + 1.1 con tC = corrente - 0.2 - 1.1)
td = E.dinamite + 0.1                                    # lo scoppio della torre
print('tempi:', {k: round(v, 2) for k, v in e.items()})

# ------------------------------------------------------------------ i passi, uno per uno sui piedi dei pupazzi
SR = 48000
passi_src = leggi(f(A, 'passi_legno.mp3'), SR)
CAMPIONI = [passi_src[int((t - 0.03) * SR): int((t + 0.30) * SR)].copy() for t in (1.05, 1.75, 2.45, 3.0, 26.65, 27.15, 30.05, 30.8)]
for c in CAMPIONI: c[-int(0.04 * SR):] *= np.linspace(1, 0, int(0.04 * SR))          # ogni passo finisce senza scatti
def piedi(a, b, om, fase=0.0):                            # i tempi in cui sin(om (t + fase)) = ±1 tra a e b
    out = []; k = math.ceil((om * (a + fase) - math.pi / 2) / math.pi)
    while True:
        t = (math.pi / 2 + k * math.pi) / om - fase
        if t > b: break
        if t >= a: out.append(t)
        k += 1
    return out
passi = np.zeros(int((DUR0 + 1) * SR), np.float32)
def metti(tempi, db, morbido=False):
    for i, t in enumerate(tempi):
        c = CAMPIONI[(i * 3 + int(t * 7)) % len(CAMPIONI)]
        if morbido: c = np.convolve(c, np.ones(9) / 9, mode='same')          # sul tappeto: il passo più ovattato
        g = 10 ** (db / 20) * (0.85 + 0.3 * ((i * 37) % 10) / 10)
        a = int(t * SR); passi[a:a + len(c)] += c[:len(passi) - a] * g
# New York 1884: la passerella e il molo di legno (fermo per i quattro centesimi)
metti([t for t in piedi(tNY + 0.3, tNY + 5.9, 7) if not (E.centesimi - 0.4 < t < E.centesimi + 1.1)], -2)
# il corridoio del 1900, sul tappeto (Tesla adulto, passo = sin 5,6 t, fino all'arrivo davanti alla 207)
metti(piedi(E.alberghi - 0.2 + 0.05, E.tre - 0.4, 5.6), -6, morbido=True)
# l'edicola: Tesla vecchio sul marciapiede (1,6 s)
metti(piedi(E.giornali - 0.15, E.giornali - 0.15 + 1.6, 4.9), -5)
# i due agenti con gli scatoloni (il secondo parte 0,56 s dopo), che si avvicinano
for dz in (0.0, 1.4):
    a0 = E.governo - 0.2 + dz * 0.4
    tt = piedi(max(a0, E.governo - 0.2), a0 + 6.0, 7, dz)
    for t in tt: metti([t], -14 + 9 * (t - a0) / 6.0, morbido=True)
def rimonta(x):                                           # i pezzi nell'ordine nuovo, 5 ms di dissolvenza a ogni taglio
    out = []; fd = int(0.005 * SR); r = np.linspace(0, 1, fd, dtype=np.float32)
    for a, b in SEG:
        y = x[int(round(a * SR)):int(round(b * SR))].copy(); y = np.pad(y, (0, int(round(b * SR)) - int(round(a * SR)) - len(y)))
        y[:fd] *= r; y[-fd:] *= r[::-1]; out.append(y)
    return np.concatenate(out)
if SEG: passi = rimonta(passi)
tmp = tempfile.mkdtemp(); PASSI = os.path.join(tmp, 'passi.wav')
import wave
with wave.open(PASSI, 'wb') as wv:
    wv.setnchannels(1); wv.setsampwidth(2); wv.setframerate(SR); wv.writeframes((np.clip(passi, -1, 1) * 32767).astype('<i2').tobytes())

# ------------------------------------------------------------------ i suoni: (file, inizio nel film, da dove nel file, quanto, livello rispetto alla voce, dissolvenza in, out, filtro)
# livello: il picco del suono rispetto ai picchi della voce (0 = forte come la voce; -20 = un fondo appena sotto)
def coda(fi, fine, dur, db, a=0.2, b=0.05, filtro=''):    # un suono che sale e finisce esattamente a «fine» (le salite)
    L = durata(fi); dur = min(dur, L - 0.05); return (fi, fine - dur, L - dur - 0.05, dur, db, a, b, filtro)
pop = lambda t, db=-10: (f(T1, 'pop.mp3'), t, 0.0, 0.5, db, 0.002, 0.1, '')
colpo = lambda t, db=-6, filtro='': (f(SFX, 'colpo.mp3'), t - 0.02, 0.0, 0.65, db, 0.005, 0.25, filtro)
whoosh = lambda t, db=-10: (f(L7, 'whoosh_profondo.mp3'), t - 0.3, 0.0, 1.4, db, 0.03, 0.6, '')
pz = [
    # 0 · il temporale a Smiljan: pioggia e vento; i tuoni sui lampi (0,25 · 1,9 · «fulmini»)
    (f(SFX, 'pioggia_vento.mp3'), 0.0, 2.0, tS + 0.2, -15, 0.05, 0.5, ''),
    (f(SFX, 'tuono.mp3'), 0.1, 1.5, tS - 0.1, -1, 0.005, 0.4, ''),
    # 1 · la stanza: la pioggia dietro la finestra, il tuono attraverso i muri, il neonato
    (f(SFX, 'tuono.mp3'), tS - 0.1, 1.5 + tS - 0.2, 2.6, -12, 0.1, 1.2, 'lowpass=f=700'),
    (f(SFX, 'pioggia_finestra.mp3'), tS - 0.1, 1.0, tA - tS + 0.6, -19, 0.3, 0.8, 'lowpass=f=2800'),
    (f(A, 'neonato.mp3'), tS + 0.05, 4.2, 2.8, -6, 0.05, 0.9, ''),
    (f(SFX, 'tuono.mp3'), E.tempesta - 0.2, 4.85, 2.6, -9, 0.02, 1.2, 'lowpass=f=900'),
    (f(SFX, 'tuono.mp3'), 9.1, 20.9, 2.4, -17, 0.05, 1.0, 'lowpass=f=600'),
    # 2 · l'alba: il vento tra gli alberi; il nome
    whoosh(tA, -9),
    (f(SFX, 'amb_bosco.mp3'), tA - 0.1, 5.0, tNY - tA + 0.3, -21, 0.8, 0.6, ''),
    (f(L7, 'whoosh_aria.mp3'), E.nikola - 0.5, 0.0, 0.5, -10, 0.02, 0.1, ''), colpo(E.nikola - 0.12, -5),
    # 3 · New York, 1884: il porto coi gabbiani, la sirena della nave; le monete
    (f(A, 'porto.mp3'), tNY - 0.05, 3.0, tE - tNY + 0.2, -17, 0.3, 0.5, ''),
    (f(A, 'sirena_nave.mp3'), tNY + 0.05, 11.2, 3.0, -5, 0.1, 1.0, ''),
    pop(E.centesimi - 0.05, -9), pop(E.centesimi + 0.15, -13),
    # 4 · l'officina: il ronzio delle macchine, le scintille di Tesla che lavora; i 50.000 dollari; «ci riuscì»: l'interruttore, la corrente
    (f(A, 'ronzio.mp3'), tE - 0.05, 0.0, E.riusci - tE + 0.1, -23, 0.3, 0.2, 'loop'),
    *[(f(A, 'scintilla.mp3'), t, 0.0, 0.3, -11, 0.002, 0.08, '') for t in (25.55, 26.95, 27.9, 29.2, 30.15)],
    pop(E.cinquanta - 0.1, -9),
    (f(SFX, 'interruttore.mp3'), E.riusci - 0.12, 0.0, 0.45, -7, 0.002, 0.1, ''),
    (f(A, 'crepitio.mp3'), E.riusci - 0.05, 0.0, 1.6, -13, 0.02, 0.8, ''), pop(E.riusci + 0.05, -11),
    (f(A, 'ronzio.mp3'), E.riusci, 2.0, tM - E.riusci + 0.1, -17, 0.4, 0.8, 'loop'),
    # 5 · Edison ride
    pop(E.rise - 0.1, -11), (f(A, 'risata.mp3'), tR + 0.02, 0.15, tM - tR - 0.1, -10, 0.02, 1.6, ''),
    # 6 · loop: «Ma il vero mistero arrivò dopo la sua morte.» Il corridoio buio, la luce che sfarfalla, la salita e il colpo
    whoosh(tM, -8), (f(G7, 'neon.mp3'), tM, 0.0, tC - tM, -24, 0.3, 0.3, ''),
    coda(f(SFX, 'riser.mp3'), E.morte6, E.morte6 - tM - 0.1, -15), colpo(E.morte6, -5),
    # 7 · la corrente: l'interruttore della centrale, la città che si accende, i grilli della notte
    (f(SFX, 'interruttore.mp3'), E.corrente - 0.35, 0.0, 0.45, -6, 0.002, 0.1, ''),
    (f(A, 'crepitio.mp3'), E.corrente - 0.3, 3.0, 2.6, -13, 0.02, 1.4, ''),
    (f(L7, 'whoosh_aria.mp3'), E.corrente - 0.25, 0.0, 0.5, -12, 0.02, 0.1, ''),
    (f(A, 'ronzio.mp3'), tC, 5.0, E.contratto - tC, -25, 0.4, 0.6, 'loop'),
    (f(L7, 'grilli_notte.mp3'), tC, 2.0, E.contratto - tC, -26, 0.5, 0.6, ''),
    # 8 · l'ufficio: l'orologio; il contratto strappato (due strappi)
    (f(SFX, 'pendolo_tic.mp3'), E.contratto - 0.2, 0.0, E.alberghi - E.contratto, -24, 0.3, 0.5, 'loop'),
    (f(A, 'strappo.mp3'), E.strappo - 0.4, 0.0, 1.75, 0, 0.01, 0.4, ''),
    # 9 · gli alberghi: le spunte e le croci, il «÷ 3», la porta 207 che si apre
    pop(E.camere - 0.1, -10), pop(E.camere + 0.05, -14), pop(E.tre - 0.35, -8),
    (f(SFX, 'porta_cigola.mp3'), E.tre - 0.35, 0.05, 1.6, -12, 0.02, 0.5, ''),
    # 10 · la torre (1901): il vento nel prato; le scariche dalla cupola
    (f(SFX, 'amb_bosco.mp3'), E.torre - 0.2, 20.0, E.a1917 - E.torre - 0.05, -21, 0.4, 0.4, ''),
    (f(A, 'scarica.mp3'), E.fili - 0.4, 0.0, E.a1917 - E.fili + 0.1, -12, 0.05, 0.5, 'loop'),
    (f(A, 'crepitio.mp3'), E.fili - 0.4, 6.0, E.a1917 - E.fili + 0.1, -16, 0.1, 0.5, ''),
    # 11 · 1917: il vento grigio, la tensione, il detonatore, lo scoppio e il rombo che resta
    (f(SFX, 'amb_bosco.mp3'), E.a1917 - 0.25, 30.0, td - E.a1917 + 0.4, -19, 0.4, 0.3, ''),
    coda(f(SFX, 'riser.mp3'), td - 0.05, 2.4, -15),
    (f(SFX, 'interruttore.mp3'), td - 0.1, 0.0, 0.45, -9, 0.002, 0.1, ''),
    (f(A, 'esplosione.mp3'), td, 0.0, 3.2, -1, 0.002, 1.4, ''),
    (f(SFX, 'tuono.mp3'), td + 0.2, 5.0, 3.2, -9, 0.1, 1.6, 'lowpass=f=450'),
    colpo(td + 1.05, -8, 'lowpass=f=500'),                           # la torre che tocca terra (cade tutta in 0,9 s)
    # 12 · loop: «… era un piccione.» Il parco, le ali della colomba che scende, l'atterraggio, il colpo
    (f(SFX, 'amb_bosco.mp3'), E.strana - 0.3, 40.0, E.amavo - E.strana + 0.1, -25, 1.0, 0.5, ''),
    *[(f(A, 'ali.mp3'), t, 0.1, 0.9, db, 0.01, 0.2, '') for t, db in ((E.strana - 0.1, -11), (E.strana + 0.8, -13), (E.strana + 1.7, -14), (E.strana + 2.5, -14))],
    (f(A, 'ali_corte.mp3'), E.piccione - 0.15, 0.0, 1.1, -10, 0.005, 0.3, ''), colpo(E.piccione + 0.02, -9),
    (f(A, 'piccioni.mp3'), E.strana + 0.6, 1.0, E.vecchio - E.strana - 0.8, -22, 0.5, 0.5, ''),
    # 13 · da vecchio coi piccioni; la bianca che gli vola sulla mano
    (f(A, 'piccioni.mp3'), E.vecchio - 0.2, 4.3, E.amavo - E.vecchio, -15, 0.4, 0.6, ''),
    (f(A, 'ali.mp3'), E.bianca - 0.95, 0.1, 0.9, -13, 0.01, 0.2, ''), (f(A, 'ali_corte.mp3'), E.bianca - 0.2, 0.0, 1.1, -10, 0.005, 0.3, ''),
    # 14 · «La amavo…»: la stanza di giorno, la colomba sul davanzale
    (f(A, 'piccioni.mp3'), E.amavo - 0.2, 9.0, E.mori - E.amavo, -23, 0.4, 0.5, ''),
    # 15 · di notte: l'orologio; la salita fino alla luce accecante
    (f(SFX, 'pendolo_tic.mp3'), E.mori - 0.2, 2.0, E.a78 - E.mori, -25, 0.3, 0.4, 'loop'),
    coda(f(SFX, 'riser.mp3'), E.luce2, 2.2, -13), (f(L7, 'whoosh_aria.mp3'), E.luce2 - 0.2, 0.0, 0.5, -11, 0.02, 0.1, ''), colpo(E.luce2, -7),
    # 16 · il raggio immaginato: i biplani, il raggio che crepita, gli scoppi lontani
    (f(A, 'aereo.mp3'), E.a78 - 0.2, 1.0, E.giornali - E.a78 + 0.05, -15, 0.4, 0.4, ''),
    (f(A, 'scarica.mp3'), E.a78 + 0.9, 0.0, E.giornali - E.a78 - 1.05, -15, 0.05, 0.4, 'loop'),
    (f(A, 'crepitio.mp3'), E.a78 + 0.9, 9.0, E.giornali - E.a78 - 1.05, -18, 0.1, 0.4, ''),
    (f(A, 'esplosione.mp3'), E.a78 + 1.4, 0.0, 1.6, -18, 0.005, 0.8, 'lowpass=f=1200'),
    (f(A, 'esplosione.mp3'), E.a78 + 3.3, 0.0, 1.4, -20, 0.005, 0.8, 'lowpass=f=1000'),
    # 17 · l'edicola: il giornale; la salita fino a «morte», il colpo
    (f(G7, 'carta_gira.mp3'), E.giornali - 0.05, 0.0, 0.8, -12, 0.01, 0.2, ''),
    coda(f(SFX, 'riser.mp3'), E.morte15, E.morte15 - E.giornali - 0.5, -15), colpo(E.morte15, -5),
    # 18 · gennaio 1943: il corridoio, l'orologio (due giorni), il ronzio della luce; qualcuno bussa
    whoosh(E.gennaio - 0.2, -9),
    (f(SFX, 'pendolo_tic.mp3'), E.gennaio - 0.2, 4.0, E.cameriera - E.gennaio, -22, 0.4, 0.3, 'loop'),
    (f(G7, 'neon.mp3'), E.gennaio - 0.2, 8.0, E.cameriera - E.gennaio, -31, 0.4, 0.3, ''),
    (f(SFX, 'bussata.mp3'), E.cameriera - 0.55, 0.35, 0.8, -8, 0.005, 0.2, ''),
    # 19 · la cameriera apre la porta; il cuore; «morto»: il colpo
    (f(SFX, 'porta_cigola.mp3'), E.entro - 0.5, 0.05, 1.8, -8, 0.02, 0.5, ''),
    (f(SFX, 'heart60.mp3'), E.morto - 0.6, 0.0, E.numero - E.morto + 0.2, -13, 0.3, 0.8, ''), colpo(E.morto, -6),
    # 20 · 3327: il colpo sul numero, il conto, la spunta
    whoosh(E.numero - 0.2, -11), (f(G7, 'neon.mp3'), E.numero - 0.2, 14.0, E.governo - E.numero, -30, 0.3, 0.3, ''),
    colpo(E.n3327, -10), pop(E.divisibile - 0.2, -8), pop(E.divisibile + 0.5, -10),
    # 21 · il governo porta via i documenti: la salita fino al «?» del raggio
    coda(f(SFX, 'rise_long.mp3'), E.raggio2, E.raggio2 - E.governo + 0.1, -16, 1.0), colpo(E.raggio2, -7),
    # 22 · la Corte Suprema: il martelletto su «torto», il brevetto di Tesla alzato
    whoosh(E.corte - 0.2, -11),
    (f(A, 'martelletto.mp3'), E.torto - 0.2, 0.0, 0.95, 0, 0.002, 0.3, ''),
    (f(G7, 'carta_apre.mp3'), E.citando - 0.3, 0.0, 1.0, -11, 0.01, 0.3, ''),
    # 23 · la fine: il tuono, la bobina che lancia fulmini; il commento
    (f(SFX, 'tuono.mp3'), E.cta - 0.2, 1.5, DUR0 - E.cta + 0.2, -11, 0.05, 2.0, ''),
    (f(A, 'crepitio.mp3'), E.cta - 0.2, 3.0, DUR0 - E.cta + 0.2, -14, 0.3, 1.5, ''),
    (f(A, 'scarica.mp3'), E.cta - 0.2, 0.0, DUR0 - E.cta + 0.2, -18, 0.3, 1.5, 'loop'),
    pop(E.scrivilo - 0.3, -8),
]
mancanti = [p[0] for p in pz if not os.path.exists(p[0])]
if mancanti: print('mancano:', mancanti); sys.exit(1)
pz = [p for p in pz if p[3] > 0.04]
def nuovo(t):                                             # il tempo nel video rimontato (None se quel pezzo è tolto)
    off = 0.0
    for a, b in SEG:
        if a <= t < b: return t - a + off
        off += b - a
    return None
if SEG:
    pz2 = []
    for (fi, t0, ss, dur, db, a, b, filtro) in pz:
        ap = min(0.4, dur / 2)                            # il suono sta col pezzo dove cade poco dopo il suo inizio
        tn = nuovo(t0 + ap)
        if tn is None: continue
        t1 = tn - ap
        if t1 < 0: ss, dur, t1 = ss - t1, dur + t1, 0.0   # all'inizio del video: si salta la parte prima di 0
        if dur > 0.04: pz2.append((fi, t1, ss, dur, db, a, b, filtro))
    print(f'rimontaggio: {len(pz)} suoni -> {len(pz2)}, durata {DUR} s, musica da {MUS_OFF:.2f} s')
    pz = pz2
VREF = float(np.percentile([v for v in [20 * math.log10(math.sqrt(float((c ** 2).mean()) + 1e-12)) for c in np.array_split(leggi(VOCE, 8000), int(durata(VOCE) / 0.05))] if v > -45], 95))
print(f'voce: picchi a {VREF:.1f} dB; {len(pz)} suoni + i passi; musica {MUS_DB} dB da {MUS_OFF} s')
args = ['ffmpeg', '-v', 'error', '-y']
STEMS = os.environ.get('STEMS') == '1'
if not STEMS: args += ['-i', VID]
base = 0 if STEMS else 1
args += ['-i', VOCE, '-i', PASSI]
for p in pz: args += ['-i', p[0]]
args += ['-i', MUS]
fc = [f'[{base}:a]aresample=48000,aformat=channel_layouts=stereo[voce]',
      f'[{base + 1}:a]aresample=48000,aformat=channel_layouts=stereo,volume={min(VREF - picco(PASSI) - 11, TETTO - picco_campione(PASSI)):.2f}dB[passi]']
for i, (fi, t0, ss, dur, db, a, b, filtro) in enumerate(pz):
    loop = filtro.startswith('loop'); filtro = filtro[4:].lstrip(',') if loop else filtro
    if loop:
        L = durata(fi); ss = ss % L; g = min(VREF + db - picco(fi), TETTO - picco_campione(fi))
        pre = 'aloop=loop=-1:size=2147483647,'
    else:
        g = min(VREF + db - picco(fi, ss, dur), TETTO - picco_campione(fi, ss, dur)); pre = ''
    fc.append(f'[{i + base + 2}:a]{pre}atrim={ss:.3f}:{ss + dur:.3f},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,{filtro + "," if filtro else ""}'
              f'volume={g:.2f}dB,afade=t=in:d={a},afade=t=out:st={max(0, dur - b):.3f}:d={b},adelay={int(t0 * 1000)}|{int(t0 * 1000)}[a{i}]')
im = len(pz) + base + 2
fc.append(f'[{im}:a]atrim={MUS_OFF}:{MUS_OFF + DUR},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,highpass=f=70,'
          f'acompressor=threshold=0.1:ratio=3:attack=60:release=900,volume={MUS_DB}dB,afade=t=in:d=1.2,afade=t=out:st={DUR - 2.5}:d=2.5[mus]')
sfx = ''.join(f'[a{i}]' for i in range(len(pz)))
if STEMS:
    fc.append(f'[passi]{sfx}amix=inputs={len(pz) + 1}:normalize=0,atrim=0:{DUR},alimiter=limit={LIMITE}:attack=3:release=60:level=0[s]')
    fc.append('[voce]atrim=0:%s[v]' % DUR); fc.append('[mus]anull[m]')
    d = os.path.splitext(OUT)[0]
    args += ['-filter_complex', ';'.join(fc), '-map', '[v]', d + '_voce.wav', '-map', '[s]', d + '_suoni.wav', '-map', '[m]', d + '_musica.wav']
else:
    # due passate: prima si misura il mix, poi loudnorm lineare con le misure (arriva a -14 LUFS esatti e tiene il picco a -1,5)
    fc.append(f'[passi]{sfx}amix=inputs={len(pz) + 1}:normalize=0,alimiter=limit={LIMITE}:attack=3:release=60:level=0[bus]')
    mix = f'[voce][bus][mus]amix=inputs=3:normalize=0,atrim=0:{DUR},'
    mis = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-v', 'info'] + args[3:] + ['-filter_complex', ';'.join(fc + [mix + 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json[out]']), '-map', '[out]', '-f', 'null', '-'],
                         capture_output=True, text=True, check=True).stderr
    m = json.loads(mis[mis.rindex('{'):mis.rindex('}') + 1])
    ln = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
          f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    print('misura del mix:', m['input_i'], 'LUFS, picco', m['input_tp'], 'dBTP')
    fc.append(mix + ln + ',aresample=48000,alimiter=limit=0.84:attack=1:release=50:level=0:latency=1[out]')   # loudnorm all'inizio può lasciar passare un picco
    # AAC a 256k: a 192k gonfiava di 3 dB qualche attacco della voce (il «vero» di Luc a +0,1 dBFS)
    args += ['-filter_complex', ';'.join(fc), '-map', '0:v', '-map', '[out]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', OUT]
subprocess.run(args, check=True)
print('ok', OUT)
