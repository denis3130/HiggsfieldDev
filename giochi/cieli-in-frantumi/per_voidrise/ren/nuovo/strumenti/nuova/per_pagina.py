# per_pagina.py: the page's model from calva.py's output: same geometry, without the shadow map (the page works the
# jaw's shadow out per pixel) and without 'rec'. Usage: python3 per_pagina.py ../anteprima/_calva_d.json ../anteprima/testa_calva.json
import sys, json
A = json.load(open(sys.argv[1]))
A['pelle'].pop('rec', None)
A['ombra'] = {'collo': A.get('ombra', {}).get('collo', [0.03, 0.0])}
json.dump(A, open(sys.argv[2], 'w'), separators=(',', ':'))
print(sys.argv[2], 'verts', len(A['pelle']['p']) * 3 // 16, 'keys', sorted(A['pelle'].keys()))
