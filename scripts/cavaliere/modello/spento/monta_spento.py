# monta_spento.py: lo Spento intero. ../../umano/v/bin/python spento/monta_spento.py [lato=2048] [solo=maglia] [rifai=1] [vista=1] -> ws/spento.glb, gioco/assets/spento/*
from base import *
import json, pickle, time, glob, copy
import scheletro as SC, parti_io as IO, misure as M, colori as CO, tela
APPESI = ('Manto', 'Gonna', 'Cero', 'Occhio', 'Palpebra', 'Fodero', 'Borsa', 'Chiave', 'Cordino', 'Spegnitoio')
_costruisci = SC.costruisci
def scheletro():
    """lo scheletro del cavaliere senza le sue ossa appese, con le mie 21 a molla"""
    S = _costruisci(); via = [n for n in S['nomi'] if n.startswith(APPESI)]; padre = {}
    for n in via:
        g = S['genitore'][n]
        while g in via: g = S['genitore'][g]
        padre[n] = g
    for n in via: S['genitore'].pop(n); S['P'].pop(n); S['R'].pop(n)
    for n, e in json.load(open(os.path.join(WS, 'ossa.json'))).items(): S['genitore'][n] = e['padre']; S['P'][n] = np.array(e['p'], float); S['R'][n] = SC.terna_y(e['y'], e['z'])
    S['nomi'] = list(S['genitore']); S['tolte'] = padre; return S
def usa_scheletro():
    import vedi; S = scheletro(); SC.costruisci = lambda d=None: S; vedi._S = S; return S
# ---------------------------------------------------------------- pezzi del cavaliere che gli restano
NIENTE = {'elmo': ('coppo', 'visiera', 'verticelli', 'cordone', 'perno', 'bottone', 'cuffia', 'linguetta'), 'busto': ('costola', 'cing', 'cerniera', 'linguetta', 'scaglia', 'scarsella_sx', 'scarsella_lat', 'bretella', 'farsetto_vita'),
          'braccia': ('cin_', 'cerniera', 'bra_coppa_dx', 'bra_lama_su_dx', 'bra_lama_giu_dx', 'bra_perno_f_dx', 'bra_perno_d_dx'), 'gambe': ('cinghia', 'cerniera', 'perno'), 'spalle': ('vassoio', 'corona', 'ventola', 'cer', 'stoppin', 'monch', 'cinghia', 'perno', 'fibbia', 'rotella'), 'armi': ()}
MANCA_SX = ('gam_schiniere', 'gam_polpaccio', 'bra_dorso', 'bra_polsino'); MANCA_SX_INIZIO = ('bra_nocca', 'bra_scaglia')      # stinco sinistro nudo (fasce), mano sinistra senza ferro
def del_cavaliere(S):
    o = []
    for n, via in NIENTE.items():
        for p in IO.leggi(n):
            if any(k in p.nome for k in via) or p.nome in MANCA_SX or (p.nome.startswith(MANCA_SX_INIZIO) and not p.nome.endswith('_dx')): continue
            if n == 'armi' and p.nome not in ('arm_guardia', 'arm_piattello', 'arm_impugnatura', 'arm_pomo'): continue
            for t in (getattr(p, 'tele', None) or {}).values(): t.C = None; [t.M.pop(k, None) for k in ('cera', 'sangue')]          # niente azzurro del calore, niente gocce fresche
            W = {}
            for k, w in p.W.items(): k = S['tolte'].get(k, k); W[k] = W.get(k, 0) + w
            p.W = W; p.luce = None if hasattr(p, 'luce') else None; o.append(p)
    return o
