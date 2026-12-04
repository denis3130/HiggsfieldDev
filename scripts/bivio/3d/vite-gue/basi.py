# basi.py [cartella_basi] [uscita.wav]
# Il sottofondo di «E se fossi nato come Guè Pequeno?»: basi hip hop vere prese da Freesound, tutte CC0 1.0 (pubblico dominio:
# titoli, autori e pagine in audio/licenze.json), scelte da me come chiesto dall'utente («basi rap gratuite»). La base cambia con
# gli anni della storia e torna quando torna un pezzo della sua vita (il Club Dogo, Santeria, il bambino, il Guercio).
# I «drop» (l'attacco di cassa e basso) cadono sulle frasi chiave: i tempi delle parole vengono da assets/parole.json, come le
# inquadrature di film.js. Le canzoni di Guè non si usano mai (YouTube bloccherebbe il video).
# Le basi sono le anteprime MP3 di Freesound (<id>.mp3) e stanno nella cartella di lavoro, non nel repository:
# predefinita /home/user/lavoro3d/basi_gue; si riscaricano dagli indirizzi «anteprima» di audio/licenze.json.
# Uscita: WAV stereo 48 kHz, livellato (ogni base allo stesso volume sul pieno); il livello sotto la voce lo decide il mix.
import sys, os, json, subprocess, unicodedata, re, math, wave
import numpy as np

B = os.path.dirname(os.path.abspath(__file__))
DIR = sys.argv[1] if len(sys.argv) > 1 else '/home/user/lavoro3d/basi_gue'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/home/user/lavoro3d/vite-gue-audio/basi.wav'
SR = 48000
DUR = json.load(open(os.path.join(B, 'film.json')))['duration']
P = json.load(open(os.path.join(B, 'assets', 'parole.json')))
def norm(s): return re.sub(r"[^a-z0-9']", '', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode())
def w(p, r):                                              # quando comincia la parola p nella riga r
    x = [x for x in P if norm(x[2]) == norm(p) and x[3] == r]
    if not x: raise KeyError(p)
    return x[0][0]
R = lambda n: next(x[0] for x in P if x[3] == n)
F = lambda n: [x for x in P if x[3] == n][-1][1]          # quando finisce la riga n

_cache = {}
def leggi(id):
    if id not in _cache:
        a = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(DIR, f'{id}.mp3'), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        _cache[id] = np.frombuffer(a, np.float32).reshape(-1, 2).copy()
    return _cache[id]
def pieno(id):                                            # il volume della base sul pieno (RMS a 400 ms, 85° percentile, dB)
    x = leggi(id).mean(1); n = int(0.4 * SR); m = len(x) // n
    r = np.sqrt((x[:m * n].reshape(m, n) ** 2).mean(1) + 1e-12); return float(20 * np.log10(np.percentile(r, 85)))

# l'attacco (cassa e basso) di ogni base, in secondi dentro il file (trovato col flusso spettrale e ricontrollato a orecchio sul grafico)
DROP = {404913: 35.835, 792872: 18.617, 455443: 19.197, 703568: 14.493, 721440: 28.431, 460667: 7.384, 412048: 17.16}

# ------------------------------------------------------------------ i momenti (tempi del film, dalle parole)
e = dict(titolo=w('se', 5) - 0.1, timido=R(13), superiori=R(19), club=w('club', 34) - 0.05, tutto=R(48) - 0.03, nove=R(53), addio=R(62) - 0.08,
         santeria=w('santeria', 70) - 0.05, colpo=w('colpo', 73), lambo=w('lamborghini', 76) - 0.05, veloci=R(79) - 0.04, quaranta=R(84),
         torna=w('torna', 89) - 0.05, fischia=w('fischia', 93), forum=R(94) - 0.03, bambino=R(97), adesso=w('adesso', 97), tv=R(98),
         santeria2=w('santeria', 104) - 0.05, titolo2=w('titolo', 108), guercio=w('guercio', 109) - 0.05, fine=R(112) - 0.04)
