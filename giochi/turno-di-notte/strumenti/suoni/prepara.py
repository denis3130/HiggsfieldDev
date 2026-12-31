# Fa i suoni del gioco dalle registrazioni scaricate, seguendo ricetta.py.
# Uso: python prepara.py [nome …]     senza nomi li rifà tutti; un nome che finisce con * vale per tutti quelli che cominciano così.
# Scrive assets/suoni/*.mp3 (cinque file, uno per famiglia, coi suoni uno dietro l'altro), assets/suoni/indice.json, che di ogni suono dice il file e il tratto in byte
# («armi.mp3#0-14021»), e dati/crediti/suoni.json. Prima le registrazioni vanno scaricate con scheda.py --scarica.
import functools, json, os, re, sys
import numpy as np
import taglio as T
from ricetta import SUONI, TIPI

QUI = os.path.dirname(os.path.abspath(__file__)); GIOCO = os.path.normpath(QUI + '/../..')
DOVE, INDICE, CREDITI = GIOCO + '/assets/suoni', GIOCO + '/assets/suoni/indice.json', GIOCO + '/dati/crediti/suoni.json'
PICCO = T.lin(-1.5); CRESTA = 17.5      # un colpetto secco di pochi millesimi non passa mai di oltre 16 dB la forza voluta, anche se così suona un po' più piano

@functools.lru_cache
def intero(f): return open(f'{DOVE}/{f}', 'rb').read()

def dati(f):
    """I byte di un suono dell'indice."""
    f, da, a = re.split('[#-]', f); return intero(f)[int(da):int(a)]

def nomi(n, voce): return [n] if len(voce['file']) == 1 else [f'{n}_{k + 1}' for k in range(len(voce['file']))]

def fonti(v): return [p[0] for p in v.get('pezzi') or v['ciclo']]

def eco_vera(nome):
    """Risposta all'impulso di una stanza vera, a un canale, tolto il silenzio prima del colpo."""
    v = SUONI[nome]['file'][0]; i, da, a, o = pezzo_di(v['pezzi'][0]); return T.pezzo(i, da, a, **o)[0]

def pezzo_di(p): return p[0], p[1], p[2], (p[3] if len(p) > 3 else {})

def anello(giri):
    """Un ciclo; se le registrazioni sono più d'una si sommano, ognuna portata alla stessa forza e poi al suo «db»."""
    y = 0
    for i, da, giro, o in map(pezzo_di, giri): x = T.ciclo(i, da, giro, **{k: w for k, w in o.items() if k != 'db'}); y = y + x * T.lin(o.get('db', 0) - T.forza(x, None) - 30)
    return y

def variante(v):
    """Una variante finita, ancora da pareggiare: pezzi sovrapposti, eventuale schiacciata, coda di stanza, sfumata finale."""
    if 'ciclo' in v: return anello(v['ciclo'])
    x = T.somma([T.pezzo(i, da, a, **o) for i, da, a, o in map(pezzo_di, v['pezzi'])])
    if 'satura' in v: x = T.satura(x, v['satura'])
    if 'eco' in v: x = T.eco(x, eco_vera(v['eco'][0]), *v['eco'][1:])
    if 'lunga' in v: x = T.sfuma(x[:int(v['lunga'] * T.HZ)], T.HZ, 0, v.get('esce', 60))
    return x

def risposta(v):
    """Risposta all'impulso a due canali, per il riverbero del gioco."""
    i, da, a, o = pezzo_di(v['pezzi'][0]); X, hz = T.registrazione(i); C = [T.pezzo(i, da, a, **{**o, 'can': c, 'attacco': False}) for c in ('s', 'd')] if len(X) > 1 else [T.pezzo(i, da, a, **{**o, 'attacco': False})]
    x = np.stack([c[0] for c in C]); m = np.abs(x).max(0); k = max(0, int(np.argmax(m > m.max() * T.lin(-28))) - 20)
    liv = [np.sqrt((X[c, int(da * hz):int(a * hz)] ** 2).mean()) for c in range(len(x))]; x *= (np.array(liv) / max(liv))[:, None] if len(x) > 1 else 1
    return x[:, k:]

def stretto(x, kbps):
    """L'mp3 di un suono; la compressione alza un po' i picchi: finché, riletto, arriva quasi al fondo scala, si rifà più piano."""
    d = T.mp3(x, kbps)
    while np.abs(T.riletto(d)).max() > .97: x = x * .93; d = T.mp3(x, kbps)
    return d

