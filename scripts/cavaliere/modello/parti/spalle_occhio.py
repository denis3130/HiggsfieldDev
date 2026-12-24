# colpo d'occhio veloce sulla forma nuova: python parti/spalle_occhio.py <variante|pkl> [creta] [uscita]
import sys, os, pickle, time; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2, parti_io as IO; from vedi import vedi
MEMO = '../ws/_spl_intorno.pkl'
def intorno(rifai=False):
    """gli altri pezzi attorno alla spalla, senza i dettagli disegnati: si caricano in un attimo"""
    if os.path.exists(MEMO) and not rifai: return pickle.load(open(MEMO, 'rb'))
    v = [p for p in pickle.load(open('../copie/spallaccio/spalle.pkl', 'rb')) if p.nome.endswith('_dx') or '_dx_' in p.nome or p.nome in ('spa_coppa', 'spa_rotella', 'spa_rotella_laccio')]; a = [p for p in IO.altri('spalle') if p.V[:, 2].max() > 1.0 and not p.nome.startswith('fia')] + v
    for p in a: p.tele = None
    pickle.dump(a, open(MEMO, 'wb'), protocol=5); return a
def lame_vecchie(): 
    v = [p for p in pickle.load(open('../copie/spallaccio/spalle.pkl', 'rb')) if p.nome in ('spa_lama1', 'spa_lama2', 'spa_lama3') or (p.nome.startswith('spa_cinghia_braccio') and '_dx' not in p.nome)]
    for p in v: p.tele = None
    return v
GIRO = ((180, 8, 'dietro'), (150, 12, 'dietro fuori'), (95, 8, 'fuori'), (35, 10, 'davanti fuori'), (0, 5, 'davanti'), (212, 22, 'dietro destra'))
def giro(pz, via, posa='in_piedi', tinta=None, alto=.42, w=520, viste=GIRO, c=(.21, .0, 1.54), colonne=3, **k): return vedi(pz, via, [dict(az=a, el=e, centro=c, alto=alto, nome=n) for a, e, n in viste], w=w, h=w, colonne=colonne, posa=posa, tinta=tinta, **k)
SOPRA = ((180, 10, 'dietro'), (165, 14, 'dietro poco fuori'), (180, 48, 'dietro alto'), (75, 10, 'fuori'), (0, 60, 'sopra'), (205, 14, 'dietro destra'))
def tre(z, via, al=None, posa='in_piedi', viste=((180, 6, 'dietro'), (145, 8, 'tre quarti dietro'), (0, 5, 'davanti')), c=(.02, 0, 1.50), alto=.80, w=420):
    al = al if al is not None else lame_vecchie() + intorno(); V = [dict(az=a, el=e, centro=c, alto=alto, nome=n) for a, e, n in viste]; im = [np.hstack(vedi(z + al, None, V, w=w, h=w, nero=ne, posa=posa, ritorna=True)) for ne in (True, False)]; cv2.imwrite(os.path.join('..', via), np.vstack([cv2.resize(im[0], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA).repeat(1, 0), np.zeros((0, im[0].shape[1] // 2, 3), np.uint8)]) if False else np.vstack([im[1], im[0]]))
if __name__ == '__main__':
    import spalle_forma as SF; v = sys.argv[1] if len(sys.argv) > 1 else 'campo'; z, g, h = SF.pezzi(v); print([(p.nome, p.tri()) for p in z])
    if 'tre' in sys.argv: tre(z, 'prove/spl_occhio.png'); sys.exit()
    giro(z + lame_vecchie() + intorno(), 'prove/spl_occhio.png', tinta='creta' if 'creta' in sys.argv else None, **(dict(viste=SOPRA, alto=.26, c=(.18, .0, 1.60)) if 'collo' in sys.argv else {}))
