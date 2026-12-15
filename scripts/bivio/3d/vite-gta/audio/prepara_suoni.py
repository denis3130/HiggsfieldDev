#!/usr/bin/env python3
# prepara_suoni.py  [--solo nome ...]
# Costruisce audio/sfx/*.mp3: per ogni suono del film «Il lato oscuro di GTA» prende la registrazione vera (anteprima di Freesound scaricata da scarica.py
# nella cartella di lavoro, oppure un suono già usato nei video di prima), la taglia (da `ss`, lunga `dur`; con att=True parte 20 ms prima dell'attacco;
# con stabile=True sceglie da sola il tratto più regolare lungo `dur`, per i letti d'ambiente), la ricodifica a 128 kbps e scrive audio/licenze.json
# (titolo, autore, licenza, pagina, tratto usato) e audio/CREDITI.md (solo le CC BY: le CC0 non hanno obblighi).
# I nomi di questo elenco sono quelli di costruisci_cue.py.
import os, sys, json, subprocess, re, time
import numpy as np
B = os.path.dirname(os.path.abspath(__file__)); V = os.path.join(B, '..', '..')            # .../scripts/bivio/3d
LAV = '/home/user/lavoro3d/gta-audio'; CAND = os.path.join(LAV, 'cand')
OUT = os.path.join(B, 'sfx')
LIB = {'sfx': (os.path.join(V, '..', 'sfx'), 'licenze_suoni.json'), 'gue': (os.path.join(V, 'vite-gue', 'audio'), 'licenze.json'),
       'tesla': (os.path.join(V, 'vite-tesla', 'audio'), 'licenze.json'), 'taxi1': (os.path.join(V, 'taxi-ep1', 'audio'), 'licenze.json'),
       'taxi2': (os.path.join(V, 'taxi-ep2', 'audio'), 'licenze.json'), 'g7': (os.path.join(V, 'gioco7-ep1', 'audio_ep1'), 'licenze.json'),
       'g7p': (os.path.join(V, 'gioco7-prova', 'audio', 'sfx'), 'licenze.json')}

# nome: (sorgente, ss, dur, opzioni)   — sorgente «cand:ID» = Freesound (scaricato in CAND), «lib:nome» = suono già nelle cartelle dei video di prima
# ss/dur None = tutto; 'att' = parte dall'attacco; 'stabile' = tratto più regolare di `dur` secondi
S = {}
def s(nome, src, ss=None, dur=None, att=False, stabile=False, uso=''): S[nome] = dict(src=src, ss=ss, dur=dur, att=att, stabile=stabile, uso=uso)
exec(open(os.path.join(B, 'elenco_suoni.py')).read())
# solo i suoni davvero usati da cue.json (usati.json lo scrive costruisci_cue.py): così nel repository e nelle licenze non ci sono campioni inutili (--tutti per prepararli tutti)
if os.path.exists(os.path.join(B, 'usati.json')) and '--tutti' not in sys.argv:
    _u = set(json.load(open(os.path.join(B, 'usati.json')))); S = {k: v for k, v in S.items() if k in _u}

# ------------------------------------------------------------------ strumenti
def leggi_mono(fi, sr=16000):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-threads', '1', '-i', fi, '-f', 'f32le', '-ac', '1', '-ar', str(sr), '-'], capture_output=True).stdout, np.float32)
def rms_db(x, w):
    n = len(x) // w; return 10 * np.log10((x[:n * w].reshape(n, w) ** 2).mean(axis=1) + 1e-12)
def attacco(fi):
    r = rms_db(leggi_mono(fi), 160); return max(0.0, float(np.argmax(r > r.max() - 30)) * 0.01 - 0.02)
def tratto_stabile(fi, dur):
    x = leggi_mono(fi); r = rms_db(x, 4000); n = int(dur / 0.25)                             # RMS a 0,25 s
    if len(r) <= n: return 0.0
    best, bs = 1e9, 0
    for a in range(0, len(r) - n + 1):
        w = r[a:a + n]; v = np.percentile(w, 95) - np.percentile(w, 10)
        if v < best: best, bs = v, a
    return bs * 0.25
def sorgente(src):
    lib, _, nome = src.partition(':')
    if lib == 'cand': return os.path.join(CAND, nome + '.mp3')
    return os.path.join(LIB[lib][0], nome + '.mp3')
def licenza_riuso(src):
    lib, _, nome = src.partition(':'); d = json.load(open(os.path.join(LIB[lib][0], LIB[lib][1]))); e = None
    if isinstance(d, dict):
        if nome + '.mp3' in d and isinstance(d[nome + '.mp3'], dict): e = d[nome + '.mp3']
        for k in ('suoni', 'basi'):
            for x in d.get(k, []) if isinstance(d.get(k), list) else []:
                if x.get('file') == nome + '.mp3': e = x
    else:
        for x in d:
            if x.get('file') == nome + '.mp3': e = x
    if not e: return None
    return dict(titolo=e.get('titolo', ''), autore=e.get('autore', ''), licenza=e.get('licenza', ''), fonte=e.get('fonte') or e.get('pagina') or e.get('url', ''), nota_origine=e.get('nota') or e.get('pezzo') or '')

