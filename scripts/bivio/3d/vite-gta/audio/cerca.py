# cerca.py "query" ["query2" ...] [--n 8] [--lic cc0|by|both] [--max 30] [--ord score|downloads]
# Cerca suoni sul sito di Freesound (la pagina di ricerca, filtrata sulla licenza) e stampa i candidati:
#   id | titolo | autore | durata | anteprima (hq) | pagina. Serve a scegliere i suoni del film «Il lato oscuro di GTA» (solo CC0 o CC BY).
# (Openverse ha un limite di 1000 richieste al giorno per indirizzo: finito, qui si usa il sito.)
import sys, re, time, html, urllib.request, urllib.parse
args = sys.argv[1:]; n = 8; lic = 'cc0'; qs = []; mx = 0; ordine = 'score'
i = 0
while i < len(args):
    if args[i] == '--n': n = int(args[i + 1]); i += 2
    elif args[i] == '--lic': lic = args[i + 1]; i += 2
    elif args[i] == '--max': mx = float(args[i + 1]); i += 2
    elif args[i] == '--ord': ordine = args[i + 1]; i += 2
    else: qs.append(args[i]); i += 1
LIC = {'cc0': '"Creative Commons 0"', 'by': '"Attribution"', 'both': '("Creative Commons 0" OR "Attribution")'}[lic]
def cerca(q):
    f = 'license:' + LIC + (f' duration:[0 TO {mx}]' if mx else '')
    u = 'https://freesound.org/search/?' + urllib.parse.urlencode({'q': q, 'f': f, 's': ordine + ' desc', 'advanced': 0, 'g': 1})
    err = ''
    for prova in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36'}), timeout=40).read().decode('utf8', 'replace')
        except Exception as e:
            err = str(e); time.sleep(3 + 3 * prova)
    return 'ERRORE ' + err
for q in qs:
    h = cerca(q); time.sleep(1.2)
    print(f'== {q}  [{lic}{" <=" + str(mx) + "s" if mx else ""}]')
    if h.startswith('ERRORE'): print('  ', h[:200]); continue
    blocchi = h.split('class="bw-player"')[1:]
    for b in blocchi[:n]:
        g = lambda k: (re.search(k + r'="([^"]*)"', b) or [0, ''])[1]
        sid, user, mp3, tit, dur = g('data-sound-id'), g('data-username'), g('data-mp3'), html.unescape(g('data-title')), g('data-duration')
        print(f"  {sid} | {tit[:62]} | {user[:18]} | {float(dur or 0):.1f}s | {mp3.replace('-lq.mp3', '-hq.mp3')} | https://freesound.org/people/{user}/sounds/{sid}/")
