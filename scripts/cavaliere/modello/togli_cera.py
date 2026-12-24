"""toglie da busto.py e armi.py quello che resta delle candele: gocce, macchie di calore, cera sul piattello, spegnitoio, cordino coi mozziconi. Si lancia una volta, a lavori fermi; python togli_cera.py [prova]"""
import re, sys, shutil, os
Q = os.path.dirname(os.path.abspath(__file__)); prova = 'prova' in sys.argv
PRE = '_mio_' if 'mio' in sys.argv else ''
def lavora(f, passi):
    f = PRE + f
    p = f'{Q}/parti/{f}'; t = open(p).read(); t0 = t
    for nome, rx, nuovo, quanti in passi:
        t, n = re.subn(rx, nuovo, t, flags=re.S); print(f'  {f}: {nome}: {n}' + ('' if quanti is None or n == quanti else f'   ATTESI {quanti}'))
    for r in ('calore(', 'goccia(', 'cera_piatto', 'spegnitoio(', 'cordino(', 'mozzicone('):
        if r in t: print('   resta', r, [i + 1 for i, x in enumerate(t.split('\n')) if r in x])
    compile(t, p, 'exec')
    if not prova and t != t0: os.makedirs(f'{Q}/../copie/cera', exist_ok=True); shutil.copy(p, f'{Q}/../copie/cera/{f}'); open(p, 'w').write(t)
lavora('busto.py', [
    ('chiamate a calore', r'; calore\(T, [^()]*\)', '', 2),
    ('gocce in elenco', r'; \[goccia\(T, x, y, r, c\) for x, y, r, c in \(.*?\)\)\)?\](?=;|\n)', '', None),
    ('goccia sola', r'; goccia\(T, [^()]*\)', '', 1),
    ('funzioni', r'def calore\(.*?(?=\n# -{10,})', '', 1)])
lavora('armi.py', [
    ('cera sul piattello', r'piattello\(\), cera_piatto\(\), ', 'piattello(), ', 1),
    ('funzione cera', r'def cera_piatto\(\):.*?(?=\ndef )', '', 1),
    ('spegnitoio e cordino nella lista', r' \+ spegnitoio\(\) \+ cordino\(\)', '', None),
    ('funzioni appese', r'def spegnitoio\(\):.*?(?=\ndef costruisci|\ndef (?!mozzicone|cordino)\w+\()', '', 1)])
