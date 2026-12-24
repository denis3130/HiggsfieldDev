# armi_misure.py: pose VERE dalle mosse (ws/mosse/*.npz) e misure di cinture e attacchi. Spazio Blender (z su, guarda -y, sua sinistra +x), metri.
#   python parti/armi_misure.py aria      -> aria massima e media tra cinturone e superficie sotto, posa per posa
import sys, os, glob, json; QUI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.dirname(QUI), QUI]
import numpy as np, scheletro as SC, glb, parti_io as IO, vedi as VE
from raggi import Raggi
CAV = os.path.dirname(os.path.dirname(QUI)); G4 = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.]])
POSE = [('Idle', 1.0), ('Guardia', 1.0), ('Guardia', 4.5), ('Walk', .3), ('Walk', .9), ('Run', .0), ('Run', .18), ('Run', .37), ('Run', .55), ('Sprint', .1), ('Sprint', .45), ('StrafeL', .5), ('WalkBack', .5), ('L1', .35), ('L2', .35), ('L3', .5), ('H', .5), ('H', .6), ('H', .7), ('H', .8), ('H', .9), ('H', 1.0), ('Roll', .12), ('Roll', .25), ('Roll', .4), ('Roll', .55), ('Block', 1.0), ('Cura', .9), ('HitForte', .3), ('RestIn', .7), ('RestIn', 1.4), ('Rest', 2.0), ('Knockdown', .7), ('Dead', 1.0), ('Dead', 3.4)]
_Z, _S = {}, None
def S():
    global _S
    if _S is None: _S = SC.costruisci()
    return _S
def _mosse():
    if not _Z:
        for f in sorted(glob.glob(CAV + '/ws/mosse/*.npz')):
            if os.path.basename(f)[0] in '_.' or 'spento' in f: continue
            j = json.load(open(f[:-4] + '.json')); z = np.load(f)
            for n, m in j.items(): _Z[n] = (m['fps'], {k.split('|', 1)[1]: z[k] for k in z.files if k.startswith(n + '|')})
    return _Z
def locali(mossa, t):
    """rotazioni e posizioni locali (glTF) interpolate, come le legge il gioco (ossa derivate comprese)"""
    fps, T = _mosse()[mossa]; q, p = {}, {}
    for k, v in T.items():
        ti, o = k.split('|'); x = min(max(t * fps, 0), len(v) - 1); i = int(x); a = x - i; b = v[min(i + 1, len(v) - 1)]; c = v[i]
        if ti == 'q': b = -b if (b * c).sum() < 0 else b; r = c * (1 - a) + b * a; q[o] = r / np.linalg.norm(r)
        else: p[o] = c * (1 - a) + b * a
    return q, p
def matrici(mossa, t, giri=None):
    """{osso: 4x4 Blender dal riposo alla posa}. giri: {osso: matrice locale 3x3 (glTF) che sostituisce quella della mossa}"""
    s = S(); q, p = locali(mossa, t); Rw, Pw, M = {}, {}, {}
    for n in s['nomi']:
        g = s['genitore'][n]; L = glb.mat(q[n]) if n in q else s['R'][n] if g is None else s['R'][g].T @ s['R'][n]
        if giri and n in giri: L = giri[n] if np.ndim(giri[n]) == 2 else giri[n](L)
        pl = p[n] if n in p else s['P'][n] if g is None else s['R'][g].T @ (s['P'][n] - s['P'][g]); Rw[n] = L if g is None else Rw[g] @ L; Pw[n] = pl if g is None else Pw[g] + Rw[g] @ pl; A = np.eye(4); A[:3, :3] = Rw[n] @ s['R'][n].T; A[:3, 3] = Pw[n] - A[:3, :3] @ s['P'][n]; M[n] = G4.T @ A @ G4
    return M
def maglia(pezzi, M):
    V, T, o, chi = [], [], 0, []
    for i, p in enumerate(pezzi): v = p.V if M is None else VE.deforma(p.V, p.W, M); t = VE.triangoli(p)[0]; V.append(v); T.append(t + o); chi.append(np.full(len(t), i)); o += len(v)
    return np.concatenate(V), np.concatenate(T), np.concatenate(chi)
def in_locale(V, A): return (V - A[:3, 3]) @ A[:3, :3]            # inversa rigida: riporta nel riferimento di riposo dell'osso

# ---- aria del cinturone: per ogni angolo, raggio dall'esterno verso l'asse del corpo sulla superficie sotto (corazza e stoffa) e distanza dalla faccia interna della cintura
import misure as MI
def sotto_di(nomi_fuori=('bus_scarsella', 'bus_cinghia', 'bus_cing', 'bus_cinturino', 'bus_linguetta')):
    return [p for p in IO.leggi('busto') + IO.leggi('stoffe') if not p.nome.startswith(nomi_fuori)]
