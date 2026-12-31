# Legge la scheda di un suono dalla sua pagina di Freesound (una volta sola: poi sta in archivio) e, se si chiede, scarica l'anteprima buona.
# Uso: python scheda.py [--scarica] [--tutto] id id …     --tutto = descrizione e commenti per intero
import sys, re, html, json, time, os, subprocess, urllib.parse
import duckdb
SCHEDE, ORIGINALI, CATALOGO = '/opt/asset/suoni/schede', '/opt/asset/suoni/originali', '/opt/asset/suoni/catalogo/fs.duckdb'
SFX = os.path.normpath(os.path.dirname(os.path.abspath(__file__)) + '/../../../../scripts/bivio/sfx')      # registrazioni CC0 che il progetto ha già
PAUSA = 8; ultimo = [0.0]; TMP = f'/tmp/scheda_suono_{os.getpid()}.html'

def scarica(url, dove=None):
    for giro in range(5):
        time.sleep(max(0, ultimo[0] + PAUSA - time.time())); ultimo[0] = time.time()
        r = subprocess.run(['curl', '-sSL', '-m', '90', '-D', TMP + '.testa', '-w', '%{http_code}', '-o', dove or TMP, url], capture_output=True, text=True)
        if r.stdout.strip() == '200': return dove or open(TMP, encoding='utf-8', errors='replace').read()
        if r.stdout.strip() == '404': return None            # tolta dal sito: si sceglie un altro suono
        if r.stdout.strip() == '403':                         # rifiutata: non si insiste e non ci si traveste, si dice perche' e si passa oltre
            corpo = open(dove or TMP, encoding='utf-8', errors='replace').read()[:400]; os.path.exists(dove or '') and os.remove(dove)
            raise PermissionError(f'403 {testo(corpo)[:200]} | {testo(open(TMP + ".testa").read())[-300:]}')
        print('attesa', r.stdout.strip(), url, file=sys.stderr, flush=True); time.sleep(10 * (giro + 1))
    raise RuntimeError(f'{url}: {r.stdout} {r.stderr}')

testo = lambda s: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()

def nel_progetto(i):
    """(file, voce di licenze_suoni.json) se la registrazione è già in scripts/bivio/sfx: allora si usa quella copia, che a volte è un ritaglio."""
    for k, v in json.load(open(SFX + '/licenze_suoni.json')).items():
        if v.get('pagina', '').rstrip('/').endswith(f'/{i}') and v.get('licenza', '').startswith('CC0'): return f'{SFX}/{k}', v

def scheda(i, utente=None):
    f = f'{SCHEDE}/{i}.json'
    if os.path.exists(f): return json.load(open(f))
    if v := nel_progetto(i):
        d = {'id': int(i), 'titolo': v[1]['titolo'], 'autore': v[1]['autore'], 'licenza': 'Creative Commons 0', 'licenza_url': 'http://creativecommons.org/publicdomain/zero/1.0/', 'durata': 0, 'hz': '', 'bit': '', 'canali': '',
             'scaricamenti': 0, 'voto': '', 'voti': '', 'descrizione': v[1].get('nota', ''), 'commenti': [], 'pagina': v[1]['pagina'].rstrip('/') + '/'}
        json.dump(d, open(f, 'w'), ensure_ascii=False, indent=1); return d
    if not utente:
        r = duckdb.connect(CATALOGO, read_only=True).execute('select utente from fs where id=?', [int(i)]).fetchone(); utente = r[0] if r else None
    h = scarica(f'https://freesound.org/people/{urllib.parse.quote(utente)}/sounds/{i}/' if utente else f'https://freesound.org/s/{i}/')
    if h is None or 'This sound has been deleted' in h: d = {'id': int(i), 'manca': True}
    else:
        g = lambda p, x=h: (re.search(p, x, re.S) or [None, ''])[1]
        campo = lambda n: testo(g(r'<p class="text-grey no-margins">' + n + r'</p>\s*<p class="no-margins">(.*?)</p>'))
        utente = urllib.parse.unquote(g(r'property="og:url" content="https://freesound.org/people/([^/"]+)/')) or utente       # il nome di oggi: qualcuno l'ha cambiato
        d = {'id': int(i), 'titolo': html.unescape(g(r'data-title="(.*?)"')), 'autore': utente,
             'licenza': testo(g(r'title="Go to the full license text"[^>]*>(.*?)</a>')), 'licenza_url': g(r'title="Go to the full license text" href="(.*?)"'),
             'durata': float(g(r'data-duration="(.*?)"') or 0), 'hz': campo('Sample rate'), 'bit': campo('Bit depth'), 'canali': campo('Channels'), 'tipo': campo('Type'),
             'scaricamenti': int(g(r'data-num-downloads="(\d+)"') or 0), 'voto': g(r'Average rating of ([\d.]+)'), 'voti': g(r'Overall rating \((\d+) rating'),
             'descrizione': testo(g(r'id="soundDescriptionSection">(.*?)</div>')), 'commenti': [testo(c) for c in re.findall(r'<p class="v-spacing-top-1">(.*?)</p></p>', h, re.S)][:12],
             'anteprima': g(r'data-ogg="(.*?)"').replace('-lq.ogg', '-hq.ogg'), 'pagina': f'https://freesound.org/people/{urllib.parse.quote(utente)}/sounds/{i}/'}
    json.dump(d, open(f, 'w'), ensure_ascii=False, indent=1); return d

def originale(i):
    d = scheda(i)
    if d.get('manca'): return None
    f = f'{ORIGINALI}/{i}.ogg'
    if not os.path.exists(f): v = nel_progetto(i); os.symlink(v[0], f) if v else scarica(d['anteprima'], f)      # libsndfile guarda il contenuto, non il nome
    return f

if __name__ == '__main__':
    a = sys.argv[1:]; giu, tutto = '--scarica' in a, '--tutto' in a
    R = [scheda(i) for i in a if not i.startswith('--')]
    for d in sorted(R, key=lambda d: -d.get('scaricamenti', 0)):
        if d.get('manca'): print(d['id'], 'non si apre'); continue
        L = d['licenza'].replace('Creative Commons 0', 'CC0').replace('Attribution', 'BY')
        print(f"{d['id']} [{L}] {d['titolo']} | {d['autore']} | {d['durata']:.2f}s {d['hz']} {d['bit']} {d['canali']} | giu {d['scaricamenti']} voto {d['voto']} ({d['voti']}) | {d['descrizione'] if tutto else d['descrizione'][:170]}")
        if tutto and d['commenti']: print('     commenti:', ' // '.join(d['commenti'])[:900])
        if giu: print('     ', originale(d['id']))