def lama_rotta():
    """la stessa spada (lunghezza, larghezza, sguscio), col filo mangiato: tacche sui due tagli, punta scheggiata, piegata appena"""
    S = SC.costruisci(); R = S['R']['Spada']; O = SC.g2b(S['P']['Spada']); ax = np.stack([SC.g2b(R[:, k]) for k in range(3)]); larg = curva([.072, .30, .60, .80, .90, .945, .960], [.0270, .0245, .0195, .0165, .0125, .0070, .0030]); TA = [(.150, 1, .0035, .006), (.205, -1, .0060, .010), (.262, 1, .0050, .007), (.318, -1, .0030, .005), (.352, 1, .0085, .012), (.405, -1, .0045, .006), (.447, 1, .0035, .005), (.500, -1, .0085, .014), (.548, 1, .0060, .008), (.590, -1, .0040, .006), (.632, 1, .0040, .005), (.668, 1, .0055, .008), (.705, -1, .0070, .009), (.760, 1, .0040, .006), (.802, -1, .0045, .006), (.850, 1, .0060, .010), (.893, -1, .0035, .006)]
    ys = np.unique(np.round(np.r_[np.linspace(.072, .960, 8), [y + d * l for y, _, _, l in TA for d in (-1, .1)]], 4)); ys = ys[np.r_[True, np.diff(ys) > .0025]]; P = []
    for y in ys:
        w = float(larg(y)); t = [max(0., max(p * (1 - abs(y - y0 - .15 * l * np.sign(y - y0)) / l) if abs(y - y0) < l else 0 for y0, s_, p, l in TA if s_ == lato) + .0006 * np.sin(y * 900 + lato)) for lato in (1, -1)]; k = float(np.interp(y, [.072, .7, .93, .96], [1, .85, .5, .25])); sg = float(liscio(y, .80, .70)); x = lambda a: a * k; piega = .010 * max(0, (y - .55) / .4) ** 2
        se = [(0, w - t[0]), (x(.0033), w * .32), (x(.0030 - .0016 * sg), w * .16), (x(.0030 - .0016 * sg), -w * .16), (x(.0033), -w * .32), (0, -w + t[1])]; se += [(-a, b) for a, b in se[-2:0:-1]]; P.append([O + ax[0] * (a + piega) + ax[1] * y + ax[2] * b for a, b in se])
    P = np.array(P); nv, nu = P.shape[:2]; V = P.reshape(-1, 3); F, UV = [], []; pr = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.concatenate([P[3], P[3][:1]]), axis=0), axis=1))]
    for i in range(nv - 1):
        for j in range(nu): j2 = (j + 1) % nu; F.append((i * nu + j, i * nu + j2, (i + 1) * nu + j2, (i + 1) * nu + j)); UV += [(pr[j], ys[i]), (pr[j + 1], ys[i]), (pr[j + 1], ys[i + 1]), (pr[j], ys[i + 1])]
    F.append(tuple((nv - 1) * nu + j for j in range(nu))); UV += [(pr[j], ys[-1] + .001) for j in range(nu)]; p = L.Pezzo(V, F, UV, np.zeros(len(F)), 'lama', 'arm_lama'); f = p.F[2]; n = np.cross(V[f[1]] - V[f[0]], V[f[3]] - V[f[0]])
    if n @ (V[f[0]] - P[0].mean(0)) < 0: L._rovescia(p)
    p.osso('Spada'); p.densita = 1.4; p.angolo = 18; return p
def tieni(p, k):
    """tiene solo le facce k"""
    ini = np.cumsum([0] + [len(f) for f in p.F]); i = np.where(k)[0]; idx = np.concatenate([np.arange(ini[a], ini[a + 1]) for a in i]); p.F = [p.F[a] for a in i]; p.UV = p.UV[idx]; p.tipo = p.tipo[i]; p.mat = p.mat[i]; p.isola = p.isola[i]; return p
def sfronda(pz, fissi, pose=(None, 'guardia', 'corsa', 'affondo', 'pesante_alto', 'accovacciato', 'testa_su', 'testa_giu'), raggi=16, minimo=11):
    """butta le facce che non si vedono in nessuna posa (il sudario non conta: si muove). Le coppie specchiate restano uguali"""
    from vedi import triangoli, matrici_posa, deforma
    from raggi import Raggi
    nome = {p.nome: p for p in pz}; vede = {p.nome: np.zeros(len(p.F), int) for p in pz}; dati = {p.nome: triangoli(p) for p in pz + fissi}; g = np.random.default_rng(5)
    for posa in pose:
        M_ = None if posa is None else matrici_posa(posa); VV, FF, NN, o = [], [], [], 0
        for p in pz + fissi: V = p.V if M_ is None else deforma(p.V, p.W, M_); T = dati[p.nome][0]; VV.append(V); FF.append(T + o); o += len(V)
        V, F = np.concatenate(VV), np.concatenate(FF); R = Raggi(V, F); a = V[F]; n = nz(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])); c = np.zeros(len(F), int)
        for k in range(raggi): b = g.dirichlet((1, 1, 1), len(F)); d = nz(n * 1.02 + nz(g.normal(size=n.shape))); c += ~np.isfinite(R.distanza((a * b[..., None]).sum(1) + n * .0008, d, .45))
        i = 0
        for p in pz: T, _, f = dati[p.nome]; np.add.at(vede[p.nome], f, c[i:i + len(T)]); i += len(T)
    vede = {k: v >= (1 if k in ('elm_camaglio', 'bus_farsetto') else minimo) for k, v in vede.items()}      # sotto la mantellina non si devono aprire buchi
    for p in pz:
        s = getattr(p, 'specchio_di', None)
        if s in nome and nome[s] is not p and len(nome[s].F) == len(p.F): m = vede[s] | vede[p.nome]; vede[s] = vede[p.nome] = m
        else: p.specchio_di = None
    # la maschera finale delle coppie può essere cambiata dopo: si applica in fondo
    for p in pz:
        s = getattr(p, 'specchio_di', None)
        if s: vede[p.nome] = vede[s]
    return [tieni(p, vede[p.nome]) for p in pz if vede[p.nome].any()]