def fascia_interna(p, n=72, quote=5):
    """punti della faccia interna di una cintura nel riposo: (angolo, quota relativa) -> indice del vertice piu' vicino all'asse"""
    V = p.V; th = np.arctan2(V[:, 0], -(V[:, 1] - MI.Y0)); r = np.hypot(V[:, 0], V[:, 1] - MI.Y0); T = np.linspace(-np.pi, np.pi, n, endpoint=False); fuori = []
    for t in T:
        d = np.abs(np.angle(np.exp(1j * (th - t)))); k = np.where(d < np.pi / n * 1.6)[0]
        if len(k) < 4: fuori.append(None); continue
        z0, z1 = V[k, 2].min(), V[k, 2].max(); riga = []
        for q in np.linspace(.08, .92, quote):
            c = np.abs(V[k, 2] - (z0 + (z1 - z0) * q)) * 2 + np.abs(d[k]) * .1 + r[k] * .6; riga.append(k[np.argmin(c)])
        fuori.append(riga)
    return T, fuori
def aria(p, sotto, pose=None, n=None, quote=11):
    """aria (mm) tra la faccia INTERNA della cintura e la superficie sotto, in ogni posa: (sezioni, quote dal bordo basso all'alto). Positiva = vuoto, negativa = quello che sta sotto esce dalla cintura.
    Se il pezzo viene da fettuccia() si usano le sue sezioni (colonne 2, 3, 4 della faccia esterna meno lo spessore)"""
    out = {}
    if hasattr(p, 'colonne'): k = p.colonne; m_ = len(p.V) // k; I = np.arange(m_)[:, None] * k + [2, 3, 4]; sp = p.sp * np.array([1., 1.07, 1.]); q = np.linspace(.04, 1.96, quote); j = np.minimum(q.astype(int), 1); f = q - j; T = np.arctan2(p.V[I[:, 1], 0], -(p.V[I[:, 1], 1] - MI.Y0)); mischia = lambda E: E[:, j] * (1 - f)[None, :, None] + E[:, j + 1] * f[None, :, None]; spq = sp[j] * (1 - f) + sp[j + 1] * f
    else: T, I0 = fascia_interna(p, n or 72, 5); buoni = [i for i, x in enumerate(I0) if x is not None]; I = np.array([I0[i] for i in buoni]); T = T[buoni]; mischia = lambda E: E; spq = np.zeros(I.shape[1])
    for m, t in (pose or POSE):
        M = matrici(m, t); E = mischia(VE.deforma(p.V, p.W, M)[I]); Vs, Fs, chi = maglia(sotto, M); R = Raggi(Vs, Fs); c = E.mean((0, 1)); X = E.mean(0); up = np.linalg.svd(E.reshape(-1, 3) - c, full_matrices=False)[2][2]; up = up * np.sign((X[-1] - X[0]) @ up + 1e-12)
        d = c + up * ((E - c) @ up)[..., None] - E; d /= np.linalg.norm(d, axis=-1, keepdims=True); S0 = .05; k = R.distanza((E - d * S0).reshape(-1, 3), d.reshape(-1, 3), S0 + .12); out[(m, t)] = ((k - S0).reshape(E.shape[:2]) - spq) * 1000
    return np.degrees(T), out
def tabella_aria(p, sotto, pose=None, **k):
    """contatto = la quota piu' vicina di ogni sezione; bordi = aria al bordo alto e al bordo basso (quella che l'occhio vede)"""
    T, o = aria(p, sotto, pose, **k); righe = []
    for (m, t), a in o.items():
        b = np.where(np.isfinite(a), a, np.nan); mn = np.nanmin(b, 1); al, ba = b[:, -1], b[:, 0]; fuori = mn < -6; f = lambda v: v[~fuori]
        r = (m, t, np.nanmax(f(mn)), np.nanpercentile(f(mn), 95), np.nanmax(f(al)), np.nanpercentile(f(al), 90), np.nanmax(f(ba)), np.nanpercentile(f(ba), 90), float(fuori.mean())); righe.append(r); print(f'{m:10s}{t:5.2f}  contatto max {r[2]:5.1f} (95% {r[3]:4.1f})   bordo alto max {r[4]:5.1f} (90% {r[5]:4.1f})   bordo basso max {r[6]:5.1f} (90% {r[7]:4.1f})   coperta da altro {r[8]:4.0%}')
    print('PEGGIORE contatto', round(max(r[2] for r in righe), 1), ' bordo alto', round(max(r[4] for r in righe), 1), ' bordo basso', round(max(r[6] for r in righe), 1)); return righe
if __name__ == '__main__' and 'aria' in sys.argv:
    pz = {p.nome: p for p in IO.leggi('armi')}; so = sotto_di()
    for n in ([a for a in sys.argv[1:] if a.startswith('arm_')] or ['arm_vita', 'arm_arme']): print('==', n, '(mm: aria minima tra le quote, per angolo)'); tabella_aria(pz[n], so)

