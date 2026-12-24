f='anim/mosse_pesanti.py'; s=open(f).read()
def r(a,b):
    global s
    assert s.count(a)>=1,a; s=s.replace(a,b)
r("def in_aria(",'''def infilza(K, punto, peso):
    """nel tratto in cui peso=1 la lama passa sempre per un punto fisso rispetto alla radice (il nemico trafitto: x destra, y, z avanti): la mano si muove, la ferita no"""
    x, T = K.x, len(K.x); M = K._corpo(x, T); R, P = M.mondo(); RP = R['Spine'] @ RB['Spine'].T; C = P['Spine'] + ap(RP, OP - PB['Spine']) + ap(RP, punti(K.M, x, (.20, .14, 0)) * FL); d = ap(np.swapaxes(RP, -1, -2), nz(g3(punto) + M.radice - C)) * FL; w = num(peso, x); K.L = nz(sfera(K.L, x) * (1 - w) + d * w); return K
def in_aria(''')
r("    return fine(K.costruisci(), strike=[1.09","    infilza(K, (0, .74, 1.36), [(0, 0), (.36, 0), (.44, 1), (1.07, 1), (1.14, 0), (D, 0)])\n    return fine(K.costruisci(), strike=[1.09")
open(f,'w').write(s)
