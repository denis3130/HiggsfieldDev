"""Prepara i suoni del gioco dalle registrazioni di FSD50K (Freesound, CC0 e CC BY).
Ogni variante e' una somma di pezzi veri: taglio sull'attacco, intonazione, filtri, dissolvenze, volume misurato (K, 100 ms).
uso: python -I suoni.py [nome...]     sorgenti in GREZZI/<id>.wav, licenze in GREZZI/../meta"""
import sys, os, json, re, subprocess, numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly, lfilter
from fractions import Fraction
QUI = os.path.dirname(os.path.abspath(__file__)); GIOCO = os.path.dirname(os.path.dirname(QUI))
GREZZI = os.environ.get('GREZZI', os.path.join(os.path.dirname(GIOCO), 'suoni_grezzi/wav')); FUORI = os.path.join(GIOCO, 'assets/suoni'); SR = 44100

# pezzo: (id, da, a, dB, opzioni)   opzioni: tono, lp, hp, dopo (s), entra (s), esce (s), attacco (False = non cerca l'attacco)
P = lambda i, da, a, db=0, **o: (str(i), da, a, db, o)
peso = lambda k, db=-5: P(403164, *[(.36, .62), (.9, 1.15), (1.4, 1.66), (2.35, 2.6)][k], db, lp=260, tono=.8)
# nome: volume (LUFS brevi), distanza a cui si dimezza, variazione di tono, varianti
RICETTE = {
 'passo_pietra': (-25, 5, .06, [[P(422756, 0, .3), peso(0, -8)], [P(422756, .48, .6, esce=.05), peso(1, -8)], [P(422762, 0, .28), peso(2, -8)], [P(422762, .33, .45, esce=.05), peso(3, -8)]]),
 'passo_terra': (-27, 5, .06, [[P(403164, .33, .7, tono=.92), P(353799, .25, .75, -4)], [P(403164, .88, 1.2, tono=.92), P(353799, 1.25, 1.75, -4)], [P(403164, 1.38, 1.7, tono=.92), P(353799, 2.2, 2.75, -4)], [P(403164, 2.33, 2.7, tono=.92), P(353799, 3.15, 3.7, -4)]]),
 'passo_acqua': (-25, 5, .06, [[P(249911, 3.05, 3.5, hp=120), peso(0, -13)], [P(249911, 3.75, 4.2, hp=120), peso(1, -13)], [P(249911, 5.1, 5.6, hp=120), peso(2, -13)], [P(249911, 6.4, 6.95, hp=120), peso(3, -13)]]),
 'armatura': (-33, 4, .1, [[P(263605, .05, .5, tono=.72, lp=7000)], [P(263603, .15, .65, tono=.72, lp=7000)], [P(263603, .8, 1.35, tono=.75, lp=7000)], [P(263607, .05, .6, tono=.7, lp=7000)]]),
 'fendente_leggero': (-22, 6, .07, [[P(394440, .12, .62, hp=90, attacco=False, entra=.05, esce=.2)], [P(394413, .1, .6, hp=90, attacco=False, entra=.05, esce=.2)], [P(394416, .17, .65, hp=90, attacco=False, entra=.05, esce=.2)], [P(394444, .12, .6, hp=90, attacco=False, entra=.05, esce=.2)]]),
 'fendente_pesante': (-19, 7, .06, [[P(422512, .03, .37, tono=.8, attacco=False, entra=.03, esce=.12), P(394443, .2, .75, -7, tono=.8, attacco=False, entra=.05, esce=.2)], [P(422511, .02, .34, tono=.74, attacco=False, entra=.03, esce=.12), P(394415, .22, .8, -7, tono=.8, attacco=False, entra=.05, esce=.2)], [P(59992, 0, .42, tono=.82, attacco=False, entra=.04, esce=.2)]]),
 'lama_carne': (-19, 8, .08, [[P(204026, 1.55, 2.2, tono=.86), P(269484, .35, .6, -6, tono=.8), P(244483, .1, .4, -11)], [P(204026, 3.7, 4.4, tono=.86), P(269484, 1.25, 1.5, -6, tono=.8), P(244489, .2, .5, -11)], [P(204026, 6.1, 6.8, tono=.82), P(269484, 3.2, 3.5, -6, tono=.8), P(244483, .6, .95, -11)]]),
 'lama_armatura': (-18, 9, .07, [[P(326800, 0, .9, tono=.72, lp=9000), P(346695, .55, 1.0, -3, lp=900)], [P(326795, 0, .9, tono=.74, lp=9000), P(346692, .4, .8, -3, lp=900)], [P(326841, 0, 1.0, tono=.7, lp=9000), P(346695, .55, 1.0, -3, lp=900)]]),
 'lama_pietra': (-20, 8, .08, [[P(386119, 0, .7, -2, tono=.8, lp=8000), P(386145, .08, .7, 0, dopo=.02, esce=.4, attacco=False)], [P(386117, 0, .6, -2, tono=.86, lp=8000), P(386145, .2, .75, 0, tono=.85, dopo=.02, esce=.4, attacco=False)]]),
 'parata': (-15, 12, .04, [[P(386113, 0, .75, tono=.9, esce=.3), P(326838, 0, 1.05, -3, tono=.8, esce=.5), P(346695, .55, .9, -6, lp=500)], [P(386114, 0, .75, tono=.86, esce=.3), P(326851, 0, 1.3, -3, tono=.82, esce=.6), P(346695, .55, .9, -6, lp=500)]]),
 'critico': (-14, 12, .03, [[P(187136, .33, .66, 0, tono=.75, lp=3000), P(204026, 1.55, 2.3, -2, tono=.7), P(386116, 0, 1.2, -9, tono=.62, esce=.6), P(244483, .6, 1.4, -10, dopo=.06, esce=.5)], [P(187136, .33, .66, 0, tono=.7, lp=3000), P(204026, 6.1, 6.8, -2, tono=.68), P(386119, 0, 1.2, -9, tono=.6, esce=.6), P(244489, .8, 1.7, -10, dopo=.06, esce=.5)]]),
 'capriola': (-23, 6, .06, [[P(346693, .6, 1.5, lp=4500, entra=.03, attacco=False), P(263607, .1, .7, -9, tono=.62, lp=5000, dopo=.05)], [P(346692, .3, 1.0, lp=4500, entra=.03, attacco=False), P(263603, .8, 1.4, -9, tono=.62, lp=5000, dopo=.12)]]),
 'caduta': (-18, 9, .05, [[P(346694, .35, 1.4), P(386213, 0, .5, -7, tono=.7, lp=7000, dopo=.03), P(263609, .75, 1.25, -10, tono=.65, lp=6000, dopo=.2)]]),
'fiala_prendi': (-31, 4, .08, [[P(94987, 1.25, 1.5, tono=1.06, hp=300, esce=.1)], [P(94987, 3.45, 3.7, tono=1.06, hp=300, esce=.1)], [P(94987, 8.04, 8.3, tono=1.06, hp=300, esce=.1)]]),
 'fiala_stappa': (-27, 4, .05, [[P(434143, .66, .95, tono=1.28)], [P(434143, 2.07, 2.36, tono=1.28)]]),
 'fiala_bevi': (-27, 4, .04, [[P(92978, 1.32, 1.78, hp=140, lp=6000, attacco=False, entra=.05, esce=.15)]]),
 'fiala_rompi': (-19, 8, .05, [[P(977, 0, .9), P(326800, 0, .5, -11, lp=9000, esce=.3)], [P(981, 0, .9), P(326795, 0, .5, -11, lp=9000, esce=.3)]]),
 'fiala_terra': (-29, 6, .07, [[P(978, 0, .9)], [P(980, 0, .8)]]),
 'cura': (-23, 6, .05, [[P(386385, 0, .75, tono=.7, attacco=False, entra=.04, esce=.5), P(204531, 2.65, 3.7, -5, hp=60, dopo=.12, attacco=False, entra=.1, esce=.5)], [P(386385, 0, .75, tono=.78, attacco=False, entra=.04, esce=.5), P(204531, 6.05, 7.2, -5, hp=60, dopo=.12, attacco=False, entra=.1, esce=.5)]]),
 'lama_accendi': (-17, 8, .04, [[P(394406, .4, 1.5, -6, esce=.6), P(426209, .75, 2.5, tono=.95, dopo=.05, attacco=False, entra=.12, esce=.8)], [P(394406, .4, 1.5, -6, tono=.92, esce=.6), P(426208, .1, 1.6, tono=.92, dopo=.05, attacco=False, entra=.12, esce=.8)]]),
 'visiera_giu': (-22, 5, .04, [[P(386195, .02, .28, -5, tono=.86, attacco=False, entra=.02, esce=.08), P(386196, .14, .7, tono=.78, lp=9000, dopo=.2), P(346695, .55, .8, -10, lp=400, dopo=.2)]]),
 'visiera_su': (-25, 5, .04, [[P(386195, .03, .7, tono=.95, lp=9000, attacco=False, entra=.02, esce=.25)]]),
 'colpito': (-18, 9, .05, [[P(346695, .55, 1.1), P(326850, 0, .7, -8, tono=.68, lp=6000), P(404327, .05, .55, -5, lp=2600, tono=.92, dopo=.03, esce=.15)], [P(346692, .42, .95), P(326848, 0, .7, -8, tono=.68, lp=6000), P(404327, .95, 1.55, -5, lp=2600, tono=.92, dopo=.03, esce=.15)]]),
 'morte': (-18, 12, .02, [[P(404327, 1.8, 2.3, -3, hp=90, lp=2600, tono=.88, esce=.25), P(346694, .35, 1.4, -1, dopo=.75), P(386213, 0, .5, -8, tono=.62, lp=6000, dopo=.8), P(263609, .3, 1.25, -11, tono=.6, lp=6000, dopo=1.0)]]),
 'nemico_passo': (-28, 5, .08, [[P(353799, .25, .8, tono=.8), peso(0, -4)], [P(353799, 2.2, 2.8, tono=.8), peso(1, -4)], [P(353799, 4.1, 4.7, tono=.8), peso(2, -4)]]),
 'nemico_avviso': (-20, 9, .07, [[P(416859, .2, 2.4, hp=50, attacco=False, entra=.15, esce=.6)], [P(261336, .5, 1.75, hp=50, attacco=False, entra=.05, esce=.35)], [P(416861, .5, 2.4, hp=50, tono=1.08, attacco=False, entra=.15, esce=.6)]]),
 'nemico_colpito': (-20, 9, .08, [[P(261336, .55, .95, tono=1.18, attacco=False, entra=.02, esce=.2), P(244483, .1, .45, -6)], [P(261336, .95, 1.45, tono=1.1, attacco=False, entra=.02, esce=.2), P(244489, .2, .6, -6)]]),
 'nemico_morte': (-19, 12, .06, [[P(169747, .05, 3.9, tono=.9, hp=70, attacco=False, entra=.05, esce=2.2), P(386145, 0, .75, -7, tono=.62, dopo=.5, attacco=False, entra=.2, esce=.7), P(323629, 4.5, 7, -8, dopo=.7, attacco=False, entra=.6, esce=1.4)]]),
 'lanterna': (-20, 8, 0, [[P(394406, .4, 1.6, -3, esce=.7), P(386385, 0, .75, tono=.65, dopo=.25, attacco=False, entra=.05, esce=.6), P(160689, 1.05, 6.1, -11, tono=.75, lp=2200, dopo=.35, esce=3)]]),
 'menu': (-30, 0, .02, [[P(392070, 4.6, 5.2, tono=.62, lp=3500, esce=.15)]]),
 'goccia': (-32, 7, .12, [[P(422873, .4, .78, hp=250, esce=.15)], [P(422873, 1.3, 1.75, hp=250, esce=.15)], [P(422873, 2.3, 2.75, hp=250, esce=.15)]]),
 'campana': (-30, 0, 0, [[P(160689, 1.05, 6.15, tono=.72, lp=1500, esce=4)]]),
}
# cicli: (volume, sorgente, da, a, incrocio, opzioni)
CICLI = {
 'ambiente': (-30, 320693, .6, 25.6, 4.0, dict(hp=45)),
 'lama_brucia': (-27, 420930, .4, 13.2, 1.5, dict(hp=110, schiaccia=True)),
 'battito': (-22, 238929, None, None, .06, dict(lp=170, hp=28)),
}
sys.path.insert(0, os.path.dirname(GREZZI))
def leggi(i):
    d = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{GREZZI}/{i}.wav', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(d, np.float32).astype(np.float64)