# ---- sezioni disegnate: taglia i pezzi in posa con un piano nel riferimento del bacino e disegna le tracce (mm per pixel fisso)
import cv2
COL = {'bus_fal': (230, 170, 60), 'bus_scar': (60, 60, 255), 'bus_cin': (60, 200, 255), 'bus_lin': (60, 200, 255), 'bus_pan': (255, 230, 160), 'bus_dor': (255, 230, 160), 'bus': (150, 130, 90), 'gam': (120, 220, 120), 'sto_man': (180, 80, 200), 'sto_cod': (200, 120, 255), 'sto_gon': (150, 150, 150), 'sto': (110, 110, 110), 'arm_vita': (0, 140, 255), 'arm_arme': (0, 220, 220), 'arm_fod': (255, 120, 120), 'arm': (0, 180, 180)}
def colore(n): k = max((c for c in COL if n.startswith(c)), key=len, default=None); return COL.get(k, (200, 200, 200))
def traccia(V, T, n, d):
    """segmenti d'intersezione dei triangoli col piano n·x = d"""
    s = V @ n - d; S = s[T]; k = (S.min(1) < 0) & (S.max(1) >= 0); T, S = T[k], S[k]; seg = []
    for t, q in zip(T, S):
        P = []
        for i in range(3):
            j = (i + 1) % 3
            if (q[i] < 0) != (q[j] < 0): a = q[i] / (q[i] - q[j]); P.append(V[t[i]] * (1 - a) + V[t[j]] * a)
        if len(P) == 2: seg.append(P)
    return np.array(seg) if seg else np.zeros((0, 2, 3))
def sezione(pezzi, mossa, t, asse=0, dove=.0945, centro=(-.15, .98), alto=.42, px=520, larg=None, testo='', giri=None, rif='Hips', M=None):
    """asse 0: piano x = dove (orizzontale y: davanti a sinistra dell'immagine); asse 2: piano z = dove (x, y visti dall'alto, davanti in basso)"""
    M = matrici(mossa, t, giri) if M is None else M; inv = np.linalg.inv(M[rif]); W = int(px * (larg or 1.)); im = np.full((px, W, 3), 24, np.uint8); k = px / alto; n = np.eye(3)[asse]; ab = {0: (1, 2), 1: (0, 2), 2: (0, 1)}[asse]
    for p in pezzi:
        V = VE.deforma(p.V, p.W, M) @ inv[:3, :3].T + inv[:3, 3]; T = VE.triangoli(p)[0]; s = traccia(V, T, n, dove)
        if not len(s): continue
        q = np.stack([(s[..., ab[0]] - centro[0]) * k + W / 2, px / 2 - (s[..., ab[1]] - centro[1]) * k], -1); q = np.round(np.clip(q, -9999, 9999) * 16).astype(np.int32); [cv2.line(im, tuple(a), tuple(b), colore(p.nome), 1, cv2.LINE_AA, 4) for a, b in q.tolist()]
    cv2.putText(im, f'{mossa} {t:.2f} {testo}', (6, 16), cv2.FONT_HERSHEY_SIMPLEX, .45, (230, 230, 230), 1, cv2.LINE_AA); cv2.line(im, (6, px - 10), (6 + int(.05 * k), px - 10), (255, 255, 255), 2); cv2.putText(im, '5 cm', (10, px - 16), cv2.FONT_HERSHEY_SIMPLEX, .4, (255, 255, 255), 1, cv2.LINE_AA); return im
def foglio(ims, colonne, via): h = max(i.shape[0] for i in ims); r = [np.concatenate([np.pad(i, ((0, h - i.shape[0]), (0, 4), (0, 0))) for i in ims[a:a + colonne]] , 1) for a in range(0, len(ims), colonne)]; w = max(x.shape[1] for x in r); cv2.imwrite(os.path.join(CAV, via), np.concatenate([np.pad(x, ((0, 4), (0, w - x.shape[1]), (0, 0))) for x in r]))

# ---- anteprime in posa vera: deforma i pezzi con le matrici della mossa, li riporta sul bacino e li passa a vedi()
import copy
def in_posa(pezzi, mossa, t, giri=None, M=None, rif='Hips'):
    """pezzi gia' deformati, spostati perche' il bacino resti sopra l'origine e il personaggio guardi -y"""
    M = matrici(mossa, t, giri) if M is None else M; c = (M[rif] @ np.r_[MI.G(rif), 1])[:3]; f = M[rif][:3, :3] @ np.array([0, -1., 0]); a = np.arctan2(f[0], -f[1]); R = np.array([[np.cos(a), np.sin(a), 0], [-np.sin(a), np.cos(a), 0], [0, 0, 1]]); o = []
    for p in pezzi: q = copy.copy(p); q.V = (VE.deforma(p.V, p.W, M) - [c[0], c[1], 0]) @ R.T; q.W = {}; o.append(q)
    return o
def viste(pezzi, elenco, via, w=460, h=460, colonne=None, alto=.75, dz=.05, corpo=False, **k):
    """elenco: [(mossa, t, az, el), ...]: una figura per voce"""
    fo = []
    for m, t, az, el in elenco:
        q = in_posa(pezzi, m, t); M = matrici(m, t); z = (M['Hips'] @ np.r_[MI.G('Hips'), 1])[2]; fo += VE.vedi(q, None, [dict(az=az, el=el, centro=(0, -.02, z + dz), alto=alto, nome=f'{m} {t:.2f} az{az}')], corpo=corpo, w=w, h=h, ritorna=True, **k)
    n = colonne or len(fo); VE.foglio(fo, via, n); return via
