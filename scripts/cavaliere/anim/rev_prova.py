# rev_prova.py (animatore revisore): mette mosse di prova (anche con nomi nuovi) in un modello di bozza SENZA toccare ws/mosse.
#   from rev_prova import metti, guarda;  metti({'Guardia': M, 'G_a': N}, 'bozza_animatore');  guarda('pref', ['Guardia', 'G_a'], viste=(3.14, 1.57), da=.5, n=1)
import sys, os, json, glob, subprocess
QUI = os.path.dirname(os.path.abspath(__file__)); CAV = os.path.dirname(QUI); sys.path[:0] = [QUI, os.path.join(CAV, 'pubblica')]
import mosse as MO
def metti(mosse, uscita='bozza_animatore', modello='cavaliere', gruppi=True):
    """mosse {nome: Mossa}: vincono su quelle salvate con lo stesso nome; le altre restano quelle di ws/mosse"""
    rad = os.path.join(CAV, 'ws/_rev', uscita); d = os.path.join(rad, 'ws/mosse'); os.makedirs(d, exist_ok=True)
    for f in glob.glob(d + '/*') + glob.glob(d + '/.*npz'): os.remove(f)
    if gruppi:
        for f in glob.glob(os.path.join(CAV, 'ws/mosse/*')):
            if not os.path.basename(f).startswith(('_', '.')): os.symlink(f, os.path.join(d, os.path.basename(f)))
    if mosse:
        v = MO.CAV; MO.CAV = rad
        try: MO.salva('zz_prova', mosse)
        finally: MO.CAV = v
    qui = os.getcwd(); import rimetti_mosse as RM, monta; vera, base = monta.mosse, monta.CAV
    def leggi(*a, **k):
        monta.CAV = rad
        try: return vera(*a, **k)
        finally: monta.CAV = base
    monta.mosse = leggi
    try: RM.rimetti(modello, uscita)
    finally: monta.mosse = vera; os.chdir(qui)
def guarda(pref, nomi, viste=(3.14, 1.57), da=.5, dt=.05, n=1, dist=3.9, alto=.92, el=.06, lato=300, altezza=380, col=8, uscita='bozza_animatore', nemico='bozza_animatore_n', **k):
    el_ = [dict(m=m, viste=list(viste), da=da, dt=dt, n=n, dist=dist, alto=alto, el=el, **k) if isinstance(m, str) else m for m in nomi]; env = dict(os.environ, MODELLI=uscita)
    if os.path.exists(os.path.join(CAV, 'gioco/assets', nemico)): env['NEMICO'] = nemico
    r = subprocess.run(['banco/turno.sh', 'node', 'anim/rev_film.mjs', pref, json.dumps(el_), str(lato), str(altezza), str(col)], cwd=CAV, env=env, capture_output=True, text=True); print(r.stdout[-500:], r.stderr[-300:])
def affianca(pref, nomi, uscita, etichette=None):
    """mette in fila (una colonna per mossa) le immagini prove/<pref>_<nome>.jpg"""
    from PIL import Image, ImageDraw
    I = [Image.open(os.path.join(CAV, f'prove/{pref}_{n}.jpg')) for n in nomi]; W = sum(i.width for i in I); H = max(i.height for i in I) + 22; o = Image.new('RGB', (W, H), (12, 13, 18)); x = 0; dr = ImageDraw.Draw(o)
    for k, i in enumerate(I): o.paste(i, (x, 22)); dr.text((x + 6, 5), (etichette or nomi)[k], fill=(255, 210, 130)); x += i.width
    o.save(os.path.join(CAV, uscita)); return uscita
