# anteprime delle stoffe: python parti/stoffe_guarda.py giro|dettagli|pose|nero|creta [...]
import sys, os, pickle, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import parti_io as IO, stoffe_posa as PO; from vedi import vedi, incastri
F = os.path.join(os.path.dirname(IO.QUI), '..', 'prove', 'stoffe_altri.pkl')
def altri(nuovi=False):
    if nuovi or not os.path.exists(F) or time.time() - os.path.getmtime(F) > 3000:
        a = IO.altri('stoffe')
        for p in a: p.tele = None
        pickle.dump(a, open(F, 'wb'), protocol=5)
    return pickle.load(open(F, 'rb'))
if __name__ == '__main__':
    cosa = sys.argv[1:] or ['giro']; pz = IO.leggi('stoffe'); al = altri('nuovi' in cosa); G = lambda a, **k: dict(az=a, el=5, centro=(0, .05, .95), alto=1.35, nome=str(a), **k)
    if "giro" in cosa: vedi(pz + al, 'prove/sto_giro.png', [G(a) for a in (180, 215, 145, 270, 90, 0)], w=400, h=640, colonne=6, corpo=False)
    if 'creta' in cosa: vedi(pz, 'prove/sto_creta.png', [G(a) for a in (180, 215, 145, 270, 90, 0)], w=400, h=640, colonne=6, tinta='creta', corpo=False)
    if 'nero' in cosa: vedi(pz + al, 'prove/sto_nera.png', [dict(az=a, centro=(0, 0, .98), alto=2.15) for a in (180, 215, 145, 270, 90, 0)], w=120, h=230, colonne=6, nero=True)
    if 'dettagli' in cosa: vedi(pz + al, 'prove/sto_dett.png', [dict(az=180, el=5, centro=(-.03, .1, 1.32), alto=.52), dict(az=200, el=12, centro=(-.06, .1, 1.46), alto=.24), dict(az=180, el=0, centro=(0, .1, .6), alto=.62), dict(az=20, el=0, centro=(0, -.1, .75), alto=.55)], w=600, h=640, colonne=4, corpo=False)
    if 'pose' in cosa:
        for k, (n, az) in enumerate([(n, a) for n in ('guardia', 'corsa', 'scatto', 'affondo', 'accovacciato') for a in (200, 270)]):
            if k % 2 == 0: ps = PO.posa(n)
            b = __import__('vedi').matrici_posa(ps)['Hips']; c = (b @ [0, 0, 1.0, 1])[:3]; im = vedi(pz + al, None, [dict(az=x, el=6, centro=(c[0], c[1], max(.8, c[2] - .1)), alto=1.75, nome=n) for x in (az,)], posa=ps, w=380, h=560, ritorna=True, corpo=False); globals().setdefault('IM', []).extend(im)
        from vedi import foglio; foglio(IM, 'prove/sto_pose.png', 5)
    if 'incastri' in cosa:
        vic = [p for p in al if not any(k in p.nome for k in ('elm_', 'arm_lama', 'arm_stop', 'cero', 'vis_'))]
        for n in (None, 'guardia', 'corsa', 'scatto', 'affondo', 'accovacciato'):
            r = [x for x in incastri(pz + vic, (PO.posa(n) if n else None,)) if ('sto_' in x[1]) or ('sto_' in x[2])]; print(n or 'riposo'); [print('   ', *x[1:]) for x in r[:14]]