def filtra(x, o):
    if o.get('hp'): x = sosfilt(butter(2, o['hp'], 'high', fs=SR, output='sos'), x)
    if o.get('lp'): x = sosfilt(butter(3, o['lp'], 'low', fs=SR, output='sos'), x)
    return x
def tono(x, k):
    if k == 1: return x
    f = Fraction(1 / k).limit_denominator(60); return resample_poly(x, f.numerator, f.denominator)
def rampa(x, entra, esce):
    n, m = min(len(x), int(entra * SR)), min(len(x), int(esce * SR)); x = x.copy()
    if n: x[:n] *= .5 - .5 * np.cos(np.linspace(0, np.pi, n))
    if m: x[-m:] *= (.5 + .5 * np.cos(np.linspace(0, np.pi, m)))
    return x
def pezzo(i, da, a, db, o):
    x = leggi(i)[int(da * SR):int(a * SR)]; x = x - x.mean()
    if o.get('attacco', True):          # parte 3 ms prima dell'attacco vero
        e = np.abs(x); k = int(np.argmax(e > .08 * e.max())); x = x[max(0, k - int(.003 * SR)):]
    x = filtra(tono(x, o.get('tono', 1)), o); x = rampa(x, o.get('entra', .002), o.get('esce', min(.12, len(x) / SR * .5)))
    x *= 10 ** ((db - forte(x)) / 20)   # ogni pezzo portato a 0 "LUFS brevi" + dB
    return np.concatenate([np.zeros(int(o.get('dopo', 0) * SR)), x])