def fasce():
    """lo stinco sinistro senza ferro, fasciato con strisce di tela"""
    a = M.ST; t = np.linspace(.055, a.L - .010, 17); th = np.arange(16) / 16 * 2 * np.pi; Th, Tt = np.meshgrid(th, t); u = (Tt + .034 * Th / (2 * np.pi) * 1.) / .068; g = .0085 + .0035 * (u - np.floor(u)) + .002 * np.sin(3 * Th + 9 * Tt); P = a.punto(Th, Tt, a.raggio(Th, Tt) + g); p = L.piastra(P, sp=.003, chiuso_u=True, interno=0, fuori=lambda P: a.A + a.a * ((P - a.A) @ a.a)[..., None], mat='benda', nome='spb_fasce').osso('LeftLeg'); p.foglio = 'B'; p.densita = 1.; return [p]
def pezzi(rifai=False, S=None, taglia=True):
    import testa, cera, sudario; S = S or usa_scheletro(); mio = []
    for n, mod in (('testa', testa), ('cera', cera), ('sudario', sudario)): mio += pickle.load(open(os.path.join(WS, n + '.pkl'), 'rb'))
    cav = del_cavaliere(S) + [p for p in mio if p.nome == 'spe_coppo']; [setattr(t, 'C', None) for p in cav for t in (getattr(p, 'tele', None) or {}).values()]; mio = [p for p in mio if p.nome != 'spe_coppo'] + fasce() + [lama_rotta()]; fissi = [p for p in mio if not p.nome.startswith('sps_')]
    return (sfronda(cav, fissi) if taglia else cav) + mio
def _ombre(I):
    """le stoffe hanno due fogli vicinissimi: i raggi dell'ombra partono 7 mm fuori, o il foglio di dentro le macchia di nero. Mantellina e collo contano come mobili"""
    if getattr(I, '_spento', False): return
    I._spento = True; m0, t0 = I._ao_mondi, I.tipo_moto; I.tipo_moto = lambda p: 'mobile' if p.nome.startswith('sps_') else t0(p); I._ao_mondi = lambda P, N, tipi, mondi: m0(P + N * np.where(tipi == 'mobile', .007, 0)[:, None], N, tipi, mondi)
def monta(lato=2048, ss=1, solo_maglia=False, leggero=25000):
    import monta as MO; t0 = time.time(); S = usa_scheletro(); CO.spegni(); _ombre(MO.I); P = pezzi(S=S); n = sum(p.tri() for p in P); print(len(P), 'pezzi', n, 'triangoli'); per = {}
    for p in P: per[p.nome[:3]] = per.get(p.nome[:3], 0) + p.tri()
    print(per); C, J = MO.mosse(S, lambda x: x.startswith('E_')) if glob.glob(os.path.join(CAV, 'ws/mosse/spento.npz')) else ({}, {}); via = os.path.join(CAV, 'ws', 'spento'); vero = MO.I.glb.GLB.salva
    def salva(G, v): MO.metti_clip(G, C); return vero(G, v)
    MO.I.glb.GLB.salva = salva
    try: MO.I.integra(P, via, lato=lato, ss=ss, S=S, solo_maglia=solo_maglia)
    finally: MO.I.glb.GLB.salva = vero
    d = os.path.join(CAV, 'gioco/assets/spento'); MO.per_gioco(via + '.glb', os.path.join(d, 'spento.json')); MO.per_gioco(via + '.glb', os.path.join(d, 'spento_leggero.json'), rapporto=min(1, leggero / n)); json.dump(J, open(os.path.join(d, 'mosse.json'), 'w'), separators=(',', ':'))
    if not solo_maglia: MO.immagini('spento')
    print(f'montato in {time.time() - t0:.0f} s')
if __name__ == '__main__':
    a = dict(x.split('=') for x in sys.argv[1:] if '=' in x)
    if a.get('vista'):
        from vedi import vedi; S = usa_scheletro(); CO.spegni(); P = pezzi(S=S); pickle.dump([(p.nome, p.tri()) for p in P], open(os.path.join(WS, 'conta.pkl'), 'wb')); print(sum(p.tri() for p in P), sorted([(p.tri(), p.nome) for p in P], reverse=True)[:60]); vedi(P, 'prove/spento_tutto.png', [dict(az=q, el=5, centro=(0, 0, .98), alto=2.1, nome=str(q)) for q in (0, 40, 90, 180, 215)], w=360, h=740, corpo=False); vedi(P, 'prove/spento_nero.png', [dict(az=q, el=5, centro=(0, 0, .98), alto=2.1, nome=str(q)) for q in (0, 90, 180)], w=120, h=200, corpo=False, nero=True)
    else: monta(int(a.get('lato', 2048)), int(a.get('ss', 1)), a.get('solo') == 'maglia')
