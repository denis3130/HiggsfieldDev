# confronta i metadati del gruppo salvato con la copia di prima
import json, sys
for g in sys.argv[1:]:
    a, b = json.load(open(f'copie/animatore/mosse/{g}.json')), json.load(open(f'ws/mosse/{g}.json')); print(g, 'mosse', len(b), 'mancano' if set(a) - set(b) else '', set(a) - set(b), set(b) - set(a))
    for n in b:
        for k in sorted(set(a.get(n, {})) | set(b[n])):
            x, y = a.get(n, {}).get(k), b[n].get(k)
            if x != y: print('  ', n, k, str(x)[:150], '->', str(y)[:150])