def pesaK(x):                           # filtro K della ITU-R BS.1770 a 44,1 kHz (stadio alto + passa alto)
    x = lfilter([1.5308412300503478, -2.6509799951547297, 1.1690790799215869], [1, -1.6636551132560204, .7125954280732254], x)
    return lfilter([1, -2, 1], [1, -1.9891696736297957, .9891990357870394], x)
def forte(x, fin=.1):
    y = pesaK(np.concatenate([x, np.zeros(int(fin * SR))])) ** 2; n = int(fin * SR); c = np.cumsum(y); m = (c[n:] - c[:-n]).max() / n
    return -.691 + 10 * np.log10(m + 1e-12)
def tetto(x, db=-1.5):                  # limitatore morbido: solo i picchi sopra il tetto
    t = 10 ** (db / 20); s = t * .7; a = np.abs(x); return np.where(a <= s, x, np.sign(x) * (s + (t - s) * np.tanh((a - s) / (t - s))))
def salva(nome, x, kb):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kb}k', f'{FUORI}/{nome}.mp3'], input=x.astype(np.float32).tobytes()); assert p.returncode == 0
def ciclo(nome):
    vol, i, da, a, inc, o = CICLI[nome]; x = filtra(leggi(i), o)
    if nome == 'battito':                # il ciclo comincia tra due battiti: autocorrelazione dell'inviluppo
        e = np.abs(x); e = sosfiltfilt(butter(2, 12, fs=SR, output='sos'), e)[::441]; z = e[800:2600] - e[800:2600].mean()
        ac = np.correlate(z, z, 'full')[len(z) - 1:]; per = 45 + int(np.argmax(ac[45:140])); per2 = per * 4
        best = min(range(900, 2300), key=lambda s: e[s] + e[s + per2] + 2 * np.abs(z[s - 800:s - 700] - z[min(s - 800 + per2, len(z) - 100):][:100]).mean()); da, a = best / 100, (best + per2) / 100 + inc; print('battito periodo', per / 100, da, a)
    y = x[int(da * SR):int(a * SR)]
    if o.get('schiaccia'): e = np.sqrt(sosfiltfilt(butter(1, 25, fs=SR, output='sos'), y * y).clip(1e-9)); y = y / (1 + (e / (3 * np.median(e))) ** 1.0)
    n = int(inc * SR); r = np.sqrt(np.linspace(0, 1, n)); c = y[:-n].copy(); c[:n] = y[:n] * r + y[-n:] * r[::-1]     # coda dentro l'inizio
    L = len(c); g = vol - (forte(c, .4) if nome != 'battito' else forte(c)); c = tetto(c * 10 ** (g / 20))
    m = int(.12 * SR); salva(nome, np.concatenate([c[-m:], c, c[:2 * m]]), 96)         # un po' di ciclo prima e dopo: cosi' il ritardo dell'mp3 non conta
    return {'file': [nome + '.mp3'], 'ciclo': L / SR, 'da': m / SR, 'dist': 6}