def fai(nome):
    """La voce dell'indice di un suono e gli mp3 delle sue varianti."""
    s = SUONI[nome]; t = {**TIPI[s['tipo']], **{k: v for k, v in s.items() if k in ('kbps', 'forza', 'raggio', 'peso')}}; ciclo = 'ciclo' in s['file'][0]
    if s['tipo'] == 'eco': x = risposta(s['file'][0]); return {'file': [], 'tipo': 'eco', 'vol': 1}, [T.mp3(x / np.abs(x).max() * PICCO, t['kbps'])]
    V = [variante(v) for v in s['file']]; V = V if ciclo or s['tipo'] == 'sparo' else [T.smussa(x) for x in V]; V = [x / np.abs(x).max() * PICCO for x in V]
    G = [-T.forza(x, None) if ciclo else min(-T.forza(x), CRESTA) for x in V]; su = max(G)      # quanto alzare ogni variante perché suonino forti uguali
    r = {'file': [], 'vol': round(float(T.lin(t['forza'] + su)), 3), 'raggio': t['raggio'], 'ciclo': ciclo, 'tipo': s['tipo'], 'peso': t['peso']}
    if ciclo: r['giro'] = [v['ciclo'][0][2] for v in s['file']]
    return r, [stretto(x * T.lin(max(g - su, -9)), t['kbps']) for x, g in zip(V, G)]

def scrivi(I, D):
    """I suoni uno dietro l'altro nel file della loro famiglia, e nell'indice il tratto di ognuno."""
    F = {}
    for n, voce in I.items():
        f = TIPI[voce['tipo']]['file'] + '.mp3'; b = F.setdefault(f, bytearray()); voce['file'] = []
        for d in D[n]: voce['file'].append(f'{f}#{len(b)}-{len(b) + len(d)}'); b += d
    for f in os.listdir(DOVE):
        if f.endswith('.mp3') and f not in F: os.remove(f'{DOVE}/{f}')
    for f, b in F.items(): open(f'{DOVE}/{f}', 'wb').write(b)
    json.dump(I, open(INDICE, 'w'), ensure_ascii=False, indent=1); return F

def scheda(i): return json.load(open(f'{T.SCHEDE}/{i}.json'))

# Come vogliono essere citati certi autori: lo chiedono nella pagina del loro suono.
FIRME = {449562: 'D. Duran (whisperbandnumber1)', 277472: 'Miguel Bernuy (youtube.com/user/Miguelbernuy)', 277473: 'Miguel Bernuy (youtube.com/user/Miguelbernuy), voce di Clara Marqués'}

def crediti(I):
    """Una voce per registrazione, con tutti i suoni in cui è finita."""
    C = {}
    for nome, s in SUONI.items():
        if nome not in I: continue
        for k, v in enumerate(s['file']):
            f = nomi(nome, I[nome])[k]
            for i in fonti(v) + ([SUONI[v['eco'][0]]['file'][0]['pezzi'][0][0]] if 'eco' in v else []): C.setdefault(i, {}).setdefault(f, set()).add(s.get('modifiche') or TIPI[s['tipo']]['modifiche'])
    R = []
    for i in sorted(C, key=lambda i: min(C[i])):
        d = scheda(i); v = re.search(r'/(\d\.\d)', d['licenza_url']); lic = 'CC0 1.0' if 'zero' in d['licenza_url'] else f"CC BY {v[1]}"
        R.append({'cosa': f"«{d['titolo']}» (Freesound {i})", 'autore': FIRME.get(i, d['autore']), 'licenza': lic, 'fonte': d['pagina'], 'modifiche': '; '.join(sorted(set().union(*C[i].values()))), 'freesound': i, 'suoni': sorted(C[i])})
    return R

if __name__ == '__main__':
    voglio = sys.argv[1:]; I = json.load(open(INDICE)) if os.path.exists(INDICE) else {}; D = {n: [dati(f) for f in v['file']] for n, v in I.items()}      # quelli già fatti restano come sono
    N = [n for n in SUONI if not voglio or any(n == v or (v.endswith('*') and n.startswith(v[:-1])) for v in voglio)]; os.makedirs(DOVE, exist_ok=True); os.makedirs(os.path.dirname(CREDITI), exist_ok=True)
    for n in N:
        try: I[n], D[n] = fai(n); print(n, 'varianti', len(D[n]), 'volume', I[n]['vol'], flush=True)
        except Exception as e: print('ERRORE', n, e, flush=True)
    I = {n: I[n] for n in SUONI if n in I}; F = scrivi(I, D); json.dump(crediti(I), open(CREDITI, 'w'), ensure_ascii=False, indent=1)
    print(len(I), 'suoni,', sum(map(len, D.values())), 'varianti,', ', '.join(f'{f} {len(b) / 1e6:.2f} MB' for f, b in F.items()))