# ------------------------------------------------------------------ lavoro
solo = sys.argv[sys.argv.index('--solo') + 1:] if '--solo' in sys.argv else None
# fino a dove serve ogni suono secondo cue.json (ss + dur più grandi; se un cue lo usa tutto o lo ripete, il file resta intero): il resto si butta
USO = {}
if os.path.exists(os.path.join(B, 'cue.json')) and '--tutti' not in sys.argv:
    for _c in json.load(open(os.path.join(B, 'cue.json')))['suoni']:
        _n = os.path.basename(_c['file'])[:-4]
        if _c.get('loop') or not _c.get('dur'): USO[_n] = None
        elif USO.get(_n, 0) is not None: USO[_n] = max(USO.get(_n, 0), _c.get('ss', 0) + _c['dur'])
info = json.load(open(os.path.join(CAND, 'info.json')))
os.makedirs(OUT, exist_ok=True); lic = []; mancano = []
for nome, c in S.items():
    if solo and nome not in solo: continue
    fi = sorgente(c['src'])
    if not os.path.exists(fi): mancano.append((nome, c['src'])); continue
    ss = c['ss'] or 0.0
    if c['att']: ss = attacco(fi) + (c['ss'] or 0.0)
    if c['stabile']: ss = tratto_stabile(fi, c['dur'])
    dur_eff = c['dur'] or (USO[nome] + 0.5 if USO.get(nome) else None)
    ch = int(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels', '-of', 'default=nw=1:nk=1', fi], capture_output=True, text=True).stdout.strip() or 2)
    kb = '64k' if ch == 1 else '128k'                                  # una registrazione mono non ha bisogno di 128 kbps: file più piccoli nel repository, stesso suono
    cmd = ['ffmpeg', '-v', 'error', '-y', '-threads', '1', '-ss', f'{ss:.3f}', '-i', fi] + (['-t', f"{dur_eff:.3f}"] if dur_eff else []) + ['-c:a', 'libmp3lame', '-b:a', kb, os.path.join(OUT, nome + '.mp3')]
    subprocess.run(cmd, check=True)
    d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', os.path.join(OUT, nome + '.mp3')], capture_output=True, text=True).stdout.strip() or 0)
    if c['src'].startswith('cand:'):
        i = info[c['src'][5:]]
        e = dict(titolo=i['titolo'], autore=i['autore'], licenza=i['licenza'], fonte=i['url'], origine='Freesound, anteprima mp3 in qualità alta, licenza controllata sulla pagina il 15/12/2026')
    else:
        e = licenza_riuso(c['src'])
        if not e: mancano.append((nome, 'licenza non trovata per ' + c['src'])); e = dict(titolo='?', autore='?', licenza='?', fonte='?')
        e['origine'] = 'già usato nei video di prima (' + c['src'] + ')'
    e.update(file='sfx/' + nome + '.mp3', pezzo=(f'da {ss:.2f} s, lungo {d:.2f} s' if c['src'].startswith('cand:') else 'tutto il file' if not (c['ss'] or c['dur']) else f'da {ss:.2f} s, lungo {d:.2f} s'))
    if c['uso']: e['uso'] = c['uso']
    lic.append(e); print(f'{nome:22s} {d:6.2f} s  da {ss:6.2f}  {e["licenza"]:8s} {e["autore"][:20]:20s} {e["titolo"][:40]}')
if mancano: print('MANCANO:', mancano)
if not solo:
    json.dump(dict(nota='Suoni del film «Il lato oscuro di GTA»: registrazioni vere (nessun suono fatto col codice). Quelli di Freesound sono CC0 1.0 (pubblico dominio, nessun obbligo di credito) o CC BY 3.0/4.0 (credito obbligatorio: vedi CREDITI.md); la licenza di ognuno è stata letta sulla sua pagina il 15/12/2026. Si tiene solo il pezzo usato. Musiche: ../../../musica/licenze_musica.json (archi_tensione, accordi_scuri, piano_inquietante, tutte CC0).', suoni=lic), open(os.path.join(B, 'licenze.json'), 'w'), indent=1, ensure_ascii=False)
    by = [e for e in lic if e['licenza'].startswith('CC BY')]
    righe = ['# Crediti dei suoni (da mettere nella descrizione del video)', '']
    if by:
        righe += ['Suoni (licenza Creative Commons Attribution):'] + [f"- «{e['titolo']}» di {e['autore']} ({e['licenza']}) — {e['fonte']}" for e in by]
    else: righe += ['Nessun credito obbligatorio: tutti i suoni e le musiche sono CC0 1.0 (pubblico dominio).']
    righe += ['', 'I suoni CC0 vengono da Freesound (freesound.org); l\'elenco completo con autori e pagine è in licenze.json.']
    open(os.path.join(B, 'CREDITI.md'), 'w').write('\n'.join(righe) + '\n')
    print('licenze.json e CREDITI.md scritti:', len(lic), 'suoni;', len(by), 'CC BY')