if __name__ == '__main__':
    os.makedirs(FUORI, exist_ok=True); voglio = sys.argv[1:]; J = f'{FUORI}/suoni.json'; ind = json.load(open(J)) if voglio and os.path.exists(J) else {}
    for n, (vol, dist, var, V) in RICETTE.items():
        if voglio and n not in voglio: continue
        F, K = [], []
        for k, strati in enumerate(V):
            S = [pezzo(*p) for p in strati]; x = np.zeros(max(map(len, S)))
            for s in S: x[:len(s)] += s
            x = tetto(x * 10 ** ((vol - forte(x)) / 20)); q = np.nonzero(np.abs(x) > 10 ** (-66 / 20))[0]; x = rampa(x[:q[-1] + 1], 0, .03)
            f = n if len(V) == 1 else f'{n}_{k + 1}'; salva(f, x, 96); F.append(f + '.mp3'); e = np.convolve(x * x, np.ones(882), 'same'); K.append(round(float(np.argmax(e)) / SR, 3))
        ind[n] = {'file': F, 'tono': var, 'dist': dist, 'picco': K}
    for n in CICLI:
        if not voglio or n in voglio: ind[n] = ciclo(n)
    json.dump(ind, open(J, 'w'), indent=0, separators=(',', ':'))
    # licenze
    M = os.path.join(os.path.dirname(GREZZI), 'meta'); I = {**json.load(open(f'{M}/dev_clips_info_FSD50K.json')), **json.load(open(f'{M}/eval_clips_info_FSD50K.json'))}; uso = {}
    for n, r in RICETTE.items():
        for v in r[3]:
            for p in v: uso.setdefault(p[0], set()).add(n)
    for n, c in CICLI.items(): uso.setdefault(str(c[1]), set()).add(n)
    R = ['# Suoni: autori e licenze', '', 'Tutte registrazioni vere prese da Freesound attraverso la raccolta FSD50K (Fonseca et al., CC BY 4.0, https://zenodo.org/record/4060432), usate solo se CC0 o CC BY.',
         'Modifiche fatte da noi: taglio, intonazione, filtri, dissolvenze, somma di piu\' registrazioni, volume.', '', '| titolo | autore | licenza | indirizzo | dove |', '|---|---|---|---|---|']
    for i in sorted(uso, key=int):
        v = I[i]; l = v['license']; c = 'CC0 1.0' if 'zero' in l else 'CC BY ' + re.search(r'by/([\d.]+)', l)[1]
        t = re.sub(r'[|\s]+', ' ', v['title']); extra = ' (Voice Copyright 2012 Iwan Gabovitch, http://qubodup.net)' if i == '169747' else ''
        R.append(f"| {t} | {v['uploader']}{extra} | {c} ({l}) | https://freesound.org/s/{i}/ | {', '.join(sorted(uso[i]))} |")
    open(f'{FUORI}/LICENZE.md', 'w').write('\n'.join(R) + '\n')
    print(len(ind), 'suoni', sum(os.path.getsize(f'{FUORI}/{f}') for f in os.listdir(FUORI)) // 1024, 'KB')
