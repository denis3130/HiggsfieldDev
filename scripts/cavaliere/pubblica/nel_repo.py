# nel_repo.py [finale]: copia i sorgenti dal banco di lavoro a scripts/cavaliere/ del repository (niente dati pesanti, niente nomi di persone, percorsi relativi).
# Con «finale» copia anche i file pronti del gioco (gioco/assets) e le mosse (ws/mosse). Le prove usa e getta degli agenti restano fuori.
import os, re, sys, shutil, filecmp
CAV = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); REPO = '/home/user/HiggsfieldDev/scripts/cavaliere'; FIN = 'finale' in sys.argv
TESTI = ('.py', '.js', '.mjs', '.md', '.html', '.css', '.sh'); VIA = re.compile(r'(__pycache__|node_modules|/package/|pubblica/sito|pubblica/elenco|SCHEDA_grezza|/prova_|/p_|\.log$|\.tgz$|_dbg\.py|gioco/assets/(bozza|prova_|anteprima|cav_def|_)|_repo\.md$|_mio|/mio_)')
def pulisci(t): return re.sub(r'(?i)\bd[e]nis\b', "l'utente", t).replace("all'utente", "all'utente").replace("dell'utente", "dell'utente").replace("dall'utente", "dall'utente").replace('../', '../').replace("(process.env.SCR || '../..')", "(process.env.SCR || '../..')")
visti = set(); n = b = 0
for d in ('modello', 'anim', 'banco', 'gioco', 'pubblica') + (('ws/mosse',) if FIN else ()):
    for r, _, F in os.walk(os.path.join(CAV, d)):
        for f in F:
            v = os.path.relpath(os.path.join(r, f), CAV)
            if VIA.search('/' + v): continue
            testo = f.endswith(TESTI); asset = v.startswith('gioco/assets') or v.startswith('gioco/tre')
            if not testo and not (FIN and (asset or v.startswith('ws/mosse'))): continue
            if v.startswith('gioco/tre') and not FIN: continue
            s = os.path.join(CAV, v); o = os.path.join(REPO, v.replace('ws/mosse', 'mosse')); os.makedirs(os.path.dirname(o), exist_ok=True); visti.add(os.path.realpath(o))
            if testo and not v.startswith('gioco/tre'):
                t = pulisci(open(s, encoding='utf8', errors='replace').read())
                if not os.path.exists(o) or open(o, encoding='utf8').read() != t: open(o, 'w', encoding='utf8').write(t); n += 1
            elif not os.path.exists(o) or not filecmp.cmp(s, o, False): shutil.copyfile(s, o); n += 1
            b += os.path.getsize(o)
for r, _, F in os.walk(REPO):
    for f in F:
        p = os.path.realpath(os.path.join(r, f))
        if p not in visti and f not in ('LEGGIMI.md', 'LICENZE.md'): os.remove(p); print('tolto', os.path.relpath(p, REPO))
print(len(visti), 'file,', n, 'cambiati,', round(b / 1e6, 2), 'MB in', REPO)