E = type('E', (), e)
print('momenti:', {k: round(v, 2) for k, v in e.items()})
X = 1.2                                                   # le dissolvenze incrociate tra una base e l'altra (sotto le pause della voce)

# (base, da, a, dove nel file al tempo «da» oppure l'aggancio (tempo del film, tempo nel file), dissolvenza in, dissolvenza out, extra)
pz = [
    # 1 · l'apertura, il Guercio: l'intro scura di «Bewitched»; la cassa entra su «E se fossi nato come Guè Pequeno?» e va avanti su Natale 1980
    (404913, 0.0, E.timido - 0.05, ('drop', E.titolo), 1.5, X, {}),
    # 3 · il bambino timido: la base calma
    (264081, E.timido - X - 0.05, E.superiori - 0.05, 0.0, X, X, {}),
    # 4–5 · il rap, le Sacre Scuole (1997–2001): il boom bap a 90
    (593913, E.superiori - X - 0.05, R(32) - 0.05, 0.0, X, X, {}),
    # 6–7 · il Club Dogo, il nome: l'intro, poi la cassa su «il Club Dogo»
    (792872, R(32) - X - 0.05, E.tutto - DROP[455443] + X, ('drop', E.club), X, X, {}),
    # 8 · Mi Fist, il call center: l'intro senza batteria, la cassa su «Poi tutto cambia in fretta»
    (455443, E.tutto - DROP[455443], E.nove - 0.05, 0.0, 0.05, X, {}),
    # 9 · 2011, Tanta Roba: il piano
    (807285, E.nove - X - 0.05, E.addio, 0.0, X, X, {}),
    # 10 · la fine di un'epoca (2014–2015), like e iscriviti: la base morbida, che attacca con la frase
    (412048, E.addio - X, R(69) - 0.05, ('drop', E.addio), X, X, {}),
    # 11 · Santeria: la trap scura, la cassa su «Santeria»; su «arriva il colpo più duro» il nastro si ferma
    (703568, R(69) - X - 0.05, E.colpo + 0.02, ('drop', E.santeria), X, 0.0, {'nastro': 0.6}),
    # 12 · gennaio 2017: silenzio. Poi «Lamborghini»: la base parte di colpo sul pieno
    (721440, E.lambo, E.veloci + 0.1, ('drop', E.lambo), 0.02, X, {}),
    # 13 · il lato nascosto: la base cupa, la cassa su «Sono anni veloci»
    (460667, E.veloci - X + 0.1, E.quaranta - 0.05, ('drop', E.veloci), X, X, {}),
    # 14 · solo Guè, la tequila
    (529486, E.quaranta - X - 0.05, R(89) - 0.05, 0.0, X, X, {}),
    # 15 · il ritorno: la base del Club Dogo di nuovo, la cassa su «torna»; si ferma quando il teatro fischia
    (792872, R(89) - X - 0.05, E.fischia + 0.25, ('drop', E.torna), X, 0.25, {}),
    # il Forum e San Siro: la base di Lamborghini (il successo) parte di colpo; il bambino del cortile la sente da lontano (filtrata)
    (721440, E.forum, E.tv - 0.05, ('drop', E.forum), 0.02, X, {'lontano': (E.bambino - 0.15, E.adesso - 0.05)}),
    # 16 · in TV, l'occhio: torna la base del bambino timido, dall'inizio
    (264081, E.tv - X - 0.05, R(104) - 0.05, 0.0, X, X, {}),
    # 17 · dieci anni di Santeria: la base di Santeria; si ferma su «Il titolo?», riparte di colpo su «Il Guercio nei palasport»
    (703568, R(104) - X - 0.05, E.titolo2 + 0.05, ('drop', E.santeria2), X, 0.2, {}),
    (703568, E.guercio, E.fine + 0.1, ('drop', E.guercio), 0.02, X, {}),
    # 18 · la fine: torna «Bewitched», la base del titolo, con la cassa su «Questa è stata la tua vita»; sfuma alla fine
    (404913, E.fine - X + 0.1, DUR, ('drop', E.fine), X, 3.5, {}),
]

