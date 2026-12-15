# scarica.py ID[:autore] [ID[:autore] ...]  [--dir /home/user/lavoro3d/gta-audio/cand]
# Per ogni suono di Freesound: apre la pagina, LEGGE LA LICENZA (solo CC0 e CC BY: il resto lo scarta), scarica l'anteprima in qualità alta
# (mp3 128k, l'unica che si prende senza accedere) in <dir>/<id>.mp3 e aggiunge titolo, autore, licenza, pagina a <dir>/info.json.
# L'autore (nome utente) si ricava dai file q*.txt delle ricerche fatte con cerca.py (stessa cartella di lavoro); se non c'è va scritto ID:autore.
import sys, os, re, json, time, html, glob, urllib.request, urllib.parse
LAV = '/home/user/lavoro3d/gta-audio'
args = sys.argv[1:]; D = os.path.join(LAV, 'cand')
if '--dir' in args: i = args.index('--dir'); D = args[i + 1]; del args[i:i + 2]
os.makedirs(D, exist_ok=True)
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36'}
noti = {}
for f in glob.glob(os.path.join(LAV, 'q*.txt')):
    for r in open(f, errors='replace'):
        m = re.match(r'\s+(\d+) \| .* \| https://freesound.org/people/([^/]+)/sounds/\d+/?', r)
        if m: noti[m.group(1)] = m.group(2)
def get(u, bin=False):
    for p in range(4):
        try:
            d = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
            return d if bin else d.decode('utf8', 'replace')
        except Exception as e:
            err = str(e); time.sleep(2 + 3 * p)
    raise RuntimeError(err)
info = json.load(open(os.path.join(D, 'info.json'))) if os.path.exists(os.path.join(D, 'info.json')) else {}
for a in args:
    sid, _, user = a.partition(':'); user = user or noti.get(sid)
    if not user: print(sid, 'autore sconosciuto: scrivi ID:autore'); continue
    if sid in info and os.path.exists(os.path.join(D, sid + '.mp3')): print(sid, 'già scaricato:', info[sid]['licenza'], info[sid]['titolo']); continue
    try:
        pag = f'https://freesound.org/people/{urllib.parse.quote(user)}/sounds/{sid}/'; h = get(pag)
        lic = re.findall(r'creativecommons.org/(publicdomain/zero/1.0|licenses/[a-z\-+]+/[0-9.]+)', h)
        l = lic[0] if lic else '?'
        nome = {'publicdomain/zero/1.0': 'CC0'}.get(l, 'CC ' + l.replace('licenses/', '').replace('/', ' ').upper() if l.startswith('licenses') else l)
        titolo = html.unescape((re.search(r'og:audio:title" content="([^"]*)"', h) or [0, ''])[1])
        autore = html.unescape((re.search(r'og:audio:artist" content="([^"]*)"', h) or [0, user])[1])
        mp3 = (re.search(r'data-mp3="([^"]*)"', h) or [0, ''])[1].replace('-lq.mp3', '-hq.mp3')
        ok = nome == 'CC0' or nome in ('CC BY 3.0', 'CC BY 4.0')
        if not ok or not mp3: print(sid, 'SCARTATO:', nome, titolo); continue
        open(os.path.join(D, sid + '.mp3'), 'wb').write(get(mp3, True))
        info[sid] = {'titolo': titolo, 'autore': autore, 'licenza': nome, 'url': pag}
        print(sid, nome, '|', titolo[:60], '|', autore)
    except Exception as e:
        print(sid, 'ERRORE', str(e)[:120])
    json.dump(info, open(os.path.join(D, 'info.json'), 'w'), indent=1, ensure_ascii=False); time.sleep(0.8)