LIV = -20.0                                               # ogni base sul pieno a -20 dB RMS
out = np.zeros((int(DUR * SR) + SR, 2), np.float32)
def finestra(n, a, b, fi, fo):                            # dissolvenze a potenza costante (seno/coseno)
    g = np.ones(n, np.float32); t = np.arange(n) / SR
    if fi > 0.03: k = np.clip(t / fi, 0, 1); g *= np.sin(k * np.pi / 2)
    elif fi > 0: g *= np.clip(t / fi, 0, 1)
    if fo > 0.03: k = np.clip((t - (n / SR - fo)) / fo, 0, 1); g *= np.cos(k * np.pi / 2)
    elif fo > 0: g *= np.clip((n / SR - t) / fo, 0, 1)
    return g
def passa_basso(x, fc):                                   # un filtro passa-basso netto (FFT) con una spalla morbida
    X2 = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR); g = 1 / (1 + (f / fc) ** 8); return np.fft.irfft(X2 * g[:, None], len(x), axis=0).astype(np.float32)
for (id, a, b, dove, fi, fo, ex) in pz:
    src = leggi(id); g = 10 ** ((LIV - pieno(id)) / 20)
    t0 = DROP[id] - (dove[1] - a) if isinstance(dove, tuple) else dove   # dove siamo nel file al tempo «a»
    n = int(round((b - a) * SR)); i0 = int(round(t0 * SR))
    if i0 < 0: raise SystemExit(f'base {id}: inizio prima del file ({t0:.2f} s)')
    seg = src[i0:i0 + n].copy()
    if len(seg) < n: raise SystemExit(f'base {id}: il file finisce prima ({t0:.2f} + {b - a:.2f} s)')
    if 'nastro' in ex:                                    # lo stop del nastro: la base rallenta fino a fermarsi in «nastro» secondi
        d = ex['nastro']; k0 = n - int(d * SR); tau = np.arange(n - k0) / SR
        pos = k0 + (tau - tau ** 2 / (2 * d)) * SR        # velocità da 1 a 0: posizione = τ - τ²/2d
        for c in range(2): seg[k0:, c] = np.interp(pos, np.arange(len(seg)), seg[:, c])
        seg[k0:] *= np.linspace(1, 0.6, n - k0)[:, None]
        seg[-int(0.03 * SR):] *= np.linspace(1, 0, int(0.03 * SR))[:, None]
    if 'lontano' in ex:                                   # filtrata come da lontano (il cortile), poi di nuovo piena
        la, lb = ex['lontano']; lp = passa_basso(seg, 380.0) * 1.5; t = a + np.arange(n) / SR
        k = np.clip((t - la) / 0.35, 0, 1) * np.clip((lb - t) / 0.3, 0, 1); k = (k * k * (3 - 2 * k))[:, None]
        seg = seg * (1 - k) + lp * k
    seg *= finestra(n, a, b, fi, fo)[:, None] * g
    j = int(round(a * SR)); out[j:j + n] += seg
    print(f'{id}: {a:7.2f} → {b:7.2f}  dal file {t0:6.2f} s  guadagno {20 * math.log10(g):+5.1f} dB')
out = out[:int(DUR * SR)]
pk = float(np.abs(out).max()); print(f'picco {20 * math.log10(pk + 1e-9):.1f} dBFS')
if pk > 0.98: out *= 0.98 / pk
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with wave.open(OUT, 'wb') as wv:
    wv.setnchannels(2); wv.setsampwidth(2); wv.setframerate(SR); wv.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
print('scritto', OUT, f'{len(out) / SR:.2f} s')
